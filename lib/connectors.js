'use strict';
/**
 * Sprites connector clients (Box primary, Deepgram optional).
 *
 * How connectors work (Fly.io docs, checked 2026-12-25):
 *  - The credential lives in your Fly.io organization, encrypted.
 *  - The Sprite calls a gateway URL and sends NO Authorization header;
 *    the gateway identifies the calling Sprite, checks the access
 *    policy (deny-by-default), attaches the stored credential, and
 *    forwards to the provider. The key never enters the Sprite.
 *  - Gateway base:  Sprites 2: http://sprite.internal/v1/gateway/<provider>/<connection_id>
 *                   Sprites 1: https://api.sprites.dev/v1/gateway/<provider>/<connection_id>
 *    Copy the exact base URL from the connector's dashboard page into
 *    BOX_GATEWAY_URL / DEEPGRAM_GATEWAY_URL. Those env vars contain a
 *    URL + connection id only — never a provider key.
 *
 * Local development: with no gateway URL set, both clients run in an
 * explicitly-labelled MOCK mode so the whole app demos offline. Mock
 * results always carry `mock: true` and are never presented as live.
 *
 * NOT YET TESTED against a real Sprite/Box/Deepgram account — see
 * README "Status" section. Paths are env-overridable in case the
 * connector catalog exposes a different route shape.
 */

function trimSlash(u) { return String(u).replace(/\/+$/, ''); }

function connectorStatus(env = process.env) {
  return {
    box: {
      mode: env.BOX_GATEWAY_URL ? 'gateway' : 'mock',
      gatewayConfigured: Boolean(env.BOX_GATEWAY_URL),
      note: env.BOX_GATEWAY_URL
        ? 'Calls go through the Sprites gateway; no Box key on this machine.'
        : 'BOX_GATEWAY_URL not set — mock mode, nothing leaves this machine.',
    },
    deepgram: {
      mode: env.DEEPGRAM_GATEWAY_URL ? 'gateway' : 'mock',
      gatewayConfigured: Boolean(env.DEEPGRAM_GATEWAY_URL),
      note: env.DEEPGRAM_GATEWAY_URL
        ? 'Calls go through the Sprites gateway; no Deepgram key on this machine.'
        : 'DEEPGRAM_GATEWAY_URL not set — mock mode (browser speech fallback in UI).',
    },
  };
}

/**
 * File the daily brief into Box via the connector.
 * Upload route per Fly.io community report on the Box connector:
 * POST <gateway>/upload/files/content, multipart with `attributes`
 * BEFORE `file`. On a name conflict (409) Box returns the existing
 * file id; we then upload a new version via upload/files/{id}/content.
 */
async function syncBriefToBox(markdown, opts = {}) {
  const env = opts.env || process.env;
  const fetchImpl = opts.fetchImpl || fetch;
  const fileName = opts.fileName || `bounty-elf-brief-${new Date().toISOString().slice(0, 10)}.md`;
  const folderId = env.BOX_FOLDER_ID || '0';

  if (!env.BOX_GATEWAY_URL) {
    return {
      mock: true,
      provider: 'box',
      action: 'would-upload',
      fileName,
      bytes: Buffer.byteLength(markdown),
      message: 'MOCK: set BOX_GATEWAY_URL (from the Sprites connector dashboard) to file this brief into Box for real.',
    };
  }

  const base = trimSlash(env.BOX_GATEWAY_URL);
  const uploadPath = env.BOX_UPLOAD_PATH || 'upload/files/content';

  async function upload(url, attributes) {
    const form = new FormData();
    // Order matters for the Box connector: attributes first, then file.
    form.append('attributes', JSON.stringify(attributes));
    form.append('file', new Blob([markdown], { type: 'text/markdown' }), fileName);
    // Deliberately NO Authorization header: the gateway attaches the key.
    return fetchImpl(url, { method: 'POST', body: form });
  }

  let res = await upload(`${base}/${uploadPath}`, { name: fileName, parent: { id: folderId } });
  let body = await res.json().catch(() => ({}));

  if (res.status === 409) {
    const conflictId =
      body?.context_info?.conflicts?.[0]?.id || body?.context_info?.conflicts?.id;
    if (conflictId) {
      const versionPath = (env.BOX_VERSION_PATH || 'upload/files/{id}/content').replace('{id}', conflictId);
      res = await upload(`${base}/${versionPath}`, { name: fileName });
      body = await res.json().catch(() => ({}));
    }
  }

  if (!res.ok) {
    const err = new Error(`Box connector upload failed: HTTP ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  const entry = body.entries?.[0] || body;
  return {
    mock: false,
    provider: 'box',
    action: 'uploaded',
    fileName,
    fileId: entry.id || null,
    message: `Filed ${fileName} to Box through the Sprites connector (key never entered the Sprite).`,
  };
}

/**
 * Ask Deepgram (Aura TTS) to read the plan aloud, via the connector.
 * Returns { mock, audio: Buffer|null, contentType, text }.
 * Route shape is env-overridable; untested against a live connector.
 */
async function speakWithDeepgram(text, opts = {}) {
  const env = opts.env || process.env;
  const fetchImpl = opts.fetchImpl || fetch;
  if (!env.DEEPGRAM_GATEWAY_URL) {
    return {
      mock: true,
      provider: 'deepgram',
      audio: null,
      contentType: null,
      text,
      message: 'MOCK: set DEEPGRAM_GATEWAY_URL to hear the elf via Deepgram Aura; UI falls back to browser speech.',
    };
  }
  const base = trimSlash(env.DEEPGRAM_GATEWAY_URL);
  const path = env.DEEPGRAM_SPEAK_PATH || 'v1/speak?model=aura-2-thalia-en';
  const res = await fetchImpl(`${base}/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' }, // no Authorization: gateway adds the key
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const err = new Error(`Deepgram connector speak failed: HTTP ${res.status} ${detail.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return {
    mock: false,
    provider: 'deepgram',
    audio: Buffer.from(await res.arrayBuffer()),
    contentType: res.headers.get('content-type') || 'audio/mpeg',
    text,
    message: 'Spoken by Deepgram Aura through the Sprites connector.',
  };
}

module.exports = { connectorStatus, syncBriefToBox, speakWithDeepgram };
