import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, sep } from 'node:path';
import { randomBytes } from 'node:crypto';
import { server as wisp } from '@mercuryworkshop/wisp-js/server';

const PORT = Number(process.env.PORT || 8080);
const ROOT = join(import.meta.dirname, 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm' };
const KEY_FILE = join(import.meta.dirname, '.key');
let KEY = process.env.PROXY_KEY || (existsSync(KEY_FILE) && readFileSync(KEY_FILE, 'utf8').trim());
if (!KEY) writeFileSync(KEY_FILE, (KEY = randomBytes(16).toString('hex')), { mode: 0o600 });

wisp.options.allow_udp_streams = false; // private and loopback targets are blocked by default

const http = createServer((req, res) => {
  let file;
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    file = join(ROOT, path.endsWith('/') ? `${path}index.html` : path);
    if (!file.startsWith(ROOT + sep) || !statSync(file).isFile()) throw new Error('not a site file');
  } catch {
    return res.writeHead(404).end('Not found');
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});

http.on('upgrade', (req, socket, head) => {
  if (req.url !== `/wisp/${KEY}/`) return socket.destroy();
  wisp.routeRequest(req, socket, head);
});

http.listen(PORT, () => {
  const { CODESPACE_NAME: name, GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN: domain } = process.env;
  const [host, s] = name && domain ? [`${name}-${PORT}.${domain}`, 's'] : [`localhost:${PORT}`, ''];
  const address = `ws${s}://${host}/wisp/${KEY}/`;
  console.log(`\nOpen:   http${s}://${host}/#server=${address}\nServer: ${address}\n`);
});
