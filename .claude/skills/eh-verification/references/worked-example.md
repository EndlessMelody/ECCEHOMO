# eh-verification · Worked example: "Kiểm tra hồi quy load game và chụp bằng chứng"

Request (from the topic block): check the load-game regression and capture evidence. Fixture seed 42017, graph SHA-256 `2f61…7981`. The Psyche names (`Eliora`, `brass-key`, `chapel`) are **PROTOTYPE** from `src/content/psyche.ts`, not canon.

Jargon, first use:
- **Oracle**: whatever decides that observed behavior is correct (Barr et al., R15-S10).
- **Fixture**: the fixed input data a test runs on; here the generated mock graph.
- **Mask**: a 12-bit number naming one of 4,096 mock routes; bit i picks option `a` (0) or `b` (1) at `q<i>` (§11).
- **seq**: the engine's step counter in a run (`src/engine/reduce.ts:63`).
- **Projection**: state computed from saved decisions rather than stored (`src/app/psyche.ts:1-3`).
- **False positive**: a check that reports success although the behavior is wrong.

## Rejected version
> "Ran the game, saved at the chapel choice, used the key, loaded. Screenshot attached: bag shows × 1. Network tab looked clean. Verified ✅."

Problems, each observable:
1. No §11 fields: which build, which mask, which seq? Unreproducible. (`check-evidence.mjs` R1.)
2. A screenshot showing `× 1` is consistent with a bug that stores two key entries but renders the first: the test at `glass-ui.spec.ts:181` counts `[data-item="brass-key"]` elements for exactly that reason.
3. "Network tab looked clean" is a human glance at one moment; a screenshot of it cannot show requests before it was opened (R4).
4. "Verified" with no executed oracle (R9).
5. Not stated whether the save happened before or after the choice. If saved after spending, `× 0` would be correct and `× 1` a bug.

## Improved version
The [filled verification pack](../assets/verification-pack-load-game.md) and [manifest](../assets/evidence-manifest-load-game.json):
- Matrix row LG-03 states start (q1, seq 46, decisions `[q0:a]`), input, expected state (decisions `[q0:a]`, key `held` count 1, exactly one item, chapel locked) and expected presentation.
- Oracle is derived: `derivePsyche(rules, savedDecisions)`; the IDB row must contain decisions only.
- Layer order: `reduce.test.ts` (executed, 17/17), `psyche.test.ts:84` (app level), `glass-ui.spec.ts:148` (browser).
- The screenshot is kept but declared `visual` only, with `cannotProve: no-network, focus, stored state`.
- Verdict `inconclusive` until the planned tests run, instead of a premature ✅.

**Observable difference:** reverting the projection to a persisted `items` field (the bug class this guards) makes `psyche.test.ts:101` fail (`toHaveLength(1)` sees 2), while the rejected version's screenshot would still show `× 1`.

**The test:** `npx vitest run src/app/psyche.test.ts` → expected "save → use key → restore gives back exactly one key" passes on the current tree and fails if the restored projection is not recomputed from decisions. Mutation check for false positives: temporarily make `getPsyche` ignore state changes (memo never invalidates) in a scratch branch → test must fail. (PROPOSAL; not run by R15.)

## Second failure scenario: "No media request on the empty-media route"
A reviewer attaches a 30-second video of a full route and says no media loaded. Rejected: a video is pixels (and has no documented audio track, R15-S04); requests are not visible. The improved evidence is the request ledger in `tests/e2e/multimodal.spec.ts:120-160` (context-level `request`/`requestfinished`/`requestfailed` plus CDP initiators on Chromium), with every URL classified by `classify()` (`:105-112`), and the media instrumentation `observeBrowser` (`:5-60`) logging `create:audio`, `play`. Limits: the ledger cannot see requests from other contexts; on WebKit there is no CDP initiator data, so evidence must say "initiators: chromium only".

## Third case: GPU claim from CI
"Cathedral runs at High tier in CI, so GPU performance is fine." Headless runs report `navigator.webdriver`, which selects `off` unless a tier is pinned (`quality.ts:98-99`); the environment spec pins `?env=low` and its comment says the CPU renders WebGL (`playwright.config.ts:13`). Any frame-time number from there is **software fallback evidence** (R6). Real GPU evidence needs a renderer string from a physical device; route that work to `eh-performance`.

## When not to use this technique
A one-line copy change in a Vietnamese tooltip that no test asserts and no state depends on: a full scenario matrix and manifest is ceremony. Use `eh-a11y-i18n` / `eh-vn-ui` review and the existing `npm run verify`. Also avoid mask-based repro once real content has loops or more than two options (§11 says so); switch to reachability + property tests.

## Contradictory evidence
Example: `psyche.test.ts:84` passes, but a manual run on a phone shows `× 2` after a load.
1. Rank (shared rule): committed code and tests outrank an observation, but an observation with full conditions is still a FACT about that device. Keep both visible.
2. Find the assumption separating them: the vitest uses `MemorySaveStore`; the phone used IndexedDB, possibly a row from an older build (check `buildId`, `graphHash`, `writeSeq` in a `readSaves` dump).
3. Prefer the reversible step: add a matrix row with the phone's conditions and a failing automated reproduction before touching code.
4. If it cannot be reproduced or tested, ask Core one targeted question (e.g. "is the phone build older than 7169d9c?") and stop that branch. Never resolve by majority or by the latest message.
