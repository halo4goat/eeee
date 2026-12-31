const $ = (id) => document.getElementById(id);
const base = new URL('./', location.href).pathname; // "/" in a Codespace, "/repo/" on Pages
const status = (text) => ($('status').textContent = text);
const tabs = [];
let controller, active;

const DEFAULT_SERVER = 'wss://anura.pro/';
let saved = localStorage.getItem('wisp');
const linked = new URLSearchParams(location.hash.slice(1)).get('server');
if (linked && (!saved || saved === linked || confirm(`Switch proxy server to ${linked}?`))) localStorage.setItem('wisp', (saved = linked));
if (linked) history.replaceState(null, '', base);
const server = saved || DEFAULT_SERVER;

const toUrl = (text) =>
  /^https?:\/\//i.test(text) ? text
  : /^\S+\.\S{2,}$/.test(text) ? `https://${text}`
  : `https://duckduckgo.com/?q=${encodeURIComponent(text)}`;

function select(tab) {
  active = tab;
  for (const t of tabs) {
    t.el.hidden = t !== tab || t.home;
    t.chip.ariaCurrent = t === tab ? 'page' : null;
  }
  $('home').hidden = !tab.home;
  $('address').value = tab.url;
}

function newTab(url) {
  const [el, chip, name, close] = ['iframe', 'div', 'button', 'button'].map((tag) => document.createElement(tag));
  el.title = 'Web page';
  // lets sites autoplay video and go fullscreen inside the tab
  el.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture; clipboard-write';
  el.allowFullscreen = true;
  chip.className = 'tab';
  name.textContent = 'New tab';
  close.textContent = '×';
  close.ariaLabel = 'Close tab';
  chip.append(name, close);
  $('strip').insertBefore(chip, $('plus'));
  $('stage').append(el);
  const tab = { el, chip, name, frame: controller.createFrame(el), url: '', history: [], at: -1 };
  name.onclick = () => select(tab);
  close.onclick = () => {
    const i = tabs.indexOf(tab);
    tabs.splice(i, 1);
    el.remove();
    chip.remove();
    if (!tabs.length) newTab();
    else if (active === tab) select(tabs[Math.min(i, tabs.length - 1)]);
  };
  // links that would open a real window open as a tab here instead
  el.onload = () => el.contentDocument?.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[target="_blank"]');
    if (!link) return;
    e.preventDefault();
    newTab(link.href); // Scramjet's hooked getter already returns the site's own URL
  }, true);
  tabs.push(tab);
  active = tab;
  if (!url) [tab.history, tab.at] = [[''], 0];
  load(tab, url ?? '');
  if (!url) $('search').focus();
}

// '' is the new tab page
function load(tab, url) {
  tab.home = !url;
  if (url) tab.frame.go(url);
  else {
    tab.el.src = 'about:blank'; // also stops whatever was playing
    tab.url = '';
    tab.name.textContent = 'New tab';
  }
  if (tab !== active) return;
  select(tab);
  $('address').value = url;
}

const SHORTCUTS = {
  YouTube: 'https://www.youtube.com',
  Wikipedia: 'https://en.wikipedia.org',
  Reddit: 'https://www.reddit.com',
  Twitch: 'https://www.twitch.tv',
  SoundCloud: 'https://soundcloud.com',
  GitHub: 'https://github.com',
};
for (const [label, url] of Object.entries(SHORTCUTS)) {
  const tile = document.createElement('button');
  tile.dataset.letter = label[0];
  tile.textContent = label;
  tile.onclick = () => load(active, url);
  $('links').append(tile);
}

// Per-tab history: the iframe's own history.back() is shared by all tabs.
setInterval(() => {
  for (const t of tabs) {
    if (t.home) continue;
    try {
      const { href } = t.el.contentWindow.location;
      if (href === 'about:blank') continue;
      const url = $scramjet.unrewriteUrl(href, t.frame.context);
      t.name.textContent = t.el.contentDocument.title || new URL(url).hostname;
      if (url === t.url) continue;
      t.url = url;
      if (url !== t.history[t.at]) t.history.splice(++t.at, Infinity, url);
      if (t === active && document.activeElement !== $('address')) $('address').value = url;
    } catch {
      // mid-navigation; the next tick reads it
    }
  }
}, 300);

function step(delta) {
  const url = active?.history[active.at + delta];
  if (url === undefined) return;
  active.at += delta;
  load(active, url);
}
$('back').onclick = () => step(-1);
$('forward').onclick = () => step(1);
$('reload').onclick = () => active?.home === false && active.frame.reload();
$('home-btn').onclick = () => {
  if (active?.home !== false) return;
  active.history.splice(++active.at, Infinity, '');
  load(active, '');
};
$('find').onsubmit = (e) => {
  e.preventDefault();
  const text = $('search').value.trim();
  if (!text) return;
  $('search').value = '';
  load(active, toUrl(text));
};
$('plus').onclick = () => active && newTab();
$('nav').onsubmit = (e) => {
  e.preventDefault();
  const text = $('address').value.trim();
  if (!text || !active) return;
  $('address').blur();
  load(active, toUrl(text));
};
$('settings').onclick = () => {
  const next = prompt('Proxy server address (empty = default)', server);
  if (next === null) return;
  if (next.trim()) localStorage.setItem('wisp', next.trim());
  else localStorage.removeItem('wisp');
  location.reload();
};

async function start() {
  if (!/^wss?:\/\/.+\/$/.test(server)) return status('The server address must start with wss:// and end with /. Press Server to fix it.');
  const probe = new WebSocket(server);
  probe.onopen = () => probe.close();
  probe.onerror = () => status(`Cannot reach ${server}. Press Server to use a different one.`);

  await navigator.serviceWorker.register('sw.js');
  const { active: worker } = await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) {
    await new Promise((done) => {
      const retry = setTimeout(() => location.reload(), 3000); // a hard reload leaves the page uncontrolled
      navigator.serviceWorker.oncontrollerchange = () => done(clearTimeout(retry));
    });
  }
  const { LibcurlClient } = await import('./libcurl/index.mjs');
  controller = new $scramjetController.Controller({
    serviceworker: worker,
    transport: new LibcurlClient({ wisp: server }),
    config: {
      prefix: `${base}~/sj/`,
      scramjetPath: `${base}scramjet/scramjet.js`,
      wasmPath: `${base}scramjet/scramjet.wasm`,
      injectPath: `${base}controller/controller.inject.js`,
    },
  });
  await controller.wait();
  newTab();
}
start().catch((e) => status(`Could not start: ${e.message}`));
