// MarsScape session storage on Vercel Blob.
//
// Why revisions instead of one overwritten file: Vercel Blob serves reads through a
// CDN, and an overwritten blob can keep serving its old body for about a minute. The
// first version of this store read-modified-wrote `sessions/<id>.json`, so a command
// that landed inside that window started from an old save and its write replaced
// newer progress (a confirmed lost move on the live game, 2026-12-04).
//
// Every write now creates a new, never-overwritten revision blob:
//   sessions/<id>/r000000000042.json
// A revision path is written once, so the CDN can never serve a stale body for it.
// The newest revision is found through the list API, and a write claims the next
// revision number with allowOverwrite=false, which works as a compare-and-set: two
// commands racing on the same revision cannot both win, and the loser retries on the
// fresh save. That also replaces the old lock blob, whose own reads went through the
// same cache.
//
// Sessions written before this change live at `sessions/<id>.json`. They are read as
// revision 0 and are never deleted, so the first command after the upgrade carries
// them forward into r1.

import { randomUUID } from 'node:crypto';
import { sanitizeState } from './engine.mjs';

const REVISION_PATTERN = /\/r(\d{12})\.json$/;
const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_UPDATE_DEADLINE_MS = 7000;
// Old revisions are superseded copies of the same save. Keep a long tail so a slow
// list can never reuse a revision number that was pruned, and so recent history
// stays recoverable.
const KEEP_REVISIONS = 20;
const PRUNE_EVERY = 20;

export function parseBlobStoreId(token) {
  const storeId = String(token || '').split('_')[3] || '';
  if (!storeId) {
    const error = new Error('BLOB_READ_WRITE_TOKEN is malformed');
    error.status = 503;
    error.code = 'STORAGE_UNAVAILABLE';
    throw error;
  }
  return storeId;
}

export function revisionPath(sessionId, revision) {
  return `sessions/${sessionId}/r${String(revision).padStart(12, '0')}.json`;
}

export function legacyPath(sessionId) {
  return `sessions/${sessionId}.json`;
}

export function createBlobStore({
  token = process.env.BLOB_READ_WRITE_TOKEN,
  fetchImpl = (...args) => globalThis.fetch(...args),
  timeoutMs = DEFAULT_TIMEOUT_MS,
  updateDeadlineMs = DEFAULT_UPDATE_DEADLINE_MS,
  now = () => Date.now(),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  const storeId = parseBlobStoreId(token);
  const client = createBlobClient({ token, storeId, fetchImpl, timeoutMs });

  async function latest(sessionId) {
    const revisions = await client.listRevisions(sessionId);
    if (revisions.length) {
      const newest = revisions[revisions.length - 1];
      const body = await client.getJson(newest.pathname);
      if (!body?.state) {
        // A listed revision is written in full before it is listed, so an empty body
        // means the storage layer failed, not that the session is new.
        throw storageError('Session revision could not be read');
      }
      return { revision: newest.revision, revisions, record: toRecord(body) };
    }
    const legacy = await client.getJson(legacyPath(sessionId));
    return { revision: 0, revisions, record: legacy?.state ? toRecord(legacy) : null };
  }

  async function update(sessionId, mutate) {
    const deadline = now() + updateDeadlineMs;
    for (let attempt = 0; ; attempt += 1) {
      const current = await latest(sessionId);
      const output = await mutate(current.record);
      const record = output?.record;
      if (!record?.state) return output;
      const nextRevision = current.revision + 1;
      const path = revisionPath(sessionId, nextRevision);
      try {
        await client.putJson(path, toPayload(record), { allowOverwrite: false });
      } catch (error) {
        if (!(await client.exists(sessionId, nextRevision))) throw error;
        // Another command claimed this revision first. Retry on the newer save.
        if (now() >= deadline) {
          const busy = new Error('Session is busy. Retry the command.');
          busy.status = 503;
          busy.code = 'SESSION_BUSY';
          throw busy;
        }
        await sleep(40 + Math.floor(Math.random() * 80) + attempt * 20);
        continue;
      }
      if (nextRevision % PRUNE_EVERY === 0) {
        await prune(current.revisions, nextRevision).catch(() => {});
      }
      return output;
    }
  }

  async function prune(revisions, newestRevision) {
    const stale = revisions.filter((entry) => entry.revision <= newestRevision - KEEP_REVISIONS);
    if (stale.length) await client.del(stale.map((entry) => entry.pathname));
  }

  return {
    kind: 'vercel-blob',
    layout: 'revisions-v1',
    async get(sessionId) {
      return (await latest(sessionId)).record;
    },
    async set(sessionId, record) {
      await update(sessionId, () => ({ record }));
    },
    update,
  };
}

function toRecord(body) {
  return {
    state: sanitizeState(body.state),
    createdAt: Number(body.createdAt || Date.now()),
    updatedAt: Number(body.updatedAt || Date.now()),
    legacyOriginal: body.legacyOriginal ?? null,
  };
}

function toPayload(record) {
  return {
    state: sanitizeState(record.state),
    createdAt: Number(record.createdAt || Date.now()),
    updatedAt: Number(record.updatedAt || Date.now()),
    legacyOriginal: record.legacyOriginal ?? null,
  };
}

function createBlobClient({ token, storeId, fetchImpl, timeoutMs }) {
  async function withTimeout(operation) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await operation(controller.signal);
    } catch (error) {
      if (error?.status) throw error;
      throw storageError(`Blob request failed: ${error?.message || error}`);
    } finally {
      clearTimeout(timer);
    }
  }

  function apiFetch(path, init) {
    return withTimeout((signal) => fetchImpl(`https://vercel.com/api/blob${path}`, {
      ...init,
      headers: {
        'x-api-blob-request-id': `${storeId}:${Date.now()}:${randomUUID()}`,
        'x-vercel-blob-store-id': storeId,
        'x-api-blob-request-attempt': '0',
        'x-api-version': '12',
        Authorization: `Bearer ${token}`,
        ...init.headers,
      },
      signal,
    }));
  }

  async function listRevisions(sessionId) {
    const prefix = `sessions/${sessionId}/`;
    const revisions = [];
    let cursor = '';
    for (let page = 0; page < 20; page += 1) {
      const params = new URLSearchParams({ prefix, limit: '1000' });
      if (cursor) params.set('cursor', cursor);
      const response = await apiFetch(`?${params}`, { method: 'GET' });
      if (!response.ok) throw storageError(`Blob list failed (${response.status})`);
      const data = await response.json();
      for (const blob of data.blobs || []) {
        const match = String(blob.pathname || '').match(REVISION_PATTERN);
        if (match) revisions.push({ revision: Number(match[1]), pathname: blob.pathname });
      }
      if (!data.hasMore || !data.cursor) break;
      cursor = data.cursor;
    }
    return revisions.sort((a, b) => a.revision - b.revision);
  }

  return {
    listRevisions,
    async exists(sessionId, revision) {
      const revisions = await listRevisions(sessionId);
      return revisions.some((entry) => entry.revision === revision);
    },
    async getJson(path) {
      const response = await withTimeout((signal) => fetchImpl(blobUrl(storeId, path), {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
        signal,
      }));
      if (response.status === 404) return null;
      if (!response.ok) throw storageError(`Blob get failed (${response.status})`);
      return response.json();
    },
    async putJson(path, payload, { allowOverwrite }) {
      const response = await apiFetch(`/?${new URLSearchParams({ pathname: path })}`, {
        method: 'PUT',
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'x-vercel-blob-access': 'private',
          'x-add-random-suffix': '0',
          'x-allow-overwrite': allowOverwrite ? '1' : '0',
          'x-content-type': 'application/json; charset=utf-8',
          'x-cache-control-max-age': '60',
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const error = storageError(`Blob put failed (${response.status})`);
        error.blobStatus = response.status;
        throw error;
      }
    },
    async del(paths) {
      const response = await apiFetch('/delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ urls: paths.map((path) => blobUrl(storeId, path)) }),
      });
      if (!response.ok && response.status !== 404) throw storageError(`Blob delete failed (${response.status})`);
    },
  };
}

function blobUrl(storeId, path) {
  return `https://${storeId}.private.blob.vercel-storage.com/${path}`;
}

function storageError(message) {
  const error = new Error(message);
  error.status = 503;
  error.code = 'STORAGE_UNAVAILABLE';
  return error;
}
