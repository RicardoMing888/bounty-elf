'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server');

let server, base, tmpDir;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bounty-elf-'));
  server = createServer({ dataFile: path.join(tmpDir, 'tasks.json'), env: {} });
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); fs.rmSync(tmpDir, { recursive: true, force: true }); });

test('health + seeded plan + brief', async () => {
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ok, true);
  assert.equal(health.connectors.box.mode, 'mock');

  const plan = await (await fetch(`${base}/api/plan`)).json();
  assert.ok(plan.openCount >= 5);
  assert.equal(plan.focusTop3.length, 3);
  assert.ok(plan.overdue.length >= 1, 'seed includes an overdue rescue item');

  const brief = await (await fetch(`${base}/api/brief.md`)).text();
  assert.match(brief, /Focus top 3/);

  const html = await (await fetch(`${base}/`)).text();
  assert.match(html, /BOUNTY ELF/);
});

test('quick-add -> done -> delete round trip', async () => {
  const created = await (await fetch(`${base}/api/tasks/quick`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: 'Ship demo by 2027-01-01 prize $2500 effort 2h' }),
  })).json();
  assert.equal(created.title, 'Ship demo');
  assert.equal(created.prizeUsd, 2500);

  const done = await (await fetch(`${base}/api/tasks/${created.id}/done`, { method: 'POST' })).json();
  assert.equal(done.status, 'done');

  const del = await (await fetch(`${base}/api/tasks/${created.id}`, { method: 'DELETE' })).json();
  assert.equal(del.deleted, true);
});

test('box sync in mock mode is labelled mock; bad input 400s', async () => {
  const sync = await (await fetch(`${base}/api/box/sync`, { method: 'POST' })).json();
  assert.equal(sync.mock, true);

  const bad = await fetch(`${base}/api/tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'no date' }),
  });
  assert.equal(bad.status, 400);
});
