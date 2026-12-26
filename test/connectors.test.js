'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { connectorStatus, syncBriefToBox, speakWithDeepgram } = require('../lib/connectors');

test('no gateway URL => explicit mock, never faked live', async () => {
  const status = connectorStatus({});
  assert.equal(status.box.mode, 'mock');
  assert.equal(status.deepgram.mode, 'mock');
  const box = await syncBriefToBox('# brief', { env: {} });
  assert.equal(box.mock, true);
  assert.match(box.message, /MOCK/);
  const dg = await speakWithDeepgram('hello', { env: {} });
  assert.equal(dg.mock, true);
  assert.equal(dg.audio, null);
});

test('Box upload goes to gateway upload path, attributes first, NO auth header', async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, status: 201, json: async () => ({ entries: [{ id: 'file-123' }] }) };
  };
  const env = { BOX_GATEWAY_URL: 'http://sprite.internal/v1/gateway/box/conn_test/' };
  const out = await syncBriefToBox('# brief', { env, fetchImpl: fakeFetch, fileName: 'brief.md' });
  assert.equal(out.mock, false);
  assert.equal(out.fileId, 'file-123');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url,
    'http://sprite.internal/v1/gateway/box/conn_test/upload/files/content');
  assert.equal(calls[0].init.headers, undefined, 'must not send Authorization; gateway adds the key');
  const keys = [...calls[0].init.body.keys()];
  assert.deepEqual(keys, ['attributes', 'file'], 'attributes must precede file');
});

test('Box 409 conflict uploads a new version of the existing file', async () => {
  const urls = [];
  const fakeFetch = async (url) => {
    urls.push(url);
    if (urls.length === 1) {
      return { ok: false, status: 409,
        json: async () => ({ context_info: { conflicts: [{ id: 'file-9' }] } }) };
    }
    return { ok: true, status: 201, json: async () => ({ entries: [{ id: 'file-9' }] }) };
  };
  const env = { BOX_GATEWAY_URL: 'https://api.sprites.dev/v1/gateway/box/conn_x' };
  const out = await syncBriefToBox('# v2', { env, fetchImpl: fakeFetch, fileName: 'brief.md' });
  assert.equal(out.fileId, 'file-9');
  assert.match(urls[1], /upload\/files\/file-9\/content$/);
});

test('Deepgram speak posts text to gateway with no auth header', async () => {
  let seen;
  const fakeFetch = async (url, init) => {
    seen = { url, init };
    return { ok: true, status: 200,
      headers: { get: () => 'audio/mpeg' },
      arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
  };
  const env = { DEEPGRAM_GATEWAY_URL: 'http://sprite.internal/v1/gateway/deepgram/conn_y' };
  const out = await speakWithDeepgram('top three', { env, fetchImpl: fakeFetch });
  assert.equal(out.mock, false);
  assert.equal(out.audio.length, 3);
  assert.match(seen.url, /\/v1\/speak\?model=aura-2-thalia-en$/);
  assert.equal(seen.init.headers.authorization, undefined);
  assert.deepEqual(JSON.parse(seen.init.body), { text: 'top three' });
});
