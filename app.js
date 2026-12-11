const $ = (id) => document.getElementById(id);
const startPage = $('startPage');
const browserPage = $('browserPage');
const frame = $('browserFrame');
let currentUrl = '';
let historyList = [];
let historyIndex = -1;

function normalize(input) {
  let value = input.trim();
  if (!value) return '';
  if (!/^https?:\/\//i.test(value)) {
    value = value.includes('.') && !value.includes(' ') ? `https://${value}` : `https://www.google.com/search?q=${encodeURIComponent(value)}`;
  }
  try { return new URL(value).href; } catch { return ''; }
}
function showHome() {
  frame.src = 'about:blank';
  browserPage.hidden = true;
  startPage.hidden = false;
  $('address').value = '';
}
function openSite(raw, addHistory = true) {
  const url = normalize(raw);
  if (!url) return;
  currentUrl = url;
  if (addHistory) {
    historyList = historyList.slice(0, historyIndex + 1);
    historyList.push(url);
    historyIndex = historyList.length - 1;
  }
  $('address').value = url;
  $('currentTitle').textContent = new URL(url).hostname;
  $('frameNotice').hidden = false;
  $('openExternal').onclick = () => window.open(url, '_blank', 'noopener');
  startPage.hidden = true;
  browserPage.hidden = false;
  // The Scramjet service worker handles this same-origin proxy path.
  frame.src = `/scramjet/${url}`;
}
function submitAddress() { openSite($('address').value); }
$('go').addEventListener('click', submitAddress);
$('address').addEventListener('keydown', e => { if (e.key === 'Enter') submitAddress(); });
$('quickGo').addEventListener('click', () => openSite($('quickSearch').value));
$('quickSearch').addEventListener('keydown', e => { if (e.key === 'Enter') openSite(e.target.value); });
document.querySelectorAll('.tile').forEach(tile => tile.addEventListener('click', () => openSite(tile.dataset.url)));
$('homeButton').addEventListener('click', showHome);
$('homeTop').addEventListener('click', showHome);
$('back').addEventListener('click', () => { if (historyIndex > 0) { historyIndex--; openSite(historyList[historyIndex], false); } });
$('forward').addEventListener('click', () => { if (historyIndex < historyList.length - 1) { historyIndex++; openSite(historyList[historyIndex], false); } });
$('reload').addEventListener('click', () => { if (currentUrl) frame.src = `/scramjet/${currentUrl}`; });
document.querySelectorAll('.category').forEach(button => button.addEventListener('click', () => {
  const category = button.dataset.category;
  $('collectionTitle').textContent = category;
  document.querySelectorAll('.tile').forEach(tile => { tile.hidden = tile.dataset.category !== category; });
  document.querySelectorAll('.nav').forEach(nav => nav.classList.remove('active'));
  button.classList.add('active');
  startPage.hidden = false;
  browserPage.hidden = true;
}));
$('homeButton').addEventListener('click', () => {
  document.querySelectorAll('.tile').forEach(tile => tile.hidden = false);
  $('collectionTitle').textContent = 'Quick launch';
  document.querySelectorAll('.nav').forEach(nav => nav.classList.remove('active'));
  $('homeButton').classList.add('active');
});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('/scram-sw.js', { scope: '/scramjet/' }).catch(err => {
    console.error('Scramjet service worker registration failed:', err);
  });
}
