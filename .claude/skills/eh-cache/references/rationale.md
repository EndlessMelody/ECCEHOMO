# eh-cache · rationale and decision records

Format and labels: [decision-record](../../../../docs/skills/shared/decision-record.md). Source IDs: [sources.md](sources.md). Repository facts verified 2026-12-18 on `feat/p-005-living-cathedral` @ `7169d9c` plus working tree.

## Layer model (why five layers, not "the cache")
| Layer | Who controls it | Honors `Cache-Control`? | Can serve another user? |
|---|---|---|---|
| Browser HTTP cache | browser, steered by headers | yes (R13-S01 §4–5) | no, private cache |
| CDN / reverse proxy | host operator | mostly, vendor rules differ (R13-S10, R13-S04) | **yes, shared** |
| Cache API (`caches`) | page or worker script | **no**, entries never expire unless deleted (R13-S06) | no, origin-scoped |
| Memory (JS module state) | the running tab | n/a; lives until reload | no |
| Durable (IndexedDB saves, localStorage prefs/read) | app code | n/a; not a cache, never evicted by policy | no |

FACT: ECCEHOMO uses only layers 1, 2 (when deployed), 4 and 5. No `caches.` or `serviceWorker` call exists in `src/` or `dist/` (grep, and `audit-dist.mjs` C4 PASS on 2026-12-18).

---

### DR-cache-01 · HTML revalidates, hashed assets are immutable, `/api` is never shared   (label: PROPOSAL; matches DESIGN §16)
- **What**: `/` and `/index.html` → `Cache-Control: no-cache` with an `ETag`. `/assets/*` (Vite hashed names) → `public, max-age=31536000, immutable`. `/api/*` → `private, no-store`. Missing `/assets/*` → real `404` with `no-store`, never the SPA HTML fallback.
- **Why**: the HTML is the only unversioned URL and it names every chunk; if it is stale the player runs an old build or asks for deleted chunks. Hashed URLs change when bytes change, so long freshness is safe.
- **Evidence**: FACT §16 "giữ index.html revalidate, asset có hash cache immutable, /api trả no-store". FACT `dist/index.html` references `/assets/index-s_yWBwvR.js` and `/assets/index-D3B1ArqO.css`. R13-S01 §5.2.2.4 (`no-cache` may store but must validate), §5.2.2.5 (`no-store`). R13-S02 §2 (immutable only while fresh). R13-S05 and R13-S09 recommend this split. R13-S07 Vite says set `no-cache` on HTML because hosts may delete old assets. OBSERVATION 2026-12-18, `vite preview` on 127.0.0.1:4199 against the 17:03 `dist`: HTML `Cache-Control: no-cache`, weak ETag, conditional GET → `304`; **hashed JS also `no-cache`**; a non-existent `/assets/index-OLDHASH.js` → `200 text/html` (SPA fallback).
- **How**: host config owned by Core (none exists in repo). Encode it as a policy JSON and run `audit-dist.mjs --policy`.
- **Alternative**: short `max-age` (e.g. 5 min) on HTML. Rejected: during those minutes stale HTML can still point at purged chunks; saves nothing material because a 304 on ~400 bytes is cheap (`dist/index.html` is 413 bytes).
- **Cost and failure case**: one revalidation round trip per navigation. If a host applies SPA fallback to `/assets/*` and the CDN stores that HTML under an immutable asset URL, the asset URL is poisoned for a year (R13-S02 §3 warns immutable amplifies poisoning).
- **Verification**: P1–P3 PASS; trace step W2 shows `304` for HTML and memory/disk hits for assets; `curl -I /assets/missing-XXXXXXXX.js` → `404`, not `text/html`.
- **Revisit when**: a host is chosen, Fastify serves static files, or a worker is ACCEPTed.

### DR-cache-02 · Keep the graph inside the hashed entry chunk   (label: PROPOSAL to keep FACT)
- **What**: keep `import graphText from './content/mock/graph.json?raw'` (`src/main.tsx:11`) so the graph text is part of `index-<hash>.js`. A public build (§16) should do the same through an alias, not a fetched fixed URL.
- **Why**: code that interprets the graph and the graph itself then share one cache key; they cannot be mixed by any cache layer.
- **Evidence**: FACT `createSession.ts:49` hashes the exact text the entry carries. FACT `dist/assets/index-s_yWBwvR.js` contains the graph entry `m0.0`. FACT §13.1 "graph đóng gói cùng client".
- **Alternative (the second plausible design, rejected)**: serve `/content/graph.json` separately with `no-cache` + `ETag`, so content can ship without a code rebuild. Rejected for the demo: it reintroduces a second unversioned URL whose freshness can disagree with the entry chunk; a CDN rule miss gives old graph + new code. Its benefit (content-only deploys) is not needed while content is a mock. If adopted later, the graph URL must itself be content-hashed and referenced from the hashed entry (e.g. emitted asset `graph-<hash>.json`), and `graphHash` must be checked against the bytes received.
- **Cost**: any graph change re-downloads the whole entry (about 1.19 MB file size on 17:03 build; transfer size UNKNOWN). Performance trade-off belongs to eh-performance.
- **Verification**: `grep -c '"entry":"m0.0"' dist/assets/index-*.js` → 1.
- **Revisit when**: graph size dominates the entry, or Core wants content-only releases.

### DR-cache-03 · `graphHash` is the restore gate; mismatch keeps the save   (label: FACT + PROPOSAL for a test)
- **What**: every restore and import compares `SaveBody.graphHash` to the running graph's SHA-256; mismatch → slot `invalid`, raw row kept, Continue skips it, player may download it.
- **Evidence**: FACT `codec.ts:66`, `:99`; `selectors.ts:46`; `pickContinue` filters valid (`selectors.ts:59-64`); UI shows `slot.problem` (`SaveLoadDialog.tsx:36`) = "Bản lưu thuộc nội dung khác của trò chơi." (`persistence.ts:62`) and offers "Tải bản lỗi" (`SaveLoadDialog.tsx:185-189`). FACT `codec.test.ts:41` covers the import path.
- **Gap**: the hash is over raw bytes (`createSession.ts:49`), so a whitespace-only reformat also mismatches. Acceptable (fails closed) but reformatting the graph must be treated as a content change.
- **Proposal**: an e2e that seeds IndexedDB with a valid save from seed 42017, serves a build with a different seed, and asserts the slot text and the absent Continue. Owner: eh-verification.
- **Revisit when**: Core approves a mapping table (§10 Load) — then mismatch routes to migration (eh-persistence) instead of `invalid`.

### DR-cache-04 · Keep previous `assets/` for one release window   (label: PROPOSAL)
- **What**: deploys add new hashed files and delete old ones only after a proposed window (proposed budget: two releases or 7 days, whichever is longer; calibrate from the longest observed session in telemetry once opt-in data exists, otherwise from Core's playtest notes).
- **Why**: a tab opened before the deploy keeps its old entry in memory and lazy-loads `CathedralCanvas-<old>.js` later. FACT §13.3 "Giữ asset của bản trước trên hosting".
- **Failure case today**: if the old lazy chunk is gone the Boundary (`CathedralEnvironment.tsx:8-13`) unmounts the cathedral and the SVG backdrop stays: degraded, not broken. If the *entry* is gone (stale HTML), the page is blank.
- **Alternative**: `vite:preloadError` → reload (R13-S07). Not adopted by default: an automatic reload mid-scene can drop unsaved progress; would need the §13.4 rule "no reload with a dirty slot". Note as an option for Core.

### DR-cache-05 · No service worker, no Cache API until D-06   (label: FACT governance)
- **What**: refuse worker or `caches` code; offer a proposal outline instead.
- **Evidence**: FACT CLAUDE.md and §16 D-06 unchecked. R13-S06: Cache API ignores HTTP headers and never expires entries, so it creates a sixth version source the app must manage itself.
- **Revisit when**: Core ACCEPTs a PWA proposal; then §13.2–13.5 (prompt for update, precache list excluding `/api` and exports) applies.

## Counterposition and limitations
- `no-store` is not universally honored by shared caches: Fastly documents that it ignores `no-cache`/`no-store` and honors `private` (R13-S10); targeted fields such as `CDN-Cache-Control` override `Cache-Control` for CDNs (R13-S04 §2.2). Therefore `/api` should send `private, no-store` and the host must not add a CDN-targeted header for `/api`.
- MDN argues `no-store` is often overused and suggests `no-cache, private` for personalized responses (R13-S05). For ECCEHOMO `/api` responses are tiny and non-navigational, so the bfcache cost does not apply; keep `no-store`.
- Weak ETags (observed `W/"…"` from preview) are fine for HTML revalidation but are not strong validators (R13-S03 §8.8.3).
