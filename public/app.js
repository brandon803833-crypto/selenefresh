const $ = (id) => document.getElementById(id);
const startPage = $('startPage');
const browserPage = $('browserPage');
const originalFrame = $('browserFrame');
let controller = null;
let activeFrame = null;
let currentUrl = '';
let historyList = [];
let historyIndex = -1;
let initPromise = null;

function normalize(input) {
  let value = String(input || '').trim();
  if (!value) return '';
  if (!/^https?:\/\//i.test(value)) {
    value = value.includes('.') && !value.includes(' ')
      ? `https://${value}`
      : `https://www.google.com/search?q=${encodeURIComponent(value)}`;
  }
  try {
    const parsed = new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
  } catch { return ''; }
}

function setNotice(message) {
  const notice = $('frameNotice');
  notice.textContent = message;
  notice.hidden = !message;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = [...document.scripts].find(script => script.src === new URL(src, location.href).href);
    if (existing?.dataset.loaded === 'yes') return resolve();
    const script = existing || document.createElement('script');
    script.src = src;
    script.onload = () => { script.dataset.loaded = 'yes'; resolve(); };
    script.onerror = () => reject(new Error(`Could not load ${src}`));
    if (!existing) document.head.append(script);
  });
}

async function initializeProxy() {
  if (controller) return controller;
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!('serviceWorker' in navigator) || location.protocol !== 'https:') {
      throw new Error('The in-site browser needs HTTPS and service-worker support.');
    }
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
      updateViaCache: 'none'
    });
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('The browser service worker did not take control. Reload the page and try again.')), 12000);
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          clearTimeout(timeout);
          resolve();
        }, { once: true });
      });
    }

    // The runtime must load before the controller API.
    await loadScript('/scram/scramjet.js');
    await loadScript('/controller/controller.api.js');
    const { default: LibcurlClient } = await import('/libcurl/index.mjs');
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const transport = new LibcurlClient({ wisp: `${scheme}//${location.host}/wisp/` });
    const api = window.$scramjetController;
    if (!api?.Controller) throw new Error('Scramjet controller did not load.');
    controller = new api.Controller({
      serviceworker: navigator.serviceWorker.controller || registration.active,
      transport,
      config: {
        prefix: '/~/sj/',
        scramjetPath: '/scram/scramjet.js',
        injectPath: '/controller/controller.inject.js',
        wasmPath: '/scram/scramjet.wasm'
      },
      scramjetConfig: { flags: { allowFailedIntercepts: true } }
    });
    await controller.wait();
    // Keep the worker's in-memory routing table alive between navigations.
    window.setInterval(() => navigator.serviceWorker.controller?.postMessage('keepalive'), 15000);
    return controller;
  })();
  try { return await initPromise; }
  catch (error) { initPromise = null; throw error; }
}

function showHome() {
  if (activeFrame?.element) activeFrame.element.remove();
  activeFrame = null;
  browserPage.hidden = true;
  startPage.hidden = false;
  $('address').value = '';
  document.querySelectorAll('.tile').forEach(tile => tile.hidden = false);
  $('collectionTitle').textContent = 'Quick launch';
  document.querySelectorAll('.nav').forEach(nav => nav.classList.remove('active'));
  $('homeButton').classList.add('active');
}

async function openSite(raw, addHistory = true) {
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
  $('openExternal').onclick = () => window.open(url, '_blank', 'noopener,noreferrer');
  startPage.hidden = true;
  browserPage.hidden = false;
  setNotice('Starting the in-site browser…');
  try {
    await initializeProxy();
    if (!activeFrame) {
      activeFrame = controller.createFrame();
      activeFrame.element.id = 'browserFrame';
      activeFrame.element.title = 'In-site browser';
      activeFrame.element.setAttribute('allow', 'fullscreen; autoplay; clipboard-read; clipboard-write');
      activeFrame.element.style.cssText = 'display:block;width:100%;height:100%;border:0;background:white;';
      originalFrame.remove();
      browserPage.insertBefore(activeFrame.element, $('frameNotice'));
    }
    activeFrame.go(url);
    setNotice('If this site refuses to load, use “Open original site”. Some sites restrict proxy access or sign-in.');
  } catch (error) {
    console.error('In-site browser error:', error);
    setNotice(`${error.message} You can still try the original website in a new tab.`);
  }
}

function submitAddress() { openSite($('address').value); }
$('go').addEventListener('click', submitAddress);
$('address').addEventListener('keydown', e => { if (e.key === 'Enter') submitAddress(); });
$('quickGo').addEventListener('click', () => openSite($('quickSearch').value));
$('quickSearch').addEventListener('keydown', e => { if (e.key === 'Enter') openSite(e.target.value); });
document.querySelectorAll('.tile').forEach(tile => tile.addEventListener('click', () => {
  const url = tile.dataset.url;
  if (tile.dataset.external === 'true') window.open(url, '_blank', 'noopener,noreferrer');
  else openSite(url);
}));
$('homeButton').addEventListener('click', showHome);
$('homeTop').addEventListener('click', showHome);
$('back').addEventListener('click', () => {
  if (historyIndex > 0) {
    historyIndex--;
    openSite(historyList[historyIndex], false);
  }
});
$('forward').addEventListener('click', () => {
  if (historyIndex < historyList.length - 1) {
    historyIndex++;
    openSite(historyList[historyIndex], false);
  }
});
$('reload').addEventListener('click', () => { if (currentUrl) openSite(currentUrl, false); });
document.querySelectorAll('.category').forEach(button => button.addEventListener('click', () => {
  const category = button.dataset.category;
  $('collectionTitle').textContent = category;
  document.querySelectorAll('.tile').forEach(tile => { tile.hidden = tile.dataset.category !== category; });
  document.querySelectorAll('.nav').forEach(nav => nav.classList.remove('active'));
  button.classList.add('active');
  startPage.hidden = false;
  browserPage.hidden = true;
}));
