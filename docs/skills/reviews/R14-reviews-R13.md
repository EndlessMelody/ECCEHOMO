# R14 (eh-performance) reviews R13 (eh-cache)

Reviewed 2026-12-20: `.claude/skills/eh-cache/` (worked-example A, caching-matrix-eccehomo, trace-procedure, audit-dist). R13's folder was not edited. I ran no browser and no live host.

## What I tested
- `node --test .claude/skills/eh-cache/scripts/audit-dist.test.mjs`: 5 tests, 5 pass, 0 fail.
- Crafted cases in the scratchpad (`…/scratchpad/r13/e1..e5`, `p1.json`, `p2.json`), run with `node audit-dist.mjs`:

| Case | Input | Result | Should be |
|---|---|---|---|
| E1 | `index.html` has `src="./assets/index-AAAAAAAA.js"`; the file is missing | all PASS, exit 0 | C1 FAIL |
| E2 | valid dist, path given as `e2/` (trailing slash) | crash with ENOENT `…\e2\ssets\…`, exit 1 | PASS, or exit 2 |
| E3 | unhashed `assets/stained-material.js` | C3 PASS | C3 FAIL |
| E4 | `navigator.serviceWorker?.register(...)` | C4 PASS | C4 FAIL |
| E5 | entry has `import("./CathedralCanvas-ZZZZZZZZ.js")`; the chunk is missing | C2 PASS | C2 FAIL |
| P1 | `/index.html: public, max-age=0, s-maxage=86400` | P1 PASS | P1 FAIL |
| P2 | §16 rules plus catch-all `/*: public, max-age=31536000, immutable` | all PASS | FAIL (the fallback HTML becomes immutable) |

I also read-only grepped the current `dist/`. The entry lists lazy deps as `"assets/CathedralCanvas-Dv4B-aL0.js"` (`__vite__mapDeps`), and the CSS uses `url(/assets/figtree-…woff2)`. So C2 works on today's build, and E5 only matters if the mapDeps preload list is absent (`modulePreload: false`, or a different base).

## Findings

### F1 · blocking: the audit passes the poisoning config from Scenario A
Scenario A (worked-example.md:17-19, 43) says the improved host config makes `audit-dist --policy` report "all PASS", and treats that as the test. Cases P1 and P2 show the policy checks also PASS two configs that recreate the failure:
- **P1:** `s-maxage=86400` on HTML lets the CDN keep serving the old `index.html` for a day. That is step 1 of the rejected version, at the shared layer.
- **P2:** a catch-all immutable rule. On a missing `/assets/*.js` the SPA fallback returns `200 text/html` (R13's own OBSERVATION, trace-procedure "missing" row). The catch-all marks it immutable, which is exactly the poisoned-URL case.

The policy format has no rule type for "what does a missing asset return", so the 404 row of the improved table (worked-example.md:27) is never checked.
Fix:
- In P1, fail on `s-maxage` > 0 or `public` with no `no-cache`.
- Fail any rule whose match covers `/` or `*` and that says `immutable`.
- Add a required `{ "match": "/assets/<missing>", "status": 404, "cacheControl": "no-store" }` rule, plus a live probe step (`curl -sI /assets/index-NOPE0000.js` must give 404 and not `text/html`) in trace-procedure.

### F2 · should-fix: a trailing slash or backslash on the dist path crashes the audit
`walk()` strips `base.length + 1` characters (audit-dist.mjs:30-35). With `dist/` or `dist\` it drops the first letter of every path (E2). Use `path.relative(base, p)`, and return exit 2 on I/O errors so a crash is never reported like an audit FAIL.

### F3 · should-fix: false PASS on relative or base-prefixed references (E1, E5)
C1 only matches `="/assets/…"` or `="assets/…"`. With Vite `base: './'` or a sub-path base, `index.html` references are skipped and C1 passes with nothing checked. Also count the references found: if `index.html` has a module script but 0 refs matched, FAIL.

### F4 · note: the C3 hash heuristic (E3)
Any final `-xxxxxxxx.` segment of 8 characters counts as a hash, e.g. `-material`. It would be stronger to read the Vite manifest (`build.manifest`) or require at least one digit or uppercase letter. Low risk today because every current asset name is Vite-generated.

### F5 · note: the C4 regex misses `serviceWorker?.register` (E4)
Allow `\??\.` in the regex.

### F6 · should-fix: cold/warm traces lack the conditions that make timings comparable
trace-procedure defines Cold as "new profile *or* Clear site data". These are not equivalent for the cathedral:
- **UNKNOWN, not verified:** "Clear site data" may leave the browser's compiled-shader (GPU program) cache in place, while a new profile does not. The first-frame compile stall that P-005 measured at 2.6 s before `compileAsync` could then differ between the two "cold" runs.

Pick one definition (a new profile) and record the conditions block from eh-performance `references/measurement-protocol.md` §2 (device, GPU, browser version, headed/headless, network throttling, viewport, DPR, tier, build SHA). R13 rightly leaves timing to R14, but its C1/W1/D1 rows should carry the same block, so R14 can attach timings to them.

### F7 · note: performance-relevant resources in the matrix
- The lazy `CathedralCanvas` chunk (1.17 MB raw; 325 KB gzip in P-005.md:104) and the figtree woff2 files are covered correctly. The missing-chunk → SVG fallback is right (`CathedralEnvironment.tsx:8-13`).
- **Shaders:** they are strings inside the chunk, so HTTP caching does not cover compiled programs. Add one row, "GPU program cache · browser-owned · not controllable · affects cold first-frame time", so no one tries to fix it with headers.
- **Entry chunk:** it carries the graph text (`?raw`), so every content deploy re-downloads it. That is a cold/warm start cost worth naming in the invalidation plan's "content" row.

### F8 · note: evidence labels are sound
Scenario A's `200 text/html` and `no-cache` claims are labelled OBSERVATION, with host, port and date. I did not re-probe them: no host may be started in this role, and a rebuild would change `dist/`. The blank-page step (a module script served as text/html is refused) is consistent with strict MIME checking for module scripts. It is labelled correctly as a consequence and was not observed.

## Verdict
Revise. F1 blocks: the stated test for the hardest example cannot fail on the configurations it is meant to catch. F2, F3 and F6 should be fixed before release. The rest are notes.
