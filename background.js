
const SNOOZED_KEY = "snoozed";
const SNOOZE_ALARM_PREFIX = "snooze-";
const RESTORE_RETRY_DELAY_MINUTES = 1;

async function reconcileSnoozeAlarms() {
  const { [SNOOZED_KEY]: snoozed = [] } = await chrome.storage.local.get(
    SNOOZED_KEY,
  );

  for (const item of snoozed) {
    const alarmName = `${SNOOZE_ALARM_PREFIX}${item.id}`;
    const alarm = await chrome.alarms.get(alarmName);
    if (!alarm) {
      await chrome.alarms.create(alarmName, {
        when: Math.max(item.wakeAt, Date.now()),
      });
    }
  }
}

function registerSnoozeAlarmReconciliation(event) {
  event.addListener(() =>
    reconcileSnoozeAlarms().catch((error) => {
      console.error("Failed to reconcile snooze alarms", error);
    }),
  );
}

registerSnoozeAlarmReconciliation(chrome.runtime.onInstalled);
registerSnoozeAlarmReconciliation(chrome.runtime.onStartup);

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm.name.startsWith(SNOOZE_ALARM_PREFIX)) return;

  const id = alarm.name.slice(SNOOZE_ALARM_PREFIX.length);
  const { [SNOOZED_KEY]: snoozed = [] } = await chrome.storage.local.get(
    SNOOZED_KEY,
  );
  const item = snoozed.find((x) => x.id === id);
  if (!item) return;

  try {
    await chrome.tabs.create({ url: item.url, active: false });
  } catch (error) {
    console.warn("Failed to restore snoozed tab", error);
    try {
      await chrome.alarms.create(alarm.name, {
        delayInMinutes: RESTORE_RETRY_DELAY_MINUTES,
      });
    } catch (retryError) {
      console.error("Failed to schedule snooze restore retry", retryError);
    }
    return;
  }

  const { [SNOOZED_KEY]: currentSnoozed = [] } =
    await chrome.storage.local.get(SNOOZED_KEY);
  const remaining = currentSnoozed.filter((x) => x.id !== id);
  await chrome.storage.local.set({ [SNOOZED_KEY]: remaining });
});
