import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const sibling = `${root}public-sibling-test`;
const PORT = 3999;
const base = `http://127.0.0.1:${PORT}`;
let proc;

before(async () => {
  mkdirSync(sibling, { recursive: true });
  writeFileSync(`${sibling}/secret.txt`, 'secret');
  proc = spawn(process.execPath, ['server.js'], { cwd: root, env: { ...process.env, PORT: String(PORT) } });
  await new Promise((resolve) => proc.stdout.once('data', resolve));
});

after(() => {
  proc?.kill();
  rmSync(sibling, { recursive: true, force: true });
});

test('serves the app', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
});

test('refuses encoded traversal into a sibling directory', async () => {
  const res = await fetch(`${base}/..%2Fpublic-sibling-test%2Fsecret.txt`);
  assert.notEqual(res.status, 200);
  assert.notEqual(await res.text(), 'secret');
});
