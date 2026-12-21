# eh-cache · cold and warm trace procedure

Goal: record, per request, which layer answered. Run on a **production-like host** with the real header config. `vite preview` is not production-like: on 2026-12-18 it sent `Cache-Control: no-cache` on hashed JS too (OBSERVATION below), so it can test HTML revalidation and fallback behaviour only.

## Definitions
- **Cold**: new browser profile (Playwright fresh context, or DevTools "Clear site data" + "Disable cache" off afterwards). No HTTP cache, no IndexedDB, no localStorage.
- **Warm**: same profile, second navigation after the first completed and the cathedral chunk loaded.
- **Deploy-warm**: warm profile, then a new release is deployed, then navigate again.

## Steps
1. Build once (`npm run build`, Core or implementer) and note `buildId`, graphHash, entry chunk name.
2. **C1 cold**: open `/`, wait for Title, open Settings and pick a graphics tier that loads `CathedralCanvas` (lazy chunk).
3. **W1 warm reload**: normal reload. **W2 warm navigation**: open `/` in a new tab of the same profile.
4. **D1 deploy-warm**: deploy N+1 (or swap `dist/`), reload. Then, in an untouched N tab, trigger the lazy chunk.
5. **F1 force reload** (Ctrl+Shift+R): confirms immutable is bypassed (R13-S02 §2 says clients SHOULD ignore it here).
6. Record per request: URL, status, `Cache-Control`, `ETag`, served from (network / memory cache / disk cache / 304 / service worker), transfer size, and for CDN responses `Age` and vendor hit header.

Playwright sketch (for eh-verification to own; not run by R13 because the brief forbids running Playwright):
```ts
page.on('response', async (r) => rows.push({ url: r.url(), status: r.status(), cc: r.headers()['cache-control'],
  etag: r.headers()['etag'], fromSW: r.fromServiceWorker(), timing: r.request().timing() }))
```
Playwright's response object does not directly say "disk cache"; use a CDP session (`Network.responseReceived` → `response.fromDiskCache`, `fromPrefetchCache`) in Chromium, and DevTools Size column ("(memory cache)", "(disk cache)") manually in WebKit/Safari.

## Expected results (PROPOSAL, from DR-cache-01)
| Step | `/` | `/assets/index-*.js` | `/assets/CathedralCanvas-*.js` | fonts | `/api/*` |
|---|---|---|---|---|---|
| C1 | 200 network | 200 network | 200 network on demand | 200 network | 200/503 network, `private, no-store` |
| W1 | 304 (revalidated) | cache, no request to origin | cache | cache | network |
| W2 | 304 | cache | cache | cache | network |
| D1 | 200 new HTML | 200 new name | old tab: 200 old name (kept window) | cache if unchanged name | network |
| F1 | 200 | 200 (immutable ignored) | 200 | 200 | network |

## Measurements actually taken (2026-12-18)
OBSERVATION · host `vite preview` (Vite 8.4.4) on 127.0.0.1:4199, `dist/` built 17:03, curl from Git Bash:
| Request | Status | Content-Type | Cache-Control | Validator |
|---|---|---|---|---|
| `GET /` | 200 | text/html | no-cache | `W/"19d-…"` |
| `GET /` + `If-None-Match` | 304 | — | — | — |
| `GET /assets/index-s_yWBwvR.js` | 200 | text/javascript | no-cache | `W/"1192403-…"`, Last-Modified |
| `GET /assets/CathedralCanvas-Dv4B-aL0.js` | 200 | text/javascript | no-cache | weak ETag |
| `GET /assets/index-OLDHASH.js` (missing) | **200** | **text/html** | no-cache | HTML's ETag |
| `GET /api/v1/health` (no API running) | 502 | text/plain | none | none |

UNKNOWN (not measured): any browser cold/warm trace (Playwright forbidden for this role; no browser run), any CDN behaviour (no host chosen), transfer sizes with compression, WebKit/iPhone behaviour, D1 and F1. Peer R14 owns timing numbers for cold/warm start.
