---
type: reference
tags: [eccehomo, skills, shared]
---

# ECCEHOMO project facts for skills (canonical)

Single source for repository facts that every `eh-*` skill relies on. Verified by the Research Director on 2026-12-18 against checkout `feat/p-005-living-cathedral` @ `7169d9c` plus the uncommitted working tree listed below. Re-verify before relying on a line marked with a path; the code wins over this page.

Labels: **FACT** (seen in committed code or docs), **WIP** (seen only in uncommitted files of another session), **DESIGN** (stated in `docs/system-design.md` as intent, not necessarily shipped), **UNKNOWN**.

## Governance
- FACT · Core = Melody is the only decision-maker (`CLAUDE.md`, `docs/decisions/ADR-0001-agent-role.md`, status `pending_core`). Claude edits and commits only on `feat/*` / `fix/*`; never pushes, merges, opens PRs, deploys, or touches `.env*` / `var/` / `*.sqlite`. Edits to `docs/decisions/**` and `docs/system-design.md` must ask Core first.
- FACT · No new dependency, renderer (PixiJS), audio lib (howler) or PWA without an ACCEPTed proposal (`docs/proposals/README.md`, template `docs/templates/Proposal.md`).
- FACT · Skills are advisory procedures. A skill never grants write permission and never overrides `.claude/settings.json` or `.claude/hooks/guard-branch.mjs`.

## Stack (from `package.json`, exact versions)
React 19.3.1, TypeScript 7.0.2, Vite 8.4.4, XState 5.33.5, Zod 4.6.7, idb 8.0.4, three 0.187.0, @react-three/fiber 9.8.2, drei 10.7.9, postprocessing 6.39.6 / @react-three/postprocessing 3.2.2, gsap 3.15.1, Astryx 0.7.27, Fastify 5.12.10, better-sqlite3 13.2.0, vitest 5.1.2, Playwright 1.66.0, @axe-core/playwright 4.14.1, fast-check 5.0.1, oxlint 1.98.0. Node 24 LTS, Windows dev machine, npm `save-exact`.

## Architecture (FACT unless marked)
- `src/contracts/` Zod schemas: `graph.ts` (`LineNode{speaker,text,next,background,actor,bgm,voice,video,cues}`, `ChoiceNode{options[id,label,next]}`, `EndNode`), `save.ts` (`SaveV1`, `schemaVersion: 1`, slots `manual-01..12`, `quick`, `auto-0..2`, `revision`, `PortableSave`, `MAX_IMPORT_BYTES = 2 MiB`), `runtime.ts` (`Stamp{runId,epoch,seq,nodeId}`, `Command`, `Effect`, `Step`), `view.ts`, `settings.ts`, `preferences.ts`.
- `src/engine/` pure `reduce(state, command, graph) → {next, effects}` and `replay.ts`. No DOM, clocks, randomness, fetch, React, XState or idb (enforced by `.oxlintrc.json`).
- `src/app/` composition root `createSession.ts`, `readingController.ts`, `readingTiming.ts`, `mediaEffects.ts`, `persistence.ts`, `restore.ts` (tests), `locks.ts`, `settings.ts`, `testing/fakeClock.ts`.
- `src/storage/` IndexedDB via `idb`: DB stores `saves` (keyPath `slot`, index `byWriteSeq`), `profile`, `saveBackups`; transactions use `durability: 'strict'`. `checkpoints`, `read`, `history`, `outbox` are DESIGN (§10) and are not created yet (comment at top of `src/storage/idb.ts`).
- `src/adapters/nullMedia.ts`, `browserClock.ts`; `src/content/media.json` manifest is empty (null-media, §12). `assets-empty/` must stay empty.
- `src/stage/cathedral/` Three.js/R3F "Living Cathedral" environment (P-005@1 accepted): `CathedralCanvas.tsx`, `world.ts`, `geometry.ts`, `shaders.ts`, `quality.ts`, `tiers.ts`, `states.ts`, `palette.ts`; WIP `pacer.ts`.
- `src/ui/` React UI: `TitleScreen.tsx` (the Lobby/Title), `GameShell.tsx`, `ReadingLine.tsx`, `ReadingChoice.tsx`, `ReadingHud.tsx`, `ReadingPanels.tsx`, `SaveLoadDialog.tsx`, `SystemMenu.tsx`, `settings/SettingsPanel.tsx`, `input/bindings.ts`, `kit/*`. WIP: `CharacterRail.tsx`, `PsychePanel.tsx`, `kit/IconButton.tsx`, `kit/glass.module.css` (Glass UI change).
- `server/` does **not exist** on this checkout. Fastify + SQLite backend is DESIGN (§14: `GET /api/v1/health`, `POST /api/v1/completions`, idempotent insert by `event_id`). Vite proxies `/api` to `127.0.0.1:8787`. Telemetry is off by default (`VITE_EVENTS_ENABLED=false`). Save sync to a server is **not** in the design; §14 says the backend never receives saves. Any save-sync endpoint is a PROPOSAL requiring Core.
- Tests: vitest `*.test.ts` beside code; Playwright `tests/e2e/*.spec.ts` (desktop + iPhone 13) on `vite preview` :4173. `npm run verify` = mock → oxlint → server typecheck → vitest → build.
- Mock baseline: seed 42017 → graph SHA-256 `2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981`, 373 nodes. Mock text has **no story** (§11). Speakers are `SPK_n`, shown as "Nhân vật n+1" (`src/ui/speakerName.ts`).

## Narrative canon status (read before any story, psyche, theology or philosophy work)
- FACT · No approved narrative canon exists in the repository. The graph is mock data.
- WIP · `src/content/psyche.ts` (uncommitted Glass UI change) names a character **Eliora**, stats `fides` (Đức tin), `voluntas` (Ý chí), `memoria` (Ký ức), max 10, an item `brass-key` (Chìa khóa đồng: `held | left | spent`) and a memory `chapel`, mapped onto mock choice nodes `q0`, `q1`. Its own header calls this "the demo's working script until real content lands". Treat every name, number and item here as a **prototype, not canon**. Skills may use it as a worked example only when labeled PROTOTYPE.
- DESIGN · Title "ECCE HOMO" (John 19:5), visual direction "Fractured Faith" (P-004, pending_core), cathedral environment (P-005).
- UNKNOWN · Real cast, plot, timeline, endings, theology of the fictional institution, Eliora's history.

## Facts added during research (2026-12-19, each re-checked by the named researcher)
- FACT (A3, R13) · The graph is bundled into the hashed JS entry via `?raw` import (`src/main.tsx:11`); it is not fetched at runtime, so HTML/graph/engine cannot skew through an HTTP cache. Skew risk is old HTML → missing lazy chunk (e.g. `CathedralCanvas`).
- FACT (R13) · Saves from another graph are rejected by the `graphHash` check (`src/storage/codec.ts:66`, `:99`); the slot stays, marked invalid, with a "Tải bản lỗi" download.
- FACT (A3, R03) · `SavedRun.flags` is always `{}` (`src/app/persistence.ts:144`); psyche state is re-derived from saved decisions on restore, so a spent key cannot be duplicated by restore under current code. Psyche rules are not versioned: `contentVersion` is `mock-<seed>` and `graphHash` excludes `src/content/psyche.ts` (WIP), so editing the rules silently changes what old saves mean (PROPOSAL pending Core).
- FACT (A3, R09, R13) · Read history is stored by `nodeId` only in localStorage `eccehomo.read` (`src/contracts/preferences.ts:17-22`), not by `contentVersion/locale/nodeId/textHash` as §9/§10 design.
- FACT (R09) · Skip Read steps every 60 ms in code vs ≤10 lines/s in §9; choice stopping Auto/Skip is two settings (`autoAfterChoice`, `stopSkipAtChoices`) defaulting to stop; reading modes live in a closure, not XState.
- FACT (R10) · The `Cue` contract has only `{id, atMs, assetId}`; §12 fields (channel, durationMs, blocking, skip policy) are DESIGN. `media.json` is empty and the mock graph has no non-null asset.
- FACT (R15) · fast-check is a declared dependency but nothing imports it; `buildId` falls back to `dev` (`src/main.tsx:31`); `environment.spec.ts` skips without WebGL2.
- FACT (R07) · `S` is bound to Settings by default, while §8 says S toggles Skip Read; no `toHaveScreenshot` baseline exists in `tests/e2e/`.
- PROPOSAL (R14) · `CathedralCanvas.tsx:86` adds a `webglcontextlost` handler that is never removed; together with r3f's `forceContextLoss()` on unmount and `key={quality}` remounts this may store quality `off`. Hypothesis, not observed.

## Things that must never change as a side effect of a skill
Gameplay behavior, narrative content, art direction, `SaveV1` shape, user saves, the mock hash, dependencies, `.claude/settings.json`, hooks, CI.
