'use strict';

const replicaOrigin = 'https://ismc-cleanroom-twin-10-1.ismc-7100.chatgpt.site';
const storageKeys = ['ismc-twin-v2', 'ismc-twin-v1', 'ismc-data-records-v1'];
const status = document.getElementById('status');
let recipient;

function sendSnapshot() {
  if (!recipient || recipient.closed) return;
  try {
    const [current, legacy, records] = storageKeys.map(key => localStorage.getItem(key));
    recipient.postMessage({ type: 'cleanroom-source-snapshot', working: current ?? legacy, records }, replicaOrigin);
    status.textContent = '副本已連線。同步期間請保留此視窗。';
  } catch {
    status.textContent = '瀏覽器目前無法讀取原站資料。';
  }
}

window.addEventListener('message', event => {
  if (event.origin !== replicaOrigin || !window.opener || event.source !== window.opener) return;
  if (event.data?.type !== 'cleanroom-source-request') return;
  recipient = event.source;
  sendSnapshot();
});

window.addEventListener('storage', event => {
  if (event.key === null || storageKeys.includes(event.key)) sendSnapshot();
});
