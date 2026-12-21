---
type: review
owner: A3-integration
tags: [eccehomo, skills, integration]
---

# A3 · Integration review: path map, symbol map, interfaces, invalidation, event trace

Checkout `feat/p-005-living-cathedral` @ `7169d9c` plus the uncommitted working tree (2026-12-18). Read-only review.
Labels: **FACT** = committed code/doc · **WIP** = only in modified/untracked files of another session · **DESIGN** = `docs/system-design.md` intent, not shipped · **UNKNOWN**.
Line numbers in WIP files will drift. Re-check before you cite them. Modified files (WIP lines inside): `src/app/createSession.ts`, `src/app/readingController.ts`, `src/contracts/view.ts`, `src/stage/cathedral/CathedralCanvas.tsx`, `src/ui/{GameShell,ReadingChoice,ReadingHud,ReadingLine,ReadingPanels,TitleScreen}.tsx`, `src/ui/settings/SettingsPanel.tsx`, CSS, 3 e2e specs. Untracked: `src/app/psyche*.ts`, `src/content/psyche.ts`, `src/stage/cathedral/pacer*.ts`, `src/ui/{CharacterRail,PsychePanel}.tsx`, `src/ui/kit/{IconButton,Icons,caption,glass…}`, `tests/e2e/glass-ui.spec.ts`.

## 1. Path map

I checked that every glob matches at least one existing file. `server/**` is marked "future": the directory is absent.

| Glob (repo-relative) | Primary skill | Supporting skills | Status |
|---|---|---|---|
| `src/contracts/graph.ts` | eh-continuity | eh-runtime, eh-media (cue/asset refs), eh-persistence (graphHash) | FACT |
| `src/contracts/runtime.ts` | eh-runtime | eh-persistence (`RestoreRun`), eh-media (`Stamp`) | FACT |
| `src/contracts/save.ts` | eh-persistence | eh-backend (future DTO boundary), eh-verification | FACT |
| `src/contracts/view.ts` | eh-vn-ui | eh-runtime (`Intent`), eh-psyche (`PsycheView`, WIP), eh-performance (`EnvironmentView`, `GraphicsQuality`) | FACT+WIP |
| `src/contracts/settings.ts`, `src/contracts/preferences.ts` | eh-vn-ui | eh-a11y-i18n (accessibility group), eh-persistence (versioned localStorage) | FACT |
| `src/engine/**` | eh-runtime | eh-continuity (`verifyRun` = path validity), eh-verification | FACT |
| `src/ports/save.ts` | eh-persistence | eh-runtime | FACT |
| `src/ports/media.ts`, `src/ports/clock.ts` | eh-media | eh-runtime | FACT |
| `src/ports/preferences.ts` | eh-persistence | eh-vn-ui | FACT |
| `src/storage/**` | eh-persistence | eh-cache (graphHash/version gate), eh-verification | FACT |
| `src/adapters/nullMedia.ts` | eh-media | eh-verification (T09) | FACT |
| `src/adapters/browserClock.ts` | eh-runtime | eh-a11y-i18n (reduced motion), eh-media | FACT |
| `src/app/createSession.ts` | eh-runtime | eh-psyche (WIP `getPsyche`), eh-persistence, eh-media | FACT+WIP |
| `src/app/readingController.ts`, `src/app/readingTiming.ts`, `src/app/readingBacklog.ts` | eh-runtime | eh-a11y-i18n (`Intl.Segmenter`), eh-vn-ui | FACT (+1 WIP line) |
| `src/app/selectView.ts` | eh-runtime | eh-vn-ui | FACT |
| `src/app/mediaEffects.ts` | eh-media | eh-runtime | FACT |
| `src/app/persistence.ts`, `src/app/locks.ts` | eh-persistence | eh-runtime (epoch/dropBelow), eh-vn-ui (ShellView) | FACT |
| `src/app/readHistory.ts`, `src/app/settings.ts` | eh-persistence | eh-runtime (skip-read), eh-vn-ui | FACT |
| `src/app/psyche.ts` | eh-psyche | eh-continuity, eh-runtime | WIP |
| `src/content/psyche.ts` | eh-psyche | eh-continuity, eh-story, eh-game-theory, eh-theology (labels only) | WIP / PROTOTYPE |
| `src/content/media.json` | eh-media | eh-cache (future asset manifest) | FACT |
| `src/stage/cathedral/**` | eh-performance | eh-vn-ui (art direction, occlusion), eh-a11y-i18n (reduced motion) | FACT (+WIP `pacer.ts`, Canvas edits) |
| `src/stage/nullStage.ts` | eh-media | eh-verification | FACT |
| `src/ui/ReadingLine.tsx` | eh-a11y-i18n | eh-vn-ui, eh-runtime | FACT+WIP |
| `src/ui/GameShell.tsx` | eh-vn-ui | eh-runtime (dispatch, input), eh-a11y-i18n (live region), eh-performance (environment view) | FACT+WIP |
| `src/ui/{TitleScreen,ReadingHud,ReadingChoice,ReadingPanels,SystemMenu,SaveLoadDialog}.tsx` | eh-vn-ui | eh-a11y-i18n; SaveLoadDialog → eh-persistence | FACT+WIP |
| `src/ui/{PsychePanel,CharacterRail}.tsx`, `src/ui/psyche.module.css` | eh-vn-ui | eh-psyche, eh-a11y-i18n | WIP |
| `src/ui/kit/**`, `src/ui/theme/tokens.css`, `src/ui/scene/**`, `src/ui/settings/**` | eh-vn-ui | eh-a11y-i18n, eh-performance (glass/blur cost) | FACT+WIP |
| `src/ui/input/bindings.ts`, `src/ui/readingInput.ts` | eh-vn-ui | eh-runtime, eh-a11y-i18n | FACT |
| `src/ui/speakerName.ts` | eh-a11y-i18n | eh-story (future cast names) | FACT |
| `src/content/mock/graph.json` (generated, gitignored), `scripts/mock.mjs` | eh-continuity | eh-verification (T01 hash), eh-runtime | FACT |
| `tests/e2e/**`, `tests/visual/**`, `playwright*.config.ts`, `vitest.config.ts` | eh-verification | domain owner of the spec under test | FACT (+WIP `glass-ui.spec.ts`) |
| `src/**/*.test.ts` | eh-verification | the domain owner of the file under test | FACT (+WIP psyche/pacer tests) |
| `vite.config.ts`, `index.html` | eh-cache | eh-backend (`/api` proxy), eh-performance (bundle) | FACT |
| `.github/workflows/ci.yml` | eh-verification | eh-cache (bundle grep) | FACT (skills never edit it) |
| `.oxlintrc.json` | eh-runtime (boundaries) | all code skills, read-only | FACT |
| `tsconfig.server.json`, `.env.example` | eh-backend | eh-cache | FACT |
| `server/**` | eh-backend | eh-persistence (SQLite) | **future**: absent |
| `design-preview/**` | eh-verification (evidence) | eh-performance (`cathedral/*.mjs` benches), eh-vn-ui | WIP, untracked |
| `tools/skills/eval/**` | eh-verification (routing eval) | none | WIP, frozen hashes in manifest |
| `docs/system-design.md`, `docs/proposals/**`, `docs/decisions/**` | (no skill owns them; Core must approve edits) | all | FACT |

## 2. Symbol map

| Symbol | Location | Owning skill | Label |
|---|---|---|---|
| `reduce(state, command, graph)` | `src/engine/reduce.ts:27` | eh-runtime | FACT |
| `initialState` | `src/engine/reduce.ts:5` | eh-runtime | FACT |
| `verifyRun(graph, run)` (replay check) | `src/engine/replay.ts:11` | eh-runtime / eh-continuity | FACT |
| `Stamp {runId,epoch,seq,nodeId}` | `src/contracts/runtime.ts:4` | eh-runtime | FACT |
| `Command`, `Effect`, `Step`, `RestoreRun` | `src/contracts/runtime.ts:6,34,40,16` | eh-runtime | FACT |
| epoch bump: START/RESTORE/RETURN_TITLE | `reduce.ts:30,40,48`; stale check `:52-58` | eh-runtime | FACT |
| `Graph`, `LineNode`, `ChoiceNode`, `Cue`, `parseGraph` (reachability + path-to-end) | `src/contracts/graph.ts:43,12,31,6,65` | eh-continuity | FACT |
| `SaveV1`, `SaveBody`, `SavedRun.flags` | `src/contracts/save.ts:54,42,31-38` | eh-persistence | FACT |
| `revision`, `writeSeq`, `StoredSlot`, `Profile`, `PortableSave`, `MAX_IMPORT_BYTES` | `save.ts:56,65,62,73,84,4` | eh-persistence | FACT |
| `planCommit` (expectedRevision → `conflict`; lease → `stale`) | `src/storage/commit.ts:28-47` | eh-persistence | FACT |
| `DB_NAME`, `DB_VERSION = 1`, upgrade | `src/storage/idb.ts:8-9,45-50` | eh-persistence | FACT |
| `durability: 'strict'` | `src/storage/idb.ts:80,119` | eh-persistence | FACT |
| `decodeRecord` (`future-schema`, `graph-mismatch`), `findUnsafe`, `sha256Hex`, `canonicalJson` | `src/storage/codec.ts:56,62,66,33,22,10` | eh-persistence (eh-cache for graphHash) | FACT |
| `readSlots`, `pickContinue` | `src/storage/selectors.ts:28,59` | eh-persistence | FACT |
| `acquireWriter` (Web Locks), `createSaveChannel` | `src/app/locks.ts:4,19` | eh-persistence | FACT |
| `createPersistence`, `onStep` (save points), `load` (`dropBelow`, abort) | `src/app/persistence.ts:70,218,250-279` | eh-persistence | FACT |
| `bodyOf` writes `flags: {}` | `src/app/persistence.ts:144` | eh-persistence / eh-psyche | FACT |
| `createSession`, `send`, `dispatch` (re-entrancy queue), `toCommand` | `src/app/createSession.ts:46,124,182,167` | eh-runtime | FACT |
| `getPsyche` memo, `checkPsycheRules` call | `src/app/createSession.ts:108-117,52` | eh-psyche | WIP |
| `psycheRules` (Eliora, fides/voluntas/memoria, `brass-key`, `chapel`, q0/q1) | `src/content/psyche.ts:35` | eh-psyche | WIP / PROTOTYPE |
| `checkPsycheRules`, `derivePsyche` | `src/app/psyche.ts:12,34` | eh-psyche | WIP |
| `PsycheView` ("never saved") | `src/contracts/view.ts:131` | eh-psyche | WIP |
| `selectView` | `src/app/selectView.ts:5` | eh-runtime | FACT |
| `Intl.Segmenter` grapheme reveal: `startReveal`, `sampleReveal` | `src/app/readingTiming.ts:64-75,100` | eh-a11y-i18n (eh-runtime timing) | FACT |
| reveal locale hard-coded `'vi'` | `src/app/readingController.ts:227,275` | eh-a11y-i18n | FACT |
| `sameStamp` guard for auto/skip timers | `src/app/readingController.ts:40,128,143` | eh-runtime | FACT |
| live region (full line, once) | `src/ui/GameShell.tsx:404-406`; animated `<p aria-hidden>` `src/ui/ReadingLine.tsx:51` | eh-a11y-i18n | FACT+WIP |
| `createMediaEffects`, `retire`, `enter` | `src/app/mediaEffects.ts:80,91,176` | eh-media | FACT |
| `createSilentAudio`, `createNullVideo`, `createNullStage` | `src/adapters/nullMedia.ts:3,10`; `src/stage/nullStage.ts:3` | eh-media | FACT |
| quality tiers: `tiers`, `lower`, `detectQuality`, `BENCH_LIMIT_MS = 12`, `pinnedTier` (`?env=`) | `src/stage/cathedral/quality.ts:5,8,90,78,21` | eh-performance | FACT |
| `tierSettings` high/medium/low | `src/stage/cathedral/tiers.ts:14` | eh-performance | FACT |
| auto-degrade `PerformanceMonitor … onDecline` | `CathedralCanvas.tsx:92-93`; `CathedralEnvironment.tsx:22,32` | eh-performance | FACT+WIP |
| `createPacer`, `IDLE_AFTER_MS = 12000`, `IDLE_RATE = 24` | `src/stage/cathedral/pacer.ts:18,6,7` | eh-performance | WIP |
| `cathedralStates` (5 moods); `mood: 'innocence'` hard-coded | `states.ts:18`; `GameShell.tsx:374` | eh-performance / eh-vn-ui | FACT |
| `occluded: overlay || menuOpen` | `src/ui/GameShell.tsx:379` | eh-performance | WIP |
| `createReadHistory` (nodeId keys, localStorage `eccehomo.read`) | `src/app/readHistory.ts:8`; `contracts/preferences.ts:17` | eh-persistence | FACT |
| graph inlined as `graph.json?raw` | `src/main.tsx:11` | eh-cache | FACT |
| `VITE_BUILD_ID` → `buildId`; `VITE_ENVIRONMENT_3D` | `src/main.tsx:31`; `quality.ts:93` | eh-cache / eh-performance | FACT |
| `VITE_EVENTS_ENABLED` | `.env.example:1` only. No code reads it | eh-backend | FACT (unused) |
| mock generator LCG + SHA-256 | `scripts/mock.mjs:8-11,63` | eh-continuity / eh-verification | FACT |

## 3. Interface per skill

"Missing input" says what the skill must do when the input is absent. It must never invent the missing input. Edges are handoffs: **M** = mandatory (the skill cannot close without the other skill's output), **O** = optional/advisory.

| Skill | Required inputs | Outputs / artifacts | Missing-input behavior | Handoffs (→) |
|---|---|---|---|---|
| eh-story | scene intent from user; canon status (`project-facts.md`); `psycheRules` if stats are referenced | scene brief, beat sheet, voice samples (Markdown only, never graph edits) | No canon: label all names/history PROTOTYPE, ask Core, never write into `src/content/**` | → eh-continuity **M** (ledger check of any branch-touching scene); → eh-theology O; → eh-existential O; → eh-a11y-i18n O (VN text) |
| eh-continuity | graph (`src/content/mock/graph.json` or future canon graph), `psycheRules`, accepted decisions | event ledger, knowledge matrix, branch counterexample | Mock graph: structural check only (joins `m*.0`, q0..q11); state that text has no story; no canon → no "world truth" claims | → eh-verification **M** (counterexample becomes a test fixture); → eh-psyche O |
| eh-psyche | `src/content/psyche.ts`, `src/app/psyche.ts`, graph choice ids | stat glossary, transition table, item ledger | Files WIP: label WIP; if they are absent, produce the ledger as a design proposal only; never add to `SaveV1` | → eh-continuity **M** (join-safety of item states); → eh-verification **M** (restore invariant test); → eh-game-theory O |
| eh-game-theory | choice set + psyche transition table, player profiles | info sets, preference profiles, dominance audit | No transition table: stop and request eh-psyche output; assumptions stated | → eh-psyche O (rebalancing proposal) |
| eh-theology | passage/tradition question, scene context | passage dossier, tradition matrix, motif register | No canon theology of the fictional institution: mark UNKNOWN; cite primary sources, verified | → eh-story O; → eh-existential O |
| eh-existential | concept question, scene | argument map, counter-reading, scene variants | Same as theology; no shipped scene → variants stay Markdown | → eh-story O |
| eh-vn-ui | `ViewModel`, `ShellView`, `PsycheView`, settings, screenshots | hierarchy sheet, interaction-state table, matched captures | No GPU/3D: compare on SVG backdrop (`quality=off`) and say so; WIP UI labeled | → eh-a11y-i18n **M** (every interactive change); → eh-verification **M** (captures/e2e); → eh-performance O (blur/glass cost) |
| eh-a11y-i18n | DOM tree, `readingTiming.ts`, `speakerName.ts`, viewport set (360×800 etc.) | grapheme samples, focus order, a11y evidence (axe + tree; SR tests separated) | No real screen reader: report "tree-only", never claim SR pass; no `Intl.Segmenter`: whole-line fallback is the expected behavior | → eh-verification **M** |
| eh-runtime | `reduce.ts`, `createSession.ts`, `readingController.ts`, fake clock | transition matrix, command trace, fake-clock tests | No server/no media: null ports; never call `Date.now` etc. in engine | → eh-verification **M**; → eh-media O (cue epoch); → eh-persistence O (onStep save points) |
| eh-media | `media.json`, `ports/media.ts`, `mediaEffects.ts`, graph cues | cue sheet, lifetime diagram, request ledger | Manifest empty (current): every cue settles immediately; no assets may be added; no howler/Pixi without ACCEPTed proposal | → eh-runtime **M** (epoch/stamp correctness); → eh-verification **M** (T09/T10) |
| eh-backend | actual stack check (`server/` exists?), §14 route contract | API contract, error catalogue, lifecycle tests | `server/` absent: output is a PROPOSAL draft only (Core); save-sync requests → refuse to design as fact, cite §14 "không nhận save" | → eh-persistence O (SQLite durability); → eh-verification O |
| eh-persistence | `contracts/save.ts`, `storage/**`, `app/persistence.ts`, `locks.ts` | schema map, migration fixtures, failure/recovery matrix | SQLite absent: IndexedDB only; DB stores `checkpoints/read/history/outbox` absent → DESIGN; no migration code exists (v1 only) | → eh-verification **M**; → eh-runtime O (RESTORE semantics) |
| eh-cache | `vite.config.ts`, build output, `index.html`, graphHash path | resource policy matrix, invalidation plan, cold/warm traces | No hosting config / no SW in repo: policy is DESIGN (§13, §16); never add a service worker (PWA needs ACCEPT) | → eh-persistence **M** (graphHash/contentVersion gate on saves); → eh-verification O |
| eh-performance | `stage/cathedral/**`, tier, device, profile traces | profile protocol, frame-time samples, cleanup evidence | No GPU / headless: `detectQuality` → `off` under WebDriver unless `?env=` pinned; label results "software renderer", never as GPU evidence | → eh-verification **M**; → eh-vn-ui O (visual parity) |
| eh-verification | acceptance criteria from the owning skill, seed 42017, mock hash, build | scenario matrix, repro script, evidence manifest | A missing owner criterion: ask the owning skill; never weaken tests; a missing GPU/audio: mark the evidence class N/A | none mandatory (sink); → owning skill O (failure report) |

**Cycle check (mandatory edges only):** story→continuity, continuity→verification, psyche→continuity, psyche→verification, vn-ui→a11y-i18n, vn-ui→verification, a11y→verification, runtime→verification, media→runtime, media→verification, persistence→verification, cache→persistence, performance→verification. eh-verification has no mandatory out-edge, and no edge returns to psyche, media, cache or story. **The mandatory graph is acyclic.** Topological sink is eh-verification. One cycle is possible through optional edges only: continuity →O psyche →M continuity. Rule: an optional edge never blocks completion, so this loop cannot deadlock. Write that rule into both SKILL.md files.

## 4. Invalidation rules

When a trigger changes, refresh the named skill's references and examples (file:line, numbers, worked examples).

| Trigger (file / symbol) | Refresh skills | Why |
|---|---|---|
| `src/storage/idb.ts` `DB_VERSION`, store list, upgrade | eh-persistence, eh-verification | migration fixtures, blocked/versionchange cases |
| `src/contracts/save.ts` (any field, limits, `schemaVersion`) | eh-persistence, eh-backend, eh-cache, eh-verification | SaveV1 shape is a never-change-as-side-effect item; portable files |
| `src/storage/commit.ts` / `codec.ts` / `selectors.ts` | eh-persistence | conflict/lease/continue semantics |
| `src/contracts/graph.ts` (node kinds, cue shape, `parseGraph` invariants) | eh-continuity, eh-runtime, eh-media, eh-persistence | path validity, cue sheet, graphHash |
| `scripts/mock.mjs` or mock hash/stats in `CLAUDE.md` | eh-continuity, eh-verification, eh-psyche (q0/q1 ids) | baseline 2f6126…, 373 nodes |
| `src/contracts/runtime.ts`, `src/engine/**` | eh-runtime, eh-continuity, eh-media, eh-verification | stamp/epoch rules |
| `src/app/createSession.ts`, `readingController.ts`, `readingTiming.ts` | eh-runtime, eh-a11y-i18n, eh-media | dispatch order, reveal, pause reasons |
| `src/content/psyche.ts`, `src/app/psyche.ts`, `PsycheView` | eh-psyche, eh-continuity, eh-game-theory, eh-story, eh-vn-ui | worked examples use brass-key/q0/q1 |
| Any approved canon doc landing (new `docs/**` canon or real graph) | eh-story, eh-continuity, eh-psyche, eh-theology, eh-existential | PROTOTYPE labels become FACT/obsolete |
| `src/content/media.json`, `src/ports/media.ts`, `src/adapters/**`, `mediaEffects.ts` | eh-media, eh-verification (multimodal.spec request allowlist) | null-media guarantee |
| `package.json` `three`, `@react-three/*`, `postprocessing`, `gsap` | eh-performance | API and perf characteristics |
| `package.json` `idb` | eh-persistence; `xstate` → eh-runtime; `zod` → eh-persistence, eh-continuity; `react` → eh-runtime, eh-vn-ui; `@playwright/test`, `@axe-core/playwright`, `vitest` → eh-verification, eh-a11y-i18n; `fastify`, `better-sqlite3` → eh-backend | library semantics |
| `src/stage/cathedral/quality.ts`, `tiers.ts`, `pacer.ts`, `CathedralCanvas.tsx` | eh-performance, eh-vn-ui | tiers, bench limit, pacing |
| `src/contracts/view.ts` (`EnvironmentView`, `Intent`, `ReadingOverlay`) | eh-vn-ui, eh-runtime, eh-performance, eh-psyche | UI contract |
| `src/contracts/settings.ts` `SETTINGS_VERSION`, `preferences.ts` | eh-vn-ui, eh-a11y-i18n, eh-persistence | stored settings decode |
| `vite.config.ts`, `index.html`, `src/main.tsx` (graph import, env vars) | eh-cache, eh-backend, eh-performance | bundling/proxy/version stamp |
| `server/**` created, `tsconfig.server.json`, `.env.example` | eh-backend, eh-cache, eh-persistence | server stops being "future" |
| `.oxlintrc.json` | all code skills (boundary table) | module rules |
| `playwright*.config.ts`, `.github/workflows/ci.yml`, `tests/e2e/fixture.ts` | eh-verification, eh-performance (environment projects) | projects, ordering |
| `docs/system-design.md` §5/§8–§16, any ADR/proposal status change | every skill citing DESIGN rows | DESIGN vs FACT labels |
| `CLAUDE.md` / ADR-0001 roles | all | governance text in skills |

## 5. Narrative event trace skeleton (shared artifact #9)

Event: player picks option `a` at choice `q0` (PROTOTYPE meaning "take the brass key").

| # | Hop | Real code | Label | Owner |
|---|---|---|---|---|
| 1 | Input → intent | `ReadingChoice` button → `choose(optionId)` → `session.dispatch({type:'CHOOSE', optionId, at})` (`src/ui/GameShell.tsx`, `src/ui/ReadingChoice.tsx`). `at` is the `Stamp` from the ViewModel | FACT (+WIP offers label) | eh-vn-ui |
| 2 | Gate | `dispatch` queue `createSession.ts:182`; `handleIntent` drops CHOOSE when `reading.isPaused()` (`:197`) | FACT | eh-runtime |
| 3 | Command | `toCommand` → `{type:'CHOOSE', optionId, ...Stamp}` (`:172`) | FACT | eh-runtime |
| 4 | Reducer | XState `assign` → `reduce` (`createSession.ts:75`) → stamp check `reduce.ts:52-58`, option guard `:69-71`, `decision {seq,nodeId,optionId}` appended, `seq+1`, `enter` → `NODE_ENTERED` (+`RUN_ENDED`) | FACT | eh-runtime |
| 5 | Effects | `send` (`createSession.ts:124-146`): media `retire`/`enter` (`mediaEffects.ts:91,176`), `reading.noteChoice` (backlog), `reading.show(view,…)` | FACT | eh-runtime, eh-media |
| 6 | View model | `selectView` (`selectView.ts:5`) → `ViewModel` key `${runId}:${epoch}:${seq}`; GameShell `useSyncExternalStore` | FACT | eh-runtime → eh-vn-ui |
| 7 | Psyche projection | `getPsyche` → `derivePsyche(psyche.rules, state.decisions, at)` (`createSession.ts:108-117`, `app/psyche.ts:34`) → `voluntas +1`, `brass-key: held`; rendered by `CharacterRail`/`PsychePanel` | WIP | eh-psyche |
| 8 | Stage mood | Should follow psyche/flags. Actually fixed `mood: 'innocence'` (`GameShell.tsx:374`) | DESIGN-only (no link) | eh-performance |
| 9 | Save commit | `persistence.onStep` (`persistence.ts:218`): `afterChoice` → `saveRun(next,{kind:'auto'})` → `bodyOf` (decisions only, `flags: {}`) → `sha256Hex(canonicalJson)` → `IdbSaveStore.commit` (`idb.ts:77`, `durability:'strict'`, `planCommit` revision/writeSeq/lease) → `refresh` → "Đã tự động lưu". **Skipped if the Autosave setting is off.** | FACT | eh-persistence |
| 10 | Restore | `load(slot)` (`persistence.ts:250`) → `readSlots`/`decodeRecord` (schema, `graph-mismatch`, `verifyRun`) → `d.restore` → `reduce` RESTORE (`reduce.ts:33-43`: new epoch, decisions rebuilt by `verifyRun`, `RESTORED` effect, no replayed effects) → `dropBelow`, abort pending commit | FACT | eh-persistence → eh-runtime |
| 11 | Psyche after restore | Recomputed from the restored decisions. Nothing psyche-specific is saved | WIP | eh-psyche |
| 12 | Evidence / tests | `src/engine/reduce.test.ts` (CHOOSE once, RESTORE stale stamps), `src/app/restore.test.ts` (4,096 masks), `src/app/psyche.test.ts:84` ("save → use key → restore gives back exactly one key", WIP), e2e `first-choice.spec.ts` (double click = one step), `save-flow.spec.ts` S02/S03, `save-resilience.spec.ts` S10, `glass-ui.spec.ts` Psyche key test (WIP) | FACT+WIP | eh-verification |

DESIGN-only hops not in code: a §8 step-4 transaction that writes "the decision together with the snapshot" (the code saves asynchronously at save points instead). Also absent: §10 `checkpoints` before CHOOSE and rollback from the log, the `history` store, `flags` populated from events, mood driven by progression, and outbox telemetry on completion (§14).

## 6. Contradictions and unreachable areas

1. **eh-backend route-in "save-sync endpoint with revision check"**: §14 says the backend "không nhận save" (does not receive saves). `server/` is absent and `VITE_EVENTS_ENABLED` is read by no code. The route-in is unreachable as FACT. The skill may produce only a PROPOSAL and must quote §14. FACT (absence) / DESIGN (§14).
2. **Psyche "never saved" vs `SavedRun.flags`.** `PsycheView` says it is derived, never saved (WIP). `bodyOf` always writes `flags: {}` (FACT, `persistence.ts:144`). §9/§15 T06 expect flags to round-trip. Flags exist in the schema but nothing produces them. WIP vs DESIGN.
3. **Psyche rules are not version-gated.** Saves bind to `graphHash` and `contentVersion = mock-${seed}` (`createSession.ts:152`). Editing `src/content/psyche.ts` silently changes the projection of every existing save, and no guard catches it. eh-psyche and eh-persistence must treat a rules change as content versioning. WIP.
4. **Read set keying.** §9/§10 want an IndexedDB `read` store keyed `contentVersion/locale/nodeId/textHash`. Code keeps nodeId-only keys in localStorage `eccehomo.read` (`readHistory.ts`). A text change will not re-show a line. FACT vs DESIGN.
5. **§10 stores `checkpoints`, `read`, `history`, `outbox`** are absent (`idb.ts:1-2` comment). eh-persistence examples on them are DESIGN. There is no migration code yet: v1 only, so "migrate old save" route-in has no code path except `future-schema` rejection. FACT.
6. **Decision persistence timing.** The §8 input pipeline says to record the decision in the same transaction as the snapshot. The code persists only at autosave points, and not at all when Autosave is off. The decision then lives in RAM until a manual or quick save. FACT vs DESIGN.
7. **Stage mood.** P-005 has 5 moods (`states.ts`) but the comment at `GameShell.tsx:373` says "No progression flags exist yet": mood is fixed. The eh-psyche→eh-performance link is DESIGN only. FACT.
8. **eh-cache "new deploy reads old graph from cache".** The graph is inlined in the JS bundle (`main.tsx:11`, `?raw`), not fetched, so stale-graph risk reduces to HTML/chunk skew (lazy `CathedralCanvas-*.js`) and `graph-mismatch` on old saves. There is no SW, no cache headers and no hosting config in the repo (§13/§16 DESIGN). The route-in is partly reachable. FACT.
9. **eh-media cue sheet.** `media.json` is empty and every `AssetRef` in the mock is null, so real voice/video sync is unreachable. Only null-settle and epoch-retire are testable (T09/T10). §12 cue fields `channel`, `durationMs`, `blocking` are absent from the `Cue` schema (`graph.ts:6`, `{id, atMs, assetId}` only). FACT vs DESIGN.
10. **T02 property test.** `fast-check` 5.0.1 is a devDependency but no file imports it. T02 is DESIGN. FACT.
11. **Locale.** The reveal locale is hard-coded `'vi'` (`readingController.ts:227,275`). `SaveBody.locale` allows `en`, but there is no English text path. eh-a11y-i18n "en" claims are UNKNOWN.
12. **§5 boundary table vs `.oxlintrc.json`.** The design lets stage depend on "ports, manifest". Lint forbids stage→app/ui/storage/adapters only, and allows ports. `App.tsx` (outside `src/ui`) injects `CathedralEnvironment` into GameShell, so UI never imports stage. Consistent, but skills should cite lint as the enforced truth. FACT.
13. **Narrative skills (story, theology, existential, game-theory).** No canon and no story text: the mock text is word salad by design (§11). The only code touchpoint is WIP `psyche.ts` labels (Vietnamese) and choice ids q0/q1. Their route-ins ("Eliora che giấu ký ức", confession scene, betrayal branch) have **no code support**: outputs are Markdown proposals. UNKNOWN canon.
14. **The `assets-empty/` directory is absent** in the working tree. §5 says it is not tracked and is recreated with mkdir, so this is consistent. FACT.
15. **`npm run verify` typechecks `server/**`** through `tsconfig.server.json`, but only `src/contracts` matches today. This is harmless, but eh-backend must not claim "server typechecks" as evidence. FACT.

## Summary (≤ 12 lines)

1. The path map covers 37 globs, all verified to exist. Only `server/**` is future. eh-verification is the single sink.
2. The mandatory handoff graph is acyclic. The only loop (continuity ⇄ psyche) runs through an optional edge, and a non-blocking rule is needed in both skills.
3. Core trace: CHOOSE → `dispatch` → `reduce` → `send` effects → `selectView` → `derivePsyche` (WIP) → autosave `planCommit`/IDB strict → `verifyRun` restore. 9 of 12 hops are FACT.
4. DESIGN-only hops: same-transaction decision write, checkpoints/rollback, flags, mood from progression, outbox.
5. The psyche projection is restore-safe (derived from decisions) but not version-gated. A rules edit silently rewrites old saves' meaning.
6. `SavedRun.flags` is always `{}`. §15 T06 "flags" cannot pass meaningfully yet.
7. The read set is nodeId-only in localStorage, not the §10 textHash key. A text change will not re-show a line.
8. eh-backend's save-sync route-in contradicts §14 and has no server. It is PROPOSAL-only.
9. eh-cache: the graph is bundled, not fetched. The real risk is HTML/chunk skew and `graph-mismatch`, and there is no hosting config.
10. eh-media: the Cue schema lacks §12 fields and the manifest is empty. Only null-settle and epoch tests are reachable.
11. fast-check is unused (T02 DESIGN). The locale is hard-coded `vi`.
12. Narrative skills have no canon or code support beyond WIP PROTOTYPE `psyche.ts`. All their outputs are Markdown proposals.
