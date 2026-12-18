import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { apply, inject, name } from '../index.js';

let server;
let port;
let token = 'test-token';
let bridgeFile;
let registered;
let notes;
let received;

function listen(handler) {
  return new Promise(resolve => {
    server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => {
      port = server.address().port;
      resolve();
    });
  });
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => data += chunk);
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch (err) { reject(err); } });
    req.on('error', reject);
  });
}

before(async () => {
  bridgeFile = path.join(os.tmpdir(), `dsh-memo-bridge-test-${process.pid}.json`);
  process.env.THREE_NOTE_BRIDGE_FILE = bridgeFile;
  notes = [];
  received = [];
  await listen(async (req, res) => {
    const send = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    };
    const auth = String(req.headers.authorization || '');
    if (req.url === '/health') return send(200, { ok: true });
    if (auth !== `Bearer ${token}`) return send(401, { ok: false, error: 'unauthorized' });
    if (req.method === 'POST' && req.url === '/notes') {
      const payload = await readJson(req);
      received.push(payload);
      const note = { id: 'test-note', title: 'test', created_at: 1, updated_at: 1 };
      notes.push(note);
      return send(201, { ok: true, note });
    }
    if (req.method === 'GET' && req.url.startsWith('/notes')) {
      return send(200, { ok: true, notes });
    }
    return send(404, { ok: false, error: 'not_found' });
  });
  fs.writeFileSync(bridgeFile, JSON.stringify({
    port,
    token,
    url: `http://127.0.0.1:${port}`
  }));
  registered = [];
  apply({ tools: { register(definition) { registered.push(definition); } } });
});

after(async () => {
  delete process.env.THREE_NOTE_BRIDGE_FILE;
  try { fs.unlinkSync(bridgeFile); } catch {}
  await new Promise(resolve => server.close(resolve));
});

test('registers memo tools', () => {
  assert.equal(name, 'memo-bridge');
  assert.deepEqual(inject, ['tools']);
  assert.deepEqual(registered.map(tool => tool.name), ['memo_add', 'memo_search']);
  for (const tool of registered) {
    assert.equal(typeof tool.execute, 'function');
    assert.equal(tool.parameters.type, 'object');
  }
});

test('memo_add writes text through the authenticated bridge', async () => {
  const tool = registered.find(item => item.name === 'memo_add');
  const result = await tool.execute({ text: '明天下午三点评审' });
  assert.equal(result.ok, true);
  assert.equal(result.note.id, 'test-note');
  assert.equal(received.at(-1).body, '明天下午三点评审');
  assert.match(received.at(-1).request_id, /^[0-9a-f-]{36}$/);
});

test('memo_search returns notes through the authenticated bridge', async () => {
  const tool = registered.find(item => item.name === 'memo_search');
  const result = await tool.execute({ query: '评审', limit: 5 });
  assert.equal(result.ok, true);
  assert.equal(result.notes[0].id, 'test-note');
});

test('missing bridge file gives a readable error', async () => {
  const tool = registered.find(item => item.name === 'memo_add');
  fs.unlinkSync(bridgeFile);
  await assert.rejects(
    () => tool.execute({ text: '内容' }),
    /三秒记未运行或会话桥接尚未启动/
  );
});
