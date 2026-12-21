---
type: research
tags: [eccehomo, skills, research, eh-cache]
---

# R13 · eh-cache · HTTP cache and content versioning

**ID** R13 · **Skill** `eh-cache` · **Owner of shared artifact #7** (caching matrix + invalidation and stale-version recovery checks) · second-round peer R14 (performance) · researched 2026-12-18.

## Scope
Browser HTTP cache, CDN/shared caches, Cache API, in-memory state and durable storage as separate layers; header policy for HTML, hashed assets and `/api`; how build, graph and save version identifiers (`chunk hash`, `graphHash`, `contentVersion`, `buildId`) interact after a deploy; invalidation, asset retention and rollback; cold/warm trace procedure; the service-worker gate (D-06).

## Non-goals
SaveV1 shape, IndexedDB stores and migrations, mapping tables (eh-persistence). Route contracts (eh-backend). Load timings, bundle splitting (eh-performance). Writing a worker or PWA (blocked until Core ACCEPTs a proposal). Host selection and header deployment (Core).

## Overlaps
- eh-persistence: graph-mismatch handling and recovery; eh-cache owns *why* versions diverge, eh-persistence owns *what the store does*.
- eh-backend: `/api` `Cache-Control`; eh-cache supplies the rule, eh-backend implements it in Fastify.
- eh-performance (R14): cold/warm start; eh-cache records cache status, R14 records timings.
- eh-runtime: read-history keying (Skip correctness) found here as a content-versioning gap.
- eh-verification: owns running Playwright traces and the proposed mixed-version e2e.
- Installed plugins: `engineering:deploy-checklist` (generic release checklist, no ECCEHOMO version model), `engineering:system-design`. Neither covers save/graph coupling.

## Checked files and symbols (2026-12-18)
- `vite.config.ts:5-12` (no `build.manifest`, `/api` proxy at `:9`, `sourcemap: false` at `:11`).
- `index.html:1-12`; `dist/index.html` references `/assets/index-s_yWBwvR.js`, `/assets/index-D3B1ArqO.css`. `dist/assets/` has 15 hashed files (entry 1.19 MB, `CathedralCanvas` 1.17 MB, 8 Figtree woff2). No `public/`.
- `src/main.tsx:11` graph via `?raw`; `:31` `buildId` from `VITE_BUILD_ID`, fallback `dev`.
- `src/app/createSession.ts:49` `graphHash = sha256Hex(text)`; `:152` `contentVersion: mock-${seed}`.
- `src/storage/codec.ts:56-70` `decodeRecord` (`:66` mismatch); `:83-101` `decodePortable` (`:99`).
- `src/storage/selectors.ts:28-52` `readSlots`; `:59-64` `pickContinue`.
- `src/app/persistence.ts:62` message; `:352` `exportRaw`. `src/ui/SaveLoadDialog.tsx:36`, `:185-189`.
- `src/stage/cathedral/CathedralEnvironment.tsx:6` lazy chunk, `:8-13` boundary.
- `src/contracts/save.ts:42-50` `SaveBody`; `src/contracts/preferences.ts:7`, `:17-22` read history (node ids only).
- Tests: `src/storage/codec.test.ts:41`, `src/storage/store.test.ts:87-95` (graph-mismatch → invalid, not deleted).
- `scripts/mock.mjs:62-65`; `docs/system-design.md` §10 (lines 413, 460, 468), §13 (596-603), §16 Vận hành and D-06.
- Mock graph SHA-256 recomputed = baseline `2f612627…d7981`.

## Sources
| ID | Source | Use |
|---|---|---|
| R13-S01 | RFC 9111 HTTP Caching (2022) | directive semantics, private vs shared (primary) |
| R13-S02 | RFC 8246 immutable (2017) | immutable only while fresh, force-reload, poisoning |
| R13-S03 | RFC 9110 §8.8.3 ETag | strong vs weak validators |
| R13-S04 | RFC 9213 Targeted Cache Control | counterposition: CDN header overrides `Cache-Control` |
| R13-S05 | MDN HTTP caching guide (2026-08-14) | patterns; `no-store` overuse caveat |
| R13-S06 | MDN Cache API | no header semantics, no expiry |
| R13-S07 | Vite v8.4.2 Building for Production | `vite:preloadError`, HTML `no-cache` |
| R13-S08 | Vite v8.4.2 Build Options | `build.manifest` |
| R13-S09 | web.dev HTTP cache article | corroboration |
| R13-S10 | Fastly Cache-Control doc | counterposition: CDN ignores `no-store` |
10 checked, 0 failed. Limitation: Vite docs are 8.4.2, lockfile 8.4.4; RFC 9110 locators other than §8.8.3 unverified.

## Findings (labelled)
1. FACT · The graph is bundled inside the hashed entry chunk, so HTML↔graph↔engine cannot be mixed by any cache. The real mixed-version risks are (a) stale HTML naming deleted chunks and (b) saves from an older graph.
2. FACT · Restore cannot be silently corrupted by a mixed graph: `graphHash` is compared on slot load and import, mismatched rows stay `invalid`, raw-downloadable, and Continue skips them. User text: "Bản lưu thuộc nội dung khác của trò chơi."
3. OBSERVATION · `vite preview` (8.4.4, 127.0.0.1:4199, curl): HTML `no-cache` + weak ETag, `304` on `If-None-Match`; hashed JS also `no-cache` (not immutable); missing `/assets/index-OLDHASH.js` → `200 text/html` (SPA fallback); `/api` with no server → `502`, no `Cache-Control`. Preview is therefore unfit to test the immutable policy.
4. FACT · No service worker, manifest or `caches` use in `src/` or `dist/` (`audit-dist.mjs` C4 PASS).
5. FACT (gap vs DESIGN) · Read history is keyed by node id only, not `contentVersion/textHash` (§10 line 413/460): after a content change, Skip may pass unread new text. Route to eh-runtime + eh-persistence.
6. FACT · `contentVersion` and `buildId` are recorded but never checked; `buildId` is `dev` unless `VITE_BUILD_ID` is set, so bug reports (§11) from a real deploy would be unidentifiable without it.

## Second plausible design (rejected)
Serve the graph as a separate `/content/graph.json` with `no-cache` + ETag to allow content-only deploys. Rejected for the demo: a second unversioned URL can disagree with the entry chunk under a misconfigured CDN; benefit not needed while content is mock. If adopted, the URL must be content-hashed and referenced from the hashed entry (DR-cache-02).

## One unsupported assumption
That the eventual host can keep previous `assets/` for a retention window and return true `404` (not SPA HTML) for missing assets. No host is chosen; the window "two releases or 7 days" is a proposed budget to calibrate from session-length data.

## One hard edge case
SPA fallback + long-lived asset header: a missing chunk URL answered with `200 text/html` (observed in preview) and stored by a CDN under `immutable` poisons that URL for the whole lifetime; force-reload may bypass `immutable` in the browser (R13-S02) but not the CDN copy. Needs a real 404 rule and a CDN purge procedure. Peer R14 should review this, and the worked example scenario A.

## What would change the recommendation
Core accepts a PWA (D-06) → Cache API precache with versioned cache names, prompt-for-update (§13.2–13.5). The graph moves out of the bundle → hashed graph URL + `build.manifest`. A Core-approved graph mapping table → mismatch routes to migration instead of `invalid`. A host whose CDN honours `CDN-Cache-Control` → add an explicit `CDN-Cache-Control: private` or `no-store` for `/api`.

## Unresolved decisions for Core
1. Host and header policy (DR-cache-01): adopt §16 split plus real 404 for `/assets/*`?
2. Asset retention window (DR-cache-04).
3. Auto-reload on `vite:preloadError` (only with no dirty slot, §13.4) or none?
4. Set `VITE_BUILD_ID` per release and check `contentVersion` in bug reports?
5. Key read history by graphHash/contentVersion (needs eh-runtime/eh-persistence proposal).

## Confidence
- Header semantics (RFCs, MDN): high.
- ECCEHOMO version coupling and restore gate (code read + existing unit tests, not run by me): high.
- Preview header behaviour: high for preview on 2026-12-18; says nothing about production.
- Browser cold/warm behaviour, CDN behaviour, WebKit: low (not measured).
- Retention window value: low (proposed budget).

## Measurements not taken
Browser cold/warm/deploy-warm/force-reload traces (Playwright forbidden by brief), any CDN, compressed transfer sizes, iPhone/WebKit, real deploy. Only a curl probe of `vite preview` and a static audit of `dist/` were run.

## Negative triggers (must NOT route to eh-cache)
- "Thêm trường mới vào SaveV1 và viết migration" → eh-persistence
- "Reduce the Lobby draw calls when Settings opens" → eh-performance
- "Add an idempotent POST /api/v1/completions route" → eh-backend
- "Giam kich thuoc bundle three.js" → eh-performance
- "Font cache miss làm chữ tiếng Việt nhấp nháy" → eh-a11y-i18n
- "Rename the cacheKey variable in the shader module" → none / eh-performance
- "Two tabs overwrite the same save slot" → eh-persistence

## Positive triggers (must route to eh-cache)
- "Ngăn bản deploy mới đọc nhầm graph cũ từ cache"
- "ngan ban deploy moi doc nham graph cu tu cache"
- "After a deploy some players get a blank page: index.html points at a deleted chunk"
- "Which Cache-Control should index.html, /assets and /api send?"
- "Save cũ báo 'Bản lưu thuộc nội dung khác' sau khi cập nhật, có phải do cache?"
- "Can we add a service worker so the demo works offline?"
- "header cache cho index.html va asset co hash, co can immutable khong"

## Files written
- `.claude/skills/eh-cache/SKILL.md`
- `.claude/skills/eh-cache/references/rationale.md`, `sources.md`, `worked-example.md`, `review-rubric.md`, `trace-procedure.md`
- `.claude/skills/eh-cache/assets/caching-matrix-starter.md`, `caching-matrix-eccehomo.md`
- `.claude/skills/eh-cache/scripts/audit-dist.mjs`, `audit-dist.test.mjs`
- `docs/skills/research/R13-eh-cache.md`, `docs/skills/research/R13-sources.json`
