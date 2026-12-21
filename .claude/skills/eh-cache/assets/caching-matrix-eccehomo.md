# Caching matrix · ECCEHOMO filled example (2026-12-18)

Release: `buildId=dev` (no `VITE_BUILD_ID`, `src/main.tsx:31`) · `contentVersion=mock-42017` (`src/app/createSession.ts:152`) · `graphHash=2f612627…d7981` (verified with node SHA-256 of `src/content/mock/graph.json`) · host: none chosen (UNKNOWN) · build: `dist/` 17:03, Vite 8.4.4.

Header values are PROPOSAL (DR-cache-01, matches §16) unless marked OBSERVATION. OBS = `vite preview` probe 127.0.0.1:4199, curl, 2026-12-18.

## 1. Matrix by resource and layer
| Resource | Layer | Owner | Cache key | Lifetime / Cache-Control | Validator | Update path | Eviction | Rollback | Private? |
|---|---|---|---|---|---|---|---|---|---|
| `/`, `/index.html` (413 B) | browser HTTP, CDN | Core (host config) | URL | `no-cache` (PROPOSAL; OBS preview sends `no-cache`) | ETag (OBS weak `W/"19d-…"`, 304 on match) | deploy switches file last | browser LRU; CDN purge of HTML on each deploy | switch release pointer to old HTML | no; same for all users |
| `/assets/index-<hash>.js` (entry, contains graph text via `?raw`) | browser HTTP, CDN | Vite build | URL incl. hash | `public, max-age=31536000, immutable` (PROPOSAL; OBS preview sends `no-cache`) | ETag/Last-Modified (unused while fresh) | new bytes → new name | browser LRU; host deletes after kept window | old name still on host | no |
| `/assets/CathedralCanvas-<hash>.js` + `.css` (lazy, 1.17 MB file) | browser HTTP, CDN | Vite build (P-005) | URL incl. hash | as entry | as entry | new name per change | as entry | old tab keeps loading old name; if gone → SVG fallback (`CathedralEnvironment.tsx:8-13`) | no |
| `/assets/figtree-*.woff2`, `Tooltip-*.js`, `cutText-*.js`, `index-*.css` | browser HTTP, CDN | Vite build / Astryx fonts | URL incl. hash | as entry | as entry | name changes only if bytes change, so unchanged files stay cached across deploys | as entry | as entry | no |
| `/assets/<missing>` | CDN | Core (host config) | URL | `404` + `no-store` (PROPOSAL); OBS preview returns `200 text/html` (SPA fallback) | none | n/a | n/a | n/a | no |
| `/api/v1/health`, `/api/v1/completions` | browser HTTP, CDN | eh-backend (DESIGN §14; `server/` absent) | URL + method | `private, no-store`; no `CDN-Cache-Control` | none | n/a | never stored | n/a | **yes** (opt-in telemetry) |
| Cache API (`caches`) | Cache API | — | — | not used; blocked by D-06 | — | — | — | — | — |
| graph object, `graphHash` promise, slot list | memory | `createSession` | module instance | until reload | graphHash | reload | tab close | reload old HTML | yes (local) |
| saves `saves`, `saveBackups`, `profile` (IndexedDB) | durable | eh-persistence | `slot` / `profileId` | not a cache, no expiry | `sum` SHA-256 + `graphHash` + `revision` | new writes only | never by app; browser storage pressure (UNKNOWN whether persistent storage is requested) | keep rows; mismatched rows stay `invalid` and downloadable | **yes**, never leaves device (§14) |
| `eccehomo.preferences` (localStorage) | durable | `src/storage/preferences.ts` | key | no expiry | `v` field (Zod) | migrate v1 → v2 | user clears site data | ignore unknown fields | yes (local) |
| `eccehomo.read` (localStorage) | durable | reading controller | key; entries = node ids only | no expiry | `v: 1` only — **no content version** | append | user clears site data | n/a | yes (local) |
| exported save files (`*.raw.json`, `eccehomo-save`) | none (client download) | `persistence.ts` export | — | never served by URL | checksum | — | — | — | **yes** |

## 2. Version identifiers
| Identifier | Produced by | Carried by | Checked where | On mismatch the player sees |
|---|---|---|---|---|
| chunk hash | Vite build | asset URLs in `index.html` and entry | browser (URL identity) | nothing if file kept; blank page if entry missing; SVG backdrop if lazy chunk missing |
| `graphHash` | `sha256Hex(graphText)` `createSession.ts:49` | `SaveBody.graphHash`, portable files | `codec.ts:66` (slots), `:99` (import) | slot "Bản lưu thuộc nội dung khác của trò chơi." + "Tải bản lỗi"; Continue hidden for it |
| `contentVersion` | `mock-${seed}` `createSession.ts:152` | `SaveBody.contentVersion` | not checked (informational) | — |
| `buildId` | `VITE_BUILD_ID` or `dev` | `SaveBody.buildId`; bug reports (§11) | not checked | — |
| read-history key | none | — | — | changed lines under stable ids count as read (gap, worked example B) |

## 3. Invalidation plan
| Change type | URLs that change | Revalidated | Purged | Kept, how long | Player-visible effect |
|---|---|---|---|---|---|
| code only | changed chunks + `index.html` content | `index.html` | CDN copy of `/` and `/index.html` | old `assets/` for proposed window (two releases or 7 days, calibrate) | new build on next navigation; saves stay valid (graphHash unchanged) |
| content (graph) | entry chunk + `index.html` | `index.html` | HTML only | old `assets/` as above | old saves become `invalid` (kept, downloadable) until Core approves a mapping table; read history should be reset (PROPOSAL) |
| headers / host | none | all on next request after expiry | CDN full purge (headers are stored with entries) | n/a | none if correct |
| rollback | `index.html` back to previous | `index.html` | HTML only | both releases' assets | saves made on the newer graph show as `invalid` under the old one; never overwritten (§13.6) |

## 4. Stale-version recovery checks
| # | Scenario | Setup | Expected | Evidence | Status |
|---|---|---|---|---|---|
| R1 | stale HTML after deploy | cached `/` then deploy | 304 → 200 with new ETag; no blank page | trace D1 | UNKNOWN (no host) |
| R2 | missing lazy chunk in old tab | delete old `CathedralCanvas-*.js`, open Settings in old tab | SVG backdrop, no crash | Boundary code read (`CathedralEnvironment.tsx:8-13`) | FACT (code); not run |
| R3 | save from previous graph | IndexedDB row with graphHash ≠ running | slot invalid, message, download, Continue skips | `codec.test.ts:41` (import path); slot path in `store.test.ts:87-95` | FACT (unit tests exist, not run by R13) |
| R4 | private response in shared cache | `/api` header policy | `private, no-store`, no CDN-targeted header | `audit-dist.mjs --policy` P3/P4 | PROPOSAL (no server) |
| R5 | worker without proposal | build output | no `sw.js`, manifest or register call | `audit-dist.mjs dist` C4 | PASS 2026-12-18 |

## 5. Traces
Only the `vite preview` curl probe was taken (see `references/trace-procedure.md`). Browser cold/warm, CDN, WebKit, deploy-warm and force-reload rows: UNKNOWN.

## 6. Decisions raised for Core
| DR id | Question | Options | Recommended | Reversible? |
|---|---|---|---|---|
| DR-cache-01 | Host header policy | §16 split vs one site-wide rule | §16 split + real 404 for assets | yes |
| DR-cache-02 | Graph delivery | bundled `?raw` vs fetched URL | bundled | yes |
| DR-cache-04 | Old asset retention window | 0 / two releases or 7 days / forever | two releases or 7 days (proposed budget) | yes |
| — | Auto-reload on `vite:preloadError` | none / reload when no dirty slot | none until Core decides | yes |
| — | Read history keyed by content version | keep / key by graphHash | key by graphHash (route eh-runtime + eh-persistence) | yes |
