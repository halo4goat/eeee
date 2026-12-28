import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const child = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: '8099', PROXY_KEY: 'testkey' }, stdio: 'ignore' });
const first = (path) => new Promise((done) => {
  const ws = new WebSocket(`ws://localhost:8099${path}`);
  ws.binaryType = 'arraybuffer';
  ws.onmessage = (e) => { done(new Uint8Array(e.data)[0]); ws.close(); };
  ws.onerror = () => done('refused');
});
try {
  await new Promise((r) => setTimeout(r, 1000));
  assert.equal((await fetch('http://localhost:8099/')).status, 200);
  assert.equal((await fetch('http://localhost:8099/..%2Fserver.js')).status, 404);
  assert.equal(await first('/wisp/wrong/'), 'refused');
  assert.equal(await first('/wisp/testkey/'), 3); // Wisp CONTINUE packet
  console.log('ok');
} finally {
  child.kill();
}
