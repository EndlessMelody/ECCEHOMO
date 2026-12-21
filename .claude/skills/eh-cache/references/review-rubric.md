# eh-cache · review rubric

Apply to any change touching headers, deploy steps, `vite.config.ts` build options, how the graph is loaded, `buildId`/`contentVersion`/`graphHash`, localStorage keys, or anything named worker/offline/PWA. Each item is PASS or FAIL; one FAIL blocks.

| # | Check | PASS when | FAIL when |
|---|---|---|---|
| 1 | Matrix complete | every resource row has owner, key, lifetime, validator, update, eviction, rollback, private? filled or UNKNOWN + how to establish | blank cells or "default" |
| 2 | HTML | `/` and `/index.html` revalidate (`no-cache` or `max-age=0`), never `immutable` | any positive max-age without validation |
| 3 | Hashed assets | only names matching `-XXXXXXXX.ext` get `immutable`; `audit-dist.mjs` C3 PASS | an unhashed file (e.g. `public/`, `graph.json`) gets long freshness |
| 4 | Missing asset | `/assets/*` misses return 404, not SPA HTML | 200 `text/html` for a JS/CSS URL |
| 5 | Private data | `/api/*` is `private, no-store`; no CDN-targeted header for `/api`; saves/exports never served by URL | `public`, `s-maxage`, or `CDN-Cache-Control` on `/api` |
| 6 | Graph coupling | graph text is in the hashed entry, or its URL is content-hashed and referenced from the entry | fixed `/graph.json` with freshness > 0 |
| 7 | Restore gate | `graphHash` still compared in `decodeRecord` and `decodePortable`; mismatch keeps the row | mismatch deletes, overwrites or "nearest node" maps without a Core-approved table |
| 8 | Content-keyed durable state | read history or other content-derived state is keyed by content version, or the gap is recorded | new content silently inherits old read marks without a note |
| 9 | Old assets | deploy keeps previous `assets/` for the stated window; rollback is pointer switch | `dist/` replaced wholesale with purge of old chunks |
| 10 | No worker | `audit-dist.mjs` C4 PASS and no `caches.` in `src/` | worker, manifest or `caches` without ACCEPTed PWA proposal |
| 11 | Evidence labels | header values marked PROPOSAL until a host exists; measured rows say host, date, tool | `vite preview` results presented as production behaviour |
| 12 | Versions | Vite version in claims = `package.json` (8.4.4) or the doc version gap is stated | version-free claims about Vite output |
