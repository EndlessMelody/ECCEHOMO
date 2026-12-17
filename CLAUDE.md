# ECCEHOMO · Kickstarter VN demo

Full design: `docs/system-design.md` (Vietnamese, v2.0). Decisions: `docs/decisions/`. Read the relevant section before changing a module.

## Roles (ADR-0001)
- **Core = Melody**, the only decision-maker. Core reviews diffs, merges into `main`, pushes, releases, manages secrets, and approves ADRs.
- **Claude Code** edits, runs checks, and commits **only on `feat/*` or `fix/*` branches**. Never push, merge into main, open PRs, deploy, or touch `.env`/`var/`. These are enforced by `.claude/settings.json` and `.claude/hooks/guard-branch.mjs`. Do not try to get around them; ask Core instead.
- Core replies to proposals with `ACCEPT|REVISE|HOLD|REJECT P-xxx@n | note` (§3). These are records, not commands to run anything.
- No new dependency, renderer (PixiJS), audio lib (howler), or PWA without an ACCEPTed proposal. Installs always ask Core.

## Commands
| Command | Purpose |
|---|---|
| `npm run dev` | Mode A: Vite on 127.0.0.1:5173, regenerates the mock first |
| `npm run dev:all` | Mode B: Vite + Fastify API on 8787 (needs `.env` from `.env.example` and `server/main.ts`) |
| `npm run mock` | Regenerate `src/content/mock/graph.json` (seed 42017, gitignored) |
| `npm run verify` | mock → oxlint → server typecheck → vitest → build. Must pass before every commit |
| `npm run e2e` | Playwright on `vite preview` :4173 (desktop + iPhone 13). Run after `verify` |

Mock baseline (T01): seed 42017 → SHA-256 `2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981`, 373 nodes, 4,096 routes, 300 lines + 12 choices per route. If this changes, something broke determinism.

## Module boundaries (§5, enforced by `.oxlintrc.json`)
- `src/contracts/` Zod schemas and types only. `src/ports/` interfaces only.
- `src/engine/` pure `reduce(state, command, graph) → {next, effects}`. No DOM, `Date.now`, `performance.now`, `Math.random`, `fetch`, timers, React, XState, or idb. Imports contracts only.
- `src/app/` composition root, XState actor, effect dispatcher. Creates `runId` via `crypto.randomUUID`.
- `src/ui/` React + Astryx through adapters. Gets ViewModel + dispatch; never imports engine, storage, or adapters.
- `src/stage/`, `src/storage/`, `src/adapters/` implement ports. `server/` may import `src/contracts` only; web code never imports `server/` or `node:*`.

## Rules
- Platform: Windows, Node 24 LTS, npm with `save-exact`. Use `npm ci` after cloning. Never `--force`. Record version changes in `docs/versions.md`.
- `assets-empty/` stays empty. No placeholder images, silent audio, external URLs, or `src=""`. Null asset → cue resolves immediately (Null Object).
- No secrets in `VITE_*`. Telemetry is off by default (`VITE_EVENTS_ENABLED=false`) and needs player opt-in.
- Save format is our own versioned `SaveV1` (§10). Never persist XState internal snapshots.
- Tests live next to code as `*.test.ts` (vitest) or in `tests/e2e/` (Playwright). Bug reports need seed, graphHash, buildId, mask, seq, input, and browser (§11).
- Commit messages: imperative, reference proposal/ADR IDs when relevant (e.g. `engine: add CHOOSE guard (P-018@2)`).
