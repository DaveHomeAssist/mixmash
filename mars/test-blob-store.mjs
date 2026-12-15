// Vercel Blob session storage under a cache that serves stale bodies, the behavior
// that lost moves on the live game. The fake service below keeps one origin copy per
// path and a CDN layer in front of reads: once a path is read, later reads return
// that cached body (or cached 404) for 60 seconds even after the path is overwritten.
// Lists and writes go to the origin, as they do on Vercel.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlobStore, legacyPath, revisionPath } from './blob-store.mjs';
import { applyCommand, createState } from './engine.mjs';

const TOKEN = 'vercel_blob_rw_TESTSTORE_secret';
const STORE_HOST = 'https://TESTSTORE.private.blob.vercel-storage.com/';

function createFakeBlobService({ cacheMs = 60_000 } = {}) {
  const origin = new Map();
  const cdn = new Map();
  const counts = { list: 0, get: 0, put: 0, del: 0, conflicts: 0 };

  async function fetchImpl(input, init = {}) {
    const url = new URL(String(input));
    const method = init.method || 'GET';
    if (url.hostname === 'teststore.private.blob.vercel-storage.com' && method === 'GET') {
      counts.get += 1;
      const path = url.pathname.slice(1);
      const cached = cdn.get(path);
      const entry = cached && Date.now() - cached.at < cacheMs ? cached : { body: origin.get(path) ?? null, at: Date.now() };
      cdn.set(path, entry);
      if (entry.body === null) return new Response('not found', { status: 404 });
      return new Response(entry.body, { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url.origin === 'https://vercel.com' && url.pathname === '/api/blob/' && method === 'PUT') {
      counts.put += 1;
      const path = url.searchParams.get('pathname');
      if (init.headers['x-allow-overwrite'] === '0' && origin.has(path)) {
        counts.conflicts += 1;
        return Response.json({ error: { code: 'bad_request', message: 'This blob already exists' } }, { status: 400 });
      }
      origin.set(path, init.body);
      return Response.json({ pathname: path, url: STORE_HOST + path });
    }
    if (url.origin === 'https://vercel.com' && url.pathname === '/api/blob' && method === 'GET') {
      counts.list += 1;
      const prefix = url.searchParams.get('prefix') || '';
      const blobs = [...origin.keys()].filter((path) => path.startsWith(prefix)).sort()
        .map((pathname) => ({ pathname, url: STORE_HOST + pathname }));
      return Response.json({ blobs, hasMore: false });
    }
    if (url.origin === 'https://vercel.com' && url.pathname === '/api/blob/delete' && method === 'POST') {
      counts.del += 1;
      for (const blobUrl of JSON.parse(init.body).urls) origin.delete(blobUrl.slice(STORE_HOST.length));
      return Response.json({});
    }
    throw new Error(`Unexpected fake blob request: ${method} ${url.href}`);
  }

  return { fetchImpl, origin, counts };
}

const tickRecord = (existing, id) => {
  const now = Date.now();
  const record = existing ? { ...existing } : { state: createState(now), createdAt: now, updatedAt: now };
  record.state = applyCommand(record.state, { id, type: 'tick' }, now).state;
  return { record };
};

const SESSION = '33333333-3333-4333-8333-333333333333';

test('the fake cache reproduces the lost move: overwriting one blob drops updates', async () => {
  const service = createFakeBlobService();
  const path = legacyPath(SESSION);
  const read = async () => {
    const response = await service.fetchImpl(STORE_HOST + path);
    return response.status === 404 ? null : response.json();
  };
  const write = (body) => service.fetchImpl(`https://vercel.com/api/blob/?pathname=${path}`, {
    method: 'PUT', headers: { 'x-allow-overwrite': '1' }, body: JSON.stringify(body),
  });
  for (let index = 0; index < 3; index += 1) {
    const current = await read();
    await write({ seq: (current?.seq || 0) + 1 });
  }
  assert.equal(JSON.parse(service.origin.get(path)).seq, 1, 'the old read-modify-write design keeps losing moves behind the cache');
});

test('sequential commands all survive a cache that serves stale bodies', async () => {
  const service = createFakeBlobService();
  const store = createBlobStore({ token: TOKEN, fetchImpl: service.fetchImpl });
  for (let index = 0; index < 5; index += 1) {
    await store.update(SESSION, (existing) => tickRecord(existing, `seq-${index}`));
    const reread = await store.get(SESSION);
    assert.ok(reread.state.commandIds.includes(`seq-${index}`), `command ${index} is readable straight after its write`);
  }
  const record = await store.get(SESSION);
  for (let index = 0; index < 5; index += 1) assert.ok(record.state.commandIds.includes(`seq-${index}`));
  assert.ok(service.origin.has(revisionPath(SESSION, 5)));
  assert.equal(service.origin.has(legacyPath(SESSION)), false, 'new sessions never write the legacy path');
});

test('concurrent commands cannot overwrite each other', async () => {
  const service = createFakeBlobService();
  const store = createBlobStore({ token: TOKEN, fetchImpl: service.fetchImpl, sleep: () => Promise.resolve() });
  await store.update(SESSION, (existing) => tickRecord(existing, 'first'));
  await Promise.all(['a', 'b', 'c', 'd'].map((id) => store.update(SESSION, (existing) => tickRecord(existing, id))));
  const record = await store.get(SESSION);
  for (const id of ['first', 'a', 'b', 'c', 'd']) assert.ok(record.state.commandIds.includes(id), `${id} survived the race`);
  assert.ok(service.counts.conflicts > 0, 'the race was real: some writes lost the revision and retried');
});

test('a busy session gives up with SESSION_BUSY instead of writing over newer progress', async () => {
  const service = createFakeBlobService();
  let clock = 0;
  const store = createBlobStore({
    token: TOKEN,
    fetchImpl: service.fetchImpl,
    now: () => clock,
    sleep: async () => { clock += 1000; },
    updateDeadlineMs: 3000,
  });
  await store.update(SESSION, (existing) => tickRecord(existing, 'base'));
  // Every attempt sees the same revision, while another writer always lands first.
  let racer = 1;
  await assert.rejects(store.update(SESSION, async (existing) => {
    racer += 1;
    service.origin.set(revisionPath(SESSION, racer), JSON.stringify({ state: existing.state }));
    return tickRecord(existing, 'loser');
  }), (error) => error.code === 'SESSION_BUSY' && error.status === 503);
});

test('a session saved before revisions is carried forward and kept', async () => {
  const service = createFakeBlobService();
  const now = Date.now();
  const legacyState = applyCommand(createState(now), { id: 'legacy-move', type: 'tick' }, now).state;
  service.origin.set(legacyPath(SESSION), JSON.stringify({ state: legacyState, createdAt: now - 1000, updatedAt: now }));
  const store = createBlobStore({ token: TOKEN, fetchImpl: service.fetchImpl });
  const before = await store.get(SESSION);
  assert.ok(before.state.commandIds.includes('legacy-move'));
  await store.update(SESSION, (existing) => tickRecord(existing, 'after-upgrade'));
  const after = await store.get(SESSION);
  assert.ok(after.state.commandIds.includes('legacy-move'));
  assert.ok(after.state.commandIds.includes('after-upgrade'));
  assert.equal(after.createdAt, now - 1000, 'creation time carries over');
  assert.ok(service.origin.has(legacyPath(SESSION)), 'the pre-upgrade save is never deleted');
});

test('old revisions are pruned with a long tail kept', async () => {
  const service = createFakeBlobService();
  const store = createBlobStore({ token: TOKEN, fetchImpl: service.fetchImpl });
  for (let index = 0; index < 40; index += 1) {
    await store.update(SESSION, (existing) => tickRecord(existing, `p-${index}`));
  }
  const revisions = [...service.origin.keys()].filter((path) => path.startsWith(`sessions/${SESSION}/`)).sort();
  assert.equal(revisions.length, 20);
  assert.equal(revisions[0], revisionPath(SESSION, 21));
  assert.equal(revisions.at(-1), revisionPath(SESSION, 40));
});

test('a mutation that refuses the command writes nothing', async () => {
  const service = createFakeBlobService();
  const store = createBlobStore({ token: TOKEN, fetchImpl: service.fetchImpl });
  await store.update(SESSION, (existing) => tickRecord(existing, 'ok'));
  await assert.rejects(store.update(SESSION, () => { throw Object.assign(new Error('nope'), { status: 400 }); }));
  const result = await store.update(SESSION, (existing) => ({ existing }));
  assert.ok(result.existing.state.commandIds.includes('ok'));
  assert.equal(service.counts.put, 1);
});

test('the HTTP handler in blob mode keeps every confirmed command', async () => {
  const service = createFakeBlobService();
  const realFetch = globalThis.fetch;
  const saved = { storage: process.env.MARSSCAPE_STORAGE, token: process.env.BLOB_READ_WRITE_TOKEN, secret: process.env.MARSSCAPE_SECRET };
  process.env.MARSSCAPE_STORAGE = 'blob';
  process.env.BLOB_READ_WRITE_TOKEN = TOKEN;
  process.env.MARSSCAPE_SECRET = 'blob-test-secret';
  globalThis.fetch = service.fetchImpl;
  try {
    const { handleNodeRequest } = await import(`./server.mjs?blob-test=${Date.now()}`);
    const call = (method, path, body) => invoke(handleNodeRequest, method, path, body);
    const sessionId = '44444444-4444-4444-8444-444444444444';
    const created = await call('POST', '/api/sessions', { sessionId });
    assert.equal(created.status, 200);
    for (const id of ['h1', 'h2', 'h3']) {
      const result = await call('POST', `/api/sessions/${sessionId}/commands`, { id, type: 'tick' });
      assert.equal(result.status, 200);
      assert.ok(result.body.state.commandIds.includes(id));
    }
    const resumed = await call('POST', '/api/sessions', { sessionId });
    for (const id of ['h1', 'h2', 'h3']) assert.ok(resumed.body.state.commandIds.includes(id), `${id} survives a reload`);
    const replay = await call('POST', `/api/sessions/${sessionId}/commands`, { id: 'h2', type: 'tick' });
    assert.equal(replay.body.state.seq, resumed.body.state.seq, 'an offline replay of a confirmed command is still a no-op');
    const health = await call('GET', '/api/health');
    assert.equal(health.body.storage, 'vercel-blob');
    assert.equal(health.body.storageLayout, 'revisions-v1');
  } finally {
    globalThis.fetch = realFetch;
    for (const [key, value] of [['MARSSCAPE_STORAGE', saved.storage], ['BLOB_READ_WRITE_TOKEN', saved.token], ['MARSSCAPE_SECRET', saved.secret]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

async function invoke(handler, method, path, body) {
  const { Readable } = await import('node:stream');
  const payload = body === undefined ? '' : JSON.stringify(body);
  const request = Readable.from(payload ? [Buffer.from(payload)] : []);
  Object.assign(request, {
    method,
    url: path,
    headers: { host: 'localhost', 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(payload)) },
    socket: { remoteAddress: '127.0.0.1' },
  });
  let status = 200;
  const headers = {};
  const chunks = [];
  await new Promise((resolve) => {
    const response = {
      setHeader: (name, value) => { headers[name.toLowerCase()] = value; },
      getHeader: (name) => headers[name.toLowerCase()],
      writeHead: (code, extra = {}) => { status = code; Object.assign(headers, extra); return response; },
      write: (chunk) => { chunks.push(Buffer.from(chunk)); return true; },
      end: (chunk) => { if (chunk) chunks.push(Buffer.from(chunk)); resolve(); },
      get statusCode() { return status; },
      set statusCode(code) { status = code; },
      headersSent: false,
    };
    handler(request, response, { serveStaticFiles: false });
  });
  const text = Buffer.concat(chunks).toString('utf8');
  return { status, body: text ? JSON.parse(text) : null };
}
