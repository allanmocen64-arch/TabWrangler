const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const backgroundSource = fs.readFileSync(
  path.join(__dirname, "..", "background.js"),
  "utf8",
);

function createHarness({ snoozed = [], existingAlarms = [], createTab } = {}) {
  const listeners = {};
  const alarms = new Map(
    existingAlarms.map((alarm) => [alarm.name, { ...alarm }]),
  );
  const calls = { createdTabs: [], createdAlarms: [] };
  let storedSnoozed = snoozed.map((item) => ({ ...item }));

  const event = (name) => ({
    addListener(listener) {
      listeners[name] = listener;
    },
  });

  const chrome = {
    runtime: {
      onInstalled: event("onInstalled"),
      onStartup: event("onStartup"),
    },
    alarms: {
      onAlarm: event("onAlarm"),
      async get(name) {
        return alarms.get(name);
      },
      async create(name, info) {
        calls.createdAlarms.push({ name, info });
        alarms.set(name, { name, ...info });
      },
    },
    storage: {
      local: {
        async get() {
          return { snoozed: storedSnoozed.map((item) => ({ ...item })) };
        },
        async set(value) {
          storedSnoozed = value.snoozed.map((item) => ({ ...item }));
        },
      },
    },
    tabs: {
      async create(options) {
        calls.createdTabs.push(options);
        if (createTab) await createTab(options);
      },
    },
  };

  vm.runInNewContext(backgroundSource, {
    chrome,
    console: { error() {}, warn() {} },
    Date,
  });

  return {
    alarms,
    calls,
    getSnoozed: () => storedSnoozed,
    listeners,
  };
}

test("recreates missing snooze alarms on install and startup", async () => {
  const wakeAt = Date.now() + 60_000;
  const harness = createHarness({
    snoozed: [
      { id: "missing", url: "https://example.com", wakeAt },
      { id: "existing", url: "https://example.org", wakeAt },
    ],
    existingAlarms: [{ name: "snooze-existing", when: wakeAt }],
  });

  await harness.listeners.onInstalled();

  assert.deepEqual(
    harness.calls.createdAlarms.map((alarm) => alarm.name),
    ["snooze-missing"],
  );
  assert.equal(harness.calls.createdAlarms[0].info.when, wakeAt);

  await harness.listeners.onStartup();
  assert.equal(harness.calls.createdAlarms.length, 1);
});

test("keeps a snoozed tab and schedules a retry if opening fails", async () => {
  const item = {
    id: "retry",
    url: "https://example.com",
    wakeAt: Date.now(),
  };
  const harness = createHarness({
    snoozed: [item],
    createTab: async () => {
      throw new Error("tab creation failed");
    },
  });

  await harness.listeners.onAlarm({ name: "snooze-retry" });

  assert.deepEqual(JSON.parse(JSON.stringify(harness.getSnoozed())), [item]);
  assert.deepEqual(JSON.parse(JSON.stringify(harness.calls.createdAlarms)), [
    {
      name: "snooze-retry",
      info: { delayInMinutes: 1 },
    },
  ]);
});

test("removes a snoozed tab after successful restoration", async () => {
  const harness = createHarness({
    snoozed: [{ id: "restore", url: "https://example.com", wakeAt: 0 }],
  });

  await harness.listeners.onAlarm({ name: "snooze-restore" });

  assert.deepEqual(JSON.parse(JSON.stringify(harness.calls.createdTabs)), [
    { url: "https://example.com", active: false },
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(harness.getSnoozed())), []);
});
