
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm.name.startsWith("snooze-")) return;

  const id = alarm.name.replace("snooze-", "");
  const { snoozed = [] } = await chrome.storage.local.get("snoozed");
  const item = snoozed.find((x) => x.id === id);
  if (!item) return;

  try {
    await chrome.tabs.create({ url: item.url, active: false });
  } catch (e) {
    console.warn("Failed to restore snoozed tab", e);
  }

  const remaining = snoozed.filter((x) => x.id !== id);
  await chrome.storage.local.set({ snoozed: remaining });
});