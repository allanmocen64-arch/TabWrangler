const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function isScriptable(url = "") {
  return (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("file://")
  );
}

// SVG Icons for lists
const trashIcon = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"></path></svg>`;
const focusIcon = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M3 12h1m16 0h1M12 3v1m0 16v1m-6.364-2.636l.707-.707m11.314 0l.707.707M5.636 5.636l.707.707m11.314-.707l-.707.707"></path></svg>`;

// Tab switching
$$(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    $$(".tab-btn").forEach((b) => b.classList.remove("active"));
    $$(".panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $("#" + btn.dataset.tab).classList.add("active");
  });
});

async function refreshTabCount() {
  const tabs = await chrome.tabs.query({});
  $("#tabCount").textContent = `${tabs.length} tabs`;
}

// ========== DUPLICATES ==========
let duplicateIds = [];
$("#findDupes").addEventListener("click", findDuplicates);
$("#closeDupes").addEventListener("click", closeDuplicates);

async function findDuplicates() {
  const tabs = await chrome.tabs.query({});
  const byUrl = new Map();

  for (const tab of tabs) {
    if (!tab.url || !isScriptable(tab.url)) continue;
    if (!byUrl.has(tab.url)) byUrl.set(tab.url, []);
    byUrl.get(tab.url).push(tab);
  }

  const list = $("#dupeList");
  list.innerHTML = "";
  duplicateIds = [];

  let dupeCount = 0;
  for (const [url, group] of byUrl) {
    if (group.length < 2) continue;
    const keep = group[0];
    const dupes = group.slice(1);
    dupes.forEach((t) => duplicateIds.push(t.id));
    dupeCount += dupes.length;

    const li = document.createElement("li");
    li.innerHTML = `
      <span class="title" title="${url}">${group[0].title || url}</span>
      <span class="actions">
        <button class="btn small ghost" data-id="${keep.id}" title="Focus tab">${focusIcon}</button>
      </span>
    `;
    list.appendChild(li);
  }

  const empty = $("#dupeEmpty");
  if (dupeCount === 0) {
    empty.textContent = "No duplicates found.";
    empty.style.display = "block";
  } else {
    empty.textContent = `${dupeCount} duplicate(s) found. Ready to close.`;
    empty.style.display = "block";
  }

  $("#closeDupes").disabled = duplicateIds.length === 0;

  list.querySelectorAll("button[data-id]").forEach((b) => {
    b.addEventListener("click", async () => {
      const id = Number(b.dataset.id);
      await chrome.tabs.update(id, { active: true });
      const tab = await chrome.tabs.get(id);
      await chrome.windows.update(tab.windowId, { focused: true });
    });
  });
}

async function closeDuplicates() {
  if (duplicateIds.length === 0) return;
  await chrome.tabs.remove(duplicateIds);
  duplicateIds = [];
  $("#closeDupes").disabled = true;
  $("#dupeList").innerHTML = "";
  $("#dupeEmpty").textContent = "Duplicates closed. Clean slate!";
  refreshTabCount();
}

// ========== SESSIONS ==========
const STORAGE_KEY = "sessions";
$("#saveSession").addEventListener("click", saveSession);

async function getSessions() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  return data[STORAGE_KEY] || [];
}

async function setSessions(sessions) {
  await chrome.storage.local.set({ [STORAGE_KEY]: sessions });
}

async function saveSession() {
  const name = $("#sessionName").value.trim();
  if (!name) return alert("Please enter a session name.");

  const tabs = await chrome.tabs.query({});
  const payload = tabs
    .filter((t) => t.url && isScriptable(t.url))
    .map((t) => ({ url: t.url, title: t.title || t.url }));

  const sessions = await getSessions();
  sessions.unshift({
    id: crypto.randomUUID(),
    name,
    tabs: payload,
    createdAt: Date.now(),
  });
  await setSessions(sessions);
  $("#sessionName").value = "";
  renderSessions();
}

async function renderSessions() {
  const sessions = await getSessions();
  const list = $("#sessionList");
  list.innerHTML = "";

  if (sessions.length === 0) {
    $("#sessionEmpty").style.display = "block";
    return;
  }
  $("#sessionEmpty").style.display = "none";

  sessions.forEach((s) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <span class="title">${s.name} <span style="color:var(--text-muted);font-size:11px;">(${s.tabs.length})</span></span>
      <span class="actions">
        <button class="btn small primary" data-restore="${s.id}">Restore</button>
        <button class="btn small danger" data-delete="${s.id}">${trashIcon}</button>
      </span>
    `;
    list.appendChild(li);
  });

  list.querySelectorAll("button[data-restore]").forEach((b) => {
    b.addEventListener("click", async () => {
      const id = b.dataset.restore;
      const sessions = await getSessions();
      const s = sessions.find((x) => x.id === id);
      if (!s) return;
      const urls = s.tabs.map((t) => t.url);
      await chrome.windows.create({ url: urls });
    });
  });

  list.querySelectorAll("button[data-delete]").forEach((b) => {
    b.addEventListener("click", async () => {
      const id = b.dataset.delete;
      let sessions = await getSessions();
      sessions = sessions.filter((x) => x.id !== id);
      await setSessions(sessions);
      renderSessions();
    });
  });
}

// ========== GROUPING ==========
$("#groupTabs").addEventListener("click", groupTabs);

async function groupTabs() {
  const status = $("#groupStatus");
  status.textContent = "Working...";

  const tabs = await chrome.tabs.query({ currentWindow: true });
  const byDomain = new Map();

  for (const tab of tabs) {
    if (!tab.url || !isScriptable(tab.url)) continue;
    let domain;
    try {
      domain = new URL(tab.url).hostname.replace(/^www\./, "");
    } catch {
      continue;
    }
    if (!byDomain.has(domain)) byDomain.set(domain, []);
    byDomain.get(domain).push(tab.id);
  }

  const colors = [
    "blue",
    "red",
    "yellow",
    "green",
    "pink",
    "purple",
    "cyan",
    "orange",
  ];
  let colorIdx = 0;
  let grouped = 0;

  for (const [domain, ids] of byDomain) {
    if (ids.length < 2) continue;
    try {
      const groupId = await chrome.tabs.group({ tabIds: ids });
      await chrome.tabGroups.update(groupId, {
        title: domain,
        color: colors[colorIdx % colors.length],
        collapsed: false,
      });
      colorIdx++;
      grouped++;
    } catch (e) {
      console.warn("Group failed for", domain, e);
    }
  }

  status.textContent =
    grouped > 0
      ? `Grouped ${grouped} domain(s).`
      : "No domains with 2+ tabs found.";
}

// ========== SAVED TAB GROUPS ==========
const SAVED_GROUPS_KEY = "savedTabGroups";
$("#savedGroupForm").addEventListener("submit", createSavedGroup);
$("#saveCurrentTab").addEventListener("click", saveCurrentTabToGroup);

async function getSavedGroups() {
  const data = await chrome.storage.local.get(SAVED_GROUPS_KEY);
  return data[SAVED_GROUPS_KEY] || [];
}

async function setSavedGroups(groups) {
  await chrome.storage.local.set({ [SAVED_GROUPS_KEY]: groups });
}

async function closeSavedGroupTabs(group) {
  const status = $("#savedGroupStatus");
  const urls = new Set(group.tabs.map((item) => item.url));
  const openTabs = await chrome.tabs.query({});
  const tabIds = openTabs
    .filter((tab) => tab.url && urls.has(tab.url))
    .map((tab) => tab.id);

  if (tabIds.length === 0) {
    status.textContent = `No open tabs found for "${group.name}".`;
    return;
  }

  try {
    await chrome.tabs.remove(tabIds);
    status.textContent = `Closed ${tabIds.length} open tab(s) matching "${group.name}". The group is still saved.`;
  } catch (error) {
    console.error("Failed to close saved group tabs", error);
    status.textContent = `Could not close tabs from "${group.name}": ${error.message}`;
  }
}

async function createSavedGroup(event) {
  event.preventDefault();
  const name = $("#savedGroupName").value.trim();
  if (!name) {
    $("#savedGroupStatus").textContent = "Enter a name for this group.";
    return;
  }

  const groups = await getSavedGroups();
  const group = { id: crypto.randomUUID(), name, tabs: [] };
  groups.unshift(group);
  await setSavedGroups(groups);
  $("#savedGroupName").value = "";
  $("#savedGroupStatus").textContent = `Created "${name}".`;
  await renderSavedGroups();
  $("#savedGroupSelect").value = group.id;
}

async function saveCurrentTabToGroup() {
  const groupId = $("#savedGroupSelect").value;
  const status = $("#savedGroupStatus");
  if (!groupId) {
    status.textContent = "Create or choose a saved group first.";
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url || !isScriptable(tab.url)) {
    status.textContent = "This tab cannot be saved.";
    return;
  }

  const groups = await getSavedGroups();
  const group = groups.find((item) => item.id === groupId);
  if (!group) {
    status.textContent = "That saved group no longer exists.";
    await renderSavedGroups();
    return;
  }
  if (group.tabs.some((item) => item.url === tab.url)) {
    status.textContent = "This tab is already in that group.";
    return;
  }

  group.tabs.push({ url: tab.url, title: tab.title || tab.url });
  await setSavedGroups(groups);
  status.textContent = `Saved tab to "${group.name}".`;
  await renderSavedGroups();
}

function createSavedGroupButton(label, className, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `btn small ${className}`;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

async function renderSavedGroups() {
  const groups = await getSavedGroups();
  const select = $("#savedGroupSelect");
  const selectedGroupId = select.value;
  select.replaceChildren(new Option("Choose a group...", ""));
  groups.forEach((group) => {
    select.add(new Option(group.name, group.id));
  });
  if (groups.some((group) => group.id === selectedGroupId)) {
    select.value = selectedGroupId;
  }

  const list = $("#savedGroupList");
  list.replaceChildren();
  $("#savedGroupEmpty").style.display = groups.length ? "none" : "block";

  groups.forEach((group) => {
    const groupItem = document.createElement("li");
    groupItem.className = "saved-group";

    const heading = document.createElement("div");
    heading.className = "saved-group-heading";
    const title = document.createElement("span");
    title.className = "title";
    title.textContent = `${group.name} (${group.tabs.length})`;
    heading.append(title);

    const actions = document.createElement("span");
    actions.className = "actions";
    const openAll = createSavedGroupButton(
      "Open all",
      "primary",
      async () => {
        const currentGroups = await getSavedGroups();
        const currentGroup = currentGroups.find((item) => item.id === group.id);
        const urls = currentGroup?.tabs.map((item) => item.url) || [];
        if (urls.length) await chrome.windows.create({ url: urls });
      },
    );
    openAll.disabled = group.tabs.length === 0;
    actions.append(
      openAll,
      createSavedGroupButton("Add current", "ghost", async () => {
        select.value = group.id;
        await saveCurrentTabToGroup();
      }),
      createSavedGroupButton("Close tabs", "ghost", () =>
        closeSavedGroupTabs(group),
      ),
      createSavedGroupButton("Delete", "danger", async () => {
        const currentGroups = await getSavedGroups();
        await setSavedGroups(
          currentGroups.filter((item) => item.id !== group.id),
        );
        if (select.value === group.id) select.value = "";
        await renderSavedGroups();
      }),
    );
    heading.append(actions);
    groupItem.append(heading);

    const tabsHeading = document.createElement("p");
    tabsHeading.className = "saved-tabs-heading";
    tabsHeading.textContent = `Tabs saved in this group (${group.tabs.length})`;
    groupItem.append(tabsHeading);

    const tabsList = document.createElement("ul");
    tabsList.className = "list saved-group-tabs";
    tabsList.setAttribute("aria-label", `Tabs saved in ${group.name}`);
    group.tabs.forEach((savedTab) => {
      const tabItem = document.createElement("li");
      tabItem.className = "saved-tab-row";
      const tabInfo = document.createElement("span");
      tabInfo.className = "saved-tab-info";
      const tabTitle = document.createElement("span");
      tabTitle.className = "title";
      tabTitle.textContent = savedTab.title || savedTab.url;
      tabTitle.title = savedTab.url;
      const tabUrl = document.createElement("span");
      tabUrl.className = "saved-tab-url";
      tabUrl.textContent = savedTab.url;
      tabInfo.append(tabTitle, tabUrl);
      const tabActions = document.createElement("span");
      tabActions.className = "actions";
      tabActions.append(
        createSavedGroupButton("Open", "primary", () =>
          chrome.tabs.create({ url: savedTab.url }),
        ),
        createSavedGroupButton("Delete tab", "danger", async () => {
          const currentGroups = await getSavedGroups();
          const currentGroup = currentGroups.find(
            (item) => item.id === group.id,
          );
          if (!currentGroup) return;
          currentGroup.tabs = currentGroup.tabs.filter(
            (item) => item.url !== savedTab.url,
          );
          await setSavedGroups(currentGroups);
          await renderSavedGroups();
        }),
      );
      tabItem.append(tabInfo, tabActions);
      tabsList.append(tabItem);
    });
    if (group.tabs.length === 0) {
      const emptyTabs = document.createElement("li");
      emptyTabs.className = "saved-tabs-empty";
      emptyTabs.textContent = "No tabs saved to this group yet.";
      tabsList.append(emptyTabs);
    }
    groupItem.append(tabsList);
    list.append(groupItem);
  });
}

// ========== SNOOZE ==========
const SNOOZE_KEY = "snoozed";
$("#snoozeTab").addEventListener("click", snoozeCurrentTab);

async function getSnoozed() {
  const data = await chrome.storage.local.get(SNOOZE_KEY);
  return data[SNOOZE_KEY] || [];
}

async function setSnoozed(list) {
  await chrome.storage.local.set({ [SNOOZE_KEY]: list });
}

async function snoozeCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url) return;

  const minutes = Number($("#snoozeMinutes").value);
  const wakeAt = Date.now() + minutes * 60 * 1000;
  const id = crypto.randomUUID();

  const list = await getSnoozed();
  list.push({ id, url: tab.url, title: tab.title || tab.url, wakeAt });
  await setSnoozed(list);

  chrome.alarms.create(`snooze-${id}`, { when: wakeAt });
  await chrome.tabs.remove(tab.id);

  renderSnoozed();
  refreshTabCount();
}

async function renderSnoozed() {
  const list = await getSnoozed();
  const ul = $("#snoozeList");
  ul.innerHTML = "";

  if (list.length === 0) {
    $("#snoozeEmpty").style.display = "block";
    return;
  }
  $("#snoozeEmpty").style.display = "none";

  list.forEach((item) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <span class="title" title="${item.title}">${item.title}</span>
      <span class="actions">
        <button class="btn small primary" data-wake="${item.id}">Wake</button>
        <button class="btn small danger" data-cancel="${item.id}">${trashIcon}</button>
      </span>
    `;
    ul.appendChild(li);
  });

  ul.querySelectorAll("button[data-wake]").forEach((b) => {
    b.addEventListener("click", async () => {
      const id = b.dataset.wake;
      let list = await getSnoozed();
      const item = list.find((x) => x.id === id);
      if (item) {
        await chrome.tabs.create({ url: item.url });
        chrome.alarms.clear(`snooze-${id}`);
        list = list.filter((x) => x.id !== id);
        await setSnoozed(list);
        renderSnoozed();
        refreshTabCount();
      }
    });
  });

  ul.querySelectorAll("button[data-cancel]").forEach((b) => {
    b.addEventListener("click", async () => {
      const id = b.dataset.cancel;
      chrome.alarms.clear(`snooze-${id}`);
      let list = await getSnoozed();
      list = list.filter((x) => x.id !== id);
      await setSnoozed(list);
      renderSnoozed();
    });
  });
}

// Init
(async function init() {
  await refreshTabCount();
  await renderSessions();
  await renderSavedGroups();
  await renderSnoozed();
})();
