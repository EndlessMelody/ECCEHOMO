# eh-cache · worked example: a content deploy over a live audience

Jargon on first use:
- **Hashed asset**: a build file whose name contains a fingerprint of its bytes (`index-s_yWBwvR.js`); new bytes → new name → new URL.
- **Revalidate**: the cache asks the server "is my copy still current?" with `If-None-Match: <ETag>`; `304 Not Modified` means yes, reuse it.
- **Shared cache**: a cache that serves many users (CDN, proxy). **Private cache**: one user's browser.
- **Mixed version**: a tab whose HTML, JS chunks and data come from different releases.
- **graphHash**: SHA-256 of the exact graph text the build carries (`src/app/createSession.ts:49`), stored in every save (`src/contracts/save.ts:46`).

Setting (hypothetical release, uses only the mock): release N is built from seed 42017 (graphHash `2f6126…d7981`). Release N+1 changes the content: for the example we pretend it is built from seed 7, so every line text differs while node ids (`m0.0`, `q0`, …) stay the same (`scripts/mock.mjs:14-31` builds ids from loop indices, text from the seed). Player P has an autosave at `m3.12` written by N, and a tab still open on N.

## Scenario A · stale HTML and the restore gate

### Rejected version
Host config: everything under `/` gets `Cache-Control: public, max-age=86400` (one rule for the whole site), SPA fallback on every 404, and the deploy script replaces `dist/` wholesale (old `assets/` deleted).

What happens:
1. P reopens the game within 24 h. The browser and CDN serve the cached N `index.html` without asking the origin (fresh, R13-S01 §4.2).
2. That HTML requests `/assets/index-<N>.js`. If P's browser still holds it, P runs N: consistent but old. If not, the origin no longer has it → SPA fallback returns `index.html` as `200 text/html` (OBSERVATION: `vite preview` does exactly this, see trace-procedure) → the module script fails on MIME type → **blank page**. Worse, with `public, max-age=86400` the CDN may now store HTML under the JS URL.
3. A second tab that did get N+1 writes an autosave with graphHash of seed 7. Back in the N tab, the save list shows that slot as invalid. P blames "corrupted saves".

### Improved version (DR-cache-01, -02, -04)
| URL | Header |
|---|---|
| `/`, `/index.html` | `no-cache` + `ETag` |
| `/assets/*` (hashed) | `public, max-age=31536000, immutable` |
| `/assets/*` not found | `404`, `no-store`, no SPA fallback |
| `/api/*` | `private, no-store` |
Deploy uploads new `assets/` first, then switches `index.html`; old `assets/` kept for the proposed window.

What P sees:
1. Reopen → browser revalidates HTML → `200` with N+1 HTML (changed ETag). New entry chunk downloads; fonts and unchanged chunks keep their old names and come from cache.
2. N+1 computes graphHash(seed 7). `readSlots` decodes the N autosave: schema OK, checksum OK, then `body.graphHash !== graphHash` → `graph-mismatch` (`src/storage/codec.ts:66`). The slot is `invalid`, its raw row kept (`src/storage/selectors.ts:46`).
3. Title: Continue does not offer that slot (`pickContinue` uses valid slots only, `selectors.ts:59-64`). Save/Load dialog: the slot shows "Bản lưu thuộc nội dung khác của trò chơi." (`src/app/persistence.ts:62`, rendered via `src/ui/SaveLoadDialog.tsx:36`) and a "Tải bản lỗi" download button (`SaveLoadDialog.tsx:185-189`). Nothing is overwritten or deleted.
4. The still-open N tab later opens Settings → graphics `high` → lazy-loads `CathedralCanvas-<N>.js`, which is still on the host (kept window). If it had been purged, the Boundary (`CathedralEnvironment.tsx:8-13`) falls back to the SVG backdrop: degraded, never a crash.

### Observable difference and test
| Check | Rejected | Improved |
|---|---|---|
| `curl -sI /` after deploy | `Age` > 0, old ETag, no origin hit | origin revalidation; new ETag |
| `curl -sI /assets/index-<N>.js` after purge | `200 text/html` | `404` (within window: `200 text/javascript`) |
| Restore of N save under N+1 | invalid slot (correct) but user also hit blank page | invalid slot with message + download; Continue hidden |
| `audit-dist.mjs dist --policy host.json` | P1 FAIL (HTML long-lived), P2 FAIL (no immutable) | all PASS |

Restore safety does not depend on headers at all: the graphHash gate rejects a mixed save in both versions. Headers decide whether the player reaches the gate or a blank page. Proposed regression test (owner eh-verification, not run here): seed IndexedDB with an N save, load a build whose mock seed differs, assert the slot text and that Continue is absent.

## Scenario B · second failure: durable read history drifts silently
Read history (`eccehomo.read` in localStorage, `src/contracts/preferences.ts:17-22`) stores node ids only. After N+1, `m3.12` has new text but the same id, so it counts as read and **Skip passes over text P never saw**. No hash catches this, because read history is not a save. §10 (line 413, table line 460) says read keys must include `contentVersion/locale/nodeId/textHash`. Label: FACT (gap between design and code). Improvement (PROPOSAL, owner eh-runtime/eh-persistence): key entries by `contentVersion` or graphHash prefix, and drop entries whose key does not match the running graph. Test: write history under seed 42017, start seed 7 build, assert Skip stops at `m0.0`.

## When the technique should be avoided
Do not add caching to `/api/v1/completions` or `/api/v1/health` "for speed", and do not put exported save files (`*.raw.json`, `eccehomo-save`) behind any URL at all: they are created client-side as downloads and must stay out of every shared layer. Likewise, do not build a Cache API precache "to make restore faster": it adds a sixth version source with no expiry (R13-S06) and is blocked by D-06.

## Contradictory evidence: how it was handled
- MDN (R13-S05) says prefer `no-cache, private` over `no-store` for personalized data; Fastly (R13-S10) ignores `no-store` at the edge but honors `private`. Same rank (guides/vendor). Selected `private, no-store`: satisfies both, and the bfcache cost MDN warns about applies to pages, not to small JSON API calls. Reversible.
- Vite (R13-S07) suggests reload on `vite:preloadError`; §13.4 forbids reload while a slot is dirty. Design (§) outranks a library guide for ECCEHOMO behaviour, so automatic reload is left as an option for Core, not adopted.
