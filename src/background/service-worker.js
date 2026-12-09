/* Background service worker: owns the purpose-gate expiry so every YouTube tab locks together, and handles the toolbar button. */
importScripts('../shared/storage.js');
const ALARM = 'fb-gate-expiry';
// Re-reads the gate every time, so a session that was just renewed in a tab is never cleared by a stale alarm.
async function schedule() {
  const g = await FB.storage.get('gate');
  if (g.until > Date.now()) { chrome.alarms.create(ALARM, { when: g.until + 250 }); return; }
  chrome.alarms.clear(ALARM);
  if (g.until) await FB.storage.update('gate', cur => (cur.until && cur.until <= Date.now() ? { purpose: '', until: 0 } : cur));
}
chrome.runtime.onInstalled.addListener(schedule);
chrome.runtime.onStartup.addListener(schedule);
chrome.alarms.onAlarm.addListener(a => { if (a.name === ALARM) schedule(); });
chrome.runtime.onMessage.addListener(m => { if (m?.type === 'gate:changed') schedule(); });
chrome.action.onClicked.addListener(tab => { if (tab.id) chrome.tabs.sendMessage(tab.id, { type: 'panel:toggle' }).catch(() => {}); });
