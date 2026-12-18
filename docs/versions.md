# Resolved versions

Recorded at scaffold, 2026-12-17, on Windows 11. Exact pins live in `package.json` and `package-lock.json`; use `npm ci` after cloning.

| Tool | Version |
|---|---|
| Node | 24.22.3 (winget `OpenJS.NodeJS.24`; replaced 22.19.0) |
| npm | 11.6.0 |
| git | 2.51.0.windows.1 |
| create-vite | 9.4.1 (template `react-ts`) |

| Package | Version | Note |
|---|---|---|
| react / react-dom | 19.3.1 | |
| @astryxdesign/core, theme-neutral | 0.7.27 | beta; peer `@stylexjs/stylex ^0.19.0` |
| @stylexjs/stylex | 0.19.2 | |
| xstate / @xstate/react | 5.33.5 / 6.1.0 | |
| zod | 4.6.7 | |
| idb | 8.0.4 | |
| fastify / @fastify/static / @fastify/rate-limit | 5.12.10 / 11.0.0 / 11.3.0 | |
| better-sqlite3 | 13.2.0 | native binary loads on win-x64 (SQLite 3.54.1) |
| tsx | 4.23.16 | |
| vite / @vitejs/plugin-react | 8.4.4 / 6.3.1 | |
| typescript | 7.0.2 | template default |
| oxlint | 1.98.0 | template linter, used instead of ESLint for §5 boundaries |
| vitest / fast-check | 5.1.2 / 5.0.1 | |
| @playwright/test / @axe-core/playwright | 1.66.0 / 4.14.1 | browsers: chromium, webkit |
| concurrently | 10.1.0 | |
| @types/node | 24.19.5 | matches Node 24 |
| three / @types/three | 0.187.0 / 0.187.0 | P-005; lazy chunk only (`src/stage/cathedral`) |
| @react-three/fiber | 9.8.2 | P-005; peer react >=19 <19.4 |
| @react-three/drei | 10.7.9 | P-005; no loaders or remote presets are used |
| @react-three/postprocessing / postprocessing | 3.2.2 / 6.39.6 | P-005; postprocessing peer three < 0.188 |
| gsap | 3.15.1 | P-005; cinematic timelines only |

## Deviations from system-design §7
- The Vite 8 template ships **oxlint**, not ESLint. Import boundaries (§5) are enforced with oxlint's `no-restricted-imports`, `no-restricted-globals`, and `no-restricted-properties` overrides in `.oxlintrc.json`.
- Template dev deps (vite, typescript, oxlint, plugin-react) had `^`/`~` ranges; pinned to the installed versions for consistency with `save-exact`.
- Current Node LTS on winget is 26.x; Node 24 was installed explicitly via `OpenJS.NodeJS.24` to match §7.
- Added `src/contracts/graph.ts` (§7.3 schema + reachability checks) and its test so `check:server` and `vitest` have inputs.
