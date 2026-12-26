'use strict';
/**
 * Bounty Elf server — zero-dependency Node http.
 * Runs the same locally and on a Fly.io Sprite (port 8080 by default,
 * which is what the Sprite URL routes to).
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { buildPlan, parseQuickAdd, renderBrief, spokenSummary } = require('./lib/elf');
const { connectorStatus, syncBriefToBox, speakWithDeepgram } = require('./lib/connectors');
const { createStore } = require('./lib/store');

const INDEX = path.join(__dirname, 'public', 'index.html');

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj, null, 2);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(body);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 1e6) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new Error('invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

function createServer(opts = {}) {
  const store = opts.store || createStore(opts.dataFile);
  const env = opts.env || process.env;

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const route = `${req.method} ${url.pathname}`;
    try {
      if (route === 'GET /' || route === 'GET /index.html') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        return res.end(fs.readFileSync(INDEX));
      }
      if (route === 'GET /api/health') {
        return sendJson(res, 200, { ok: true, app: 'bounty-elf', connectors: connectorStatus(env) });
      }
      if (route === 'GET /api/connectors') {
        return sendJson(res, 200, connectorStatus(env));
      }
      if (route === 'GET /api/plan') {
        const now = url.searchParams.get('now')
          ? new Date(url.searchParams.get('now')).getTime() : Date.now();
        return sendJson(res, 200, buildPlan(store.list(), now));
      }
      if (route === 'GET /api/tasks') return sendJson(res, 200, store.list());
      if (route === 'GET /api/brief.md') {
        res.writeHead(200, { 'content-type': 'text/markdown; charset=utf-8' });
        return res.end(renderBrief(buildPlan(store.list())));
      }
      if (route === 'POST /api/tasks') {
        const body = await readJson(req);
        if (!body.title || !body.dueAt || Number.isNaN(Date.parse(body.dueAt))) {
          return sendJson(res, 400, { error: 'title and a valid dueAt are required' });
        }
        const task = store.add({
          title: String(body.title).slice(0, 200),
          dueAt: new Date(body.dueAt).toISOString(),
          prizeUsd: Number(body.prizeUsd) || 0,
          effortHours: body.effortHours == null ? null : Number(body.effortHours),
          hardStop: body.hardStop ? String(body.hardStop).slice(0, 200) : undefined,
        });
        return sendJson(res, 201, task);
      }
      if (route === 'POST /api/tasks/quick') {
        const body = await readJson(req);
        const parsed = parseQuickAdd(body.text);
        return sendJson(res, 201, store.add(parsed));
      }
      const taskAction = url.pathname.match(/^\/api\/tasks\/([\w-]+)\/(done|reopen)$/);
      if (req.method === 'POST' && taskAction) {
        const t = store.update(taskAction[1], { status: taskAction[2] === 'done' ? 'done' : 'open' });
        return t ? sendJson(res, 200, t) : sendJson(res, 404, { error: 'task not found' });
      }
      const taskDelete = url.pathname.match(/^\/api\/tasks\/([\w-]+)$/);
      if (req.method === 'DELETE' && taskDelete) {
        return store.remove(taskDelete[1])
          ? sendJson(res, 200, { deleted: true })
          : sendJson(res, 404, { error: 'task not found' });
      }
      if (route === 'POST /api/box/sync') {
        const brief = renderBrief(buildPlan(store.list()));
        const result = await syncBriefToBox(brief, { env, fetchImpl: opts.fetchImpl });
        return sendJson(res, 200, result);
      }
      if (route === 'POST /api/deepgram/speak') {
        const text = spokenSummary(buildPlan(store.list()));
        const result = await speakWithDeepgram(text, { env, fetchImpl: opts.fetchImpl });
        if (result.mock) return sendJson(res, 200, result);
        res.writeHead(200, { 'content-type': result.contentType });
        return res.end(result.audio);
      }
      return sendJson(res, 404, { error: `no route for ${route}` });
    } catch (err) {
      return sendJson(res, err.status || 400, { error: err.message });
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 8080;
  createServer().listen(port, () => {
    const status = connectorStatus();
    console.log(`🎄 Bounty Elf listening on http://localhost:${port}`);
    console.log(`   Box connector: ${status.box.mode} · Deepgram connector: ${status.deepgram.mode}`);
    if (status.box.mode === 'mock') {
      console.log('   (mock mode: set BOX_GATEWAY_URL from the Sprites connector dashboard for live Box filing)');
    }
  });
}

module.exports = { createServer };
