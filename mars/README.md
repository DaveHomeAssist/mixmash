# MarsScape

MarsScape is a browser colony skiller with a shared JavaScript engine, a Node authority API, signed local fallback saves, and a canvas-backed isometric client.

## Gameplay Parity with MarsScape

The port from the standalone `marsscape` repository is **complete**: 144/144 data
features and 23/23 behavioural systems, with zero retirements. `mixmash/mars` is now
canonical for gameplay as well as production.

`mars/parity/` holds the frozen baseline, the id mapping, and the generated ledger that
proves it. `npm test` re-checks the mapping in both directions and fails on a stale
ledger; `npm run sim` re-runs the balance verdicts. See `mars/docs/MANUAL.md` to play and
`mars/docs/BALANCE_BASELINE.md` for the numbers.

The simulator compares gathering rates with the committed machine baseline and fails
on a loss greater than 10%, a removed rate band, or missing baseline evidence. For an
intentional rebalance, review the new rates and run `npm run sim -- --accept`.

## Local Run

```bash
npm run start:mars
```

Open <http://localhost:8787/mars/>. Use `MARSSCAPE_PORT=8788 npm run start:mars` if 8787 is busy. The Jezero crater is the default view: plant the greenhouse, assign the crew, and grow the outpost into a settlement (`docs/JEZERO_LOOP.md`). `?view=2d` keeps the legacy gather board. The scene is recorded in `docs/JEZERO_3D.md`.

## Verification

```bash
npm test
```

CI also runs a report-only `mars-3d-report` job when `mars/` changes. It records Jezero frame time and draw calls against `view3d/budget-report.json`, label crowding on the classic `?view=2d` board, and 3D tap targets closer than 24 px. The numbers land in the job summary and the screenshots in the run's artifact. It never blocks a merge. Run it locally with `node mars/tools/jezero-ci-report.mjs <outDir>`.

## Art

DEC-80 (2026-12-06) supersedes the DEC-79 sign-off gate. Art is AI-generated or procedural, and Dave approves it from in-game screenshots. The next target is 3D models (three.js, GLB). There is no 2D production pipeline and no golden-scene approval page.

The Jezero starting area is the first 3D view (`docs/JEZERO_3D.md`). `?view=2d` still draws a commissioned PNG when the runtime index has one, then a code-owned sprite, then procedural art. A missing sprite does not block play. The measured board geometry still lives in `render-contract.mjs`. `docs/DECISIONS.md` is the decision record. `docs/ART_DIRECTION.md`, `docs/ART_ROADMAP.md`, and `docs/ART_AUDIT.md` are historical notes from the retired gate.

## API

- `GET /api/health` returns authority health.
- `POST /api/sessions` creates or resumes a canonical session.
- `GET /api/sessions/:sessionId` reads canonical state.
- `POST /api/sessions/:sessionId/commands` applies one command and returns the new state.

The browser sends commands such as `gather`, `build`, `smelt`, `craft`, `research`, and `startStorm`; it does not send trusted resource totals when the API is online.

## Production Deployment

The public game page is static on GitHub Pages at `https://mixmash.games/mars/`. The authority API is deployed separately on Vercel at `https://mixmash-marsscape-authority.vercel.app/api/` because GitHub Pages cannot run a Node server.

Required Vercel environment:

- `BLOB_READ_WRITE_TOKEN`: private Vercel Blob store token, supplied by the linked store.
- `MARSSCAPE_SECRET`: stable HMAC secret for server session signatures.
- `MARSSCAPE_ALLOW_ORIGIN`: `https://mixmash.games` in production.

The local server defaults to SQLite through `node:sqlite`. Vercel uses private Blob storage automatically when `VERCEL` is present. Blob writes use direct authenticated HTTP calls. Each write creates a new, never-overwritten revision (`sessions/<id>/rNNNNNNNNNNNN.json`), because Blob reads go through a CDN that can serve an overwritten file's old body for about a minute. The newest revision comes from the list API, and claiming the next revision with `allowOverwrite=false` acts as a compare-and-set, so concurrent commands retry on the fresh save instead of overwriting it. Sessions saved before revisions (`sessions/<id>.json`) are read once as revision 0 and kept.

`GET /api/health` in this repository returns `ok`, `service`, `storage`, `storageLayout`, and `time`. `storage` is `sqlite` locally and `vercel-blob` when Blob storage is selected. `storageLayout` is `revisions-v1` for that Blob store and `single-record` otherwise. The public authority at `https://mixmash-marsscape-authority.vercel.app/api/health`, checked 2026-12-06, still returns only `ok`, `service`, `storage` (`vercel-blob`), and `time`. That deployment predates `storageLayout`. The field appears there after the next authority deploy; it is not on the live check today.

## Operating Limits

- Request bodies are JSON-only, capped at 256 KB, and time out after 5 seconds.
- API rate limiting is in-memory per function instance; it protects accidental bursts but is not a global abuse-control system.
- Private Blob storage is durable but not a relational database. The session lock keeps normal gameplay commands consistent; very high write volume should move to Redis or Postgres.
- Static GitHub Pages can still load the offline fallback if the Vercel API is unavailable. Offline commands are signed locally and replayed when authority returns.
