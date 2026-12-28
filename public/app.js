const $ = (id) => document.getElementById(id);
const base = new URL('./', location.href).pathname; // "/" in a Codespace, "/repo/" on Pages
const status = (text) => ($('status').textContent = text);
const tabs = [];
let controller, active;

let server = localStorage.getItem('server');
const linked = new URLSearchParams(location.hash.slice(1)).get('server');
if (linked && (!server || server === linked || confirm(`Switch proxy server to ${linked}?`))) localStorage.setItem('server', (server = linked));
if (linked) history.replaceState(null, '', base);

const toUrl = (text) =>
  /^https?:\/\//i.test(text) ? text
  : /^\S+\.\S{2,}$/.test(text) ? `https://${text}`
  : `https://duckduckgo.com/?q=${encodeURIComponent(text)}`;

function select(tab) {
  active = tab;
  for (const t of tabs) {
    t.el.hidden = t !== tab;
    t.chip.ariaCurrent = t === tab ? 'page' : null;
  }
  $('address').value = tab.url;
}

function newTab(url) {
  const [el, chip, name, close] = ['iframe', 'div', 'button', 'button'].map((tag) => document.createElement(tag));
  el.title = 'Web page';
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
  select(tab);
  if (url) tab.frame.go(url);
  else $('address').focus();
}

// Per-tab history: the iframe's own history.back() is shared by all tabs.
setInterval(() => {
  for (const t of tabs) {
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
  if (!url) return;
  active.at += delta;
  active.frame.go(url);
}
$('back').onclick = () => step(-1);
$('forward').onclick = () => step(1);
$('reload').onclick = () => active?.frame.reload();
$('plus').onclick = () => active && newTab();
$('nav').onsubmit = (e) => {
  e.preventDefault();
  const text = $('address').value.trim();
  if (!text || !active) return;
  $('address').blur();
  active.frame.go(toUrl(text));
};
$('settings').onclick = () => {
  const next = prompt('Server address (wss://…/wisp/KEY/)', server ?? '');
  if (next === null) return;
  localStorage.setItem('server', next.trim());
  location.reload();
};

async function start() {
  if (!/^wss?:\/\/.+\/$/.test(server ?? '')) return status('Open the link printed by the server, or press Server and paste the address (it ends in /).');
  const probe = new WebSocket(server);
  probe.onopen = () => probe.close();
  probe.onerror = () => status('Cannot reach the server. Check that the Codespace is running and, from GitHub Pages, that port 8080 is Public.');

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
