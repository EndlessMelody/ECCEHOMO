# Decision log (Core)

Core records decisions here (§3). An unticked box means not approved. Proposals under discussion live in `../proposals/` as `P-xxx.yaml` using the §3 contract.

## Core decision sheet (§16)
- [ ] D-01 · Core keeps sole edit/merge/release rights; advisors only propose. **Amended by ADR-0001 (pending): Claude Code may edit and commit on feature branches.**
- [ ] D-02 · One repo, React 19 + Astryx + TypeScript + Vite, UI through adapters.
- [ ] D-03 · XState for the session, pure reducer for game rules, idb for saves.
- [ ] D-04 · Seed-42017 fixture for CI, 300 lines per route, 12 choices.
- [ ] D-05 · DOM, NullStage, and SilentAudio. No GPU renderer in the bundle yet.
- [ ] D-06 · PWA on or off after update and rollback testing.
- [ ] D-07 · API local only, telemetry off by default. Separate decision before collecting metrics.
- [ ] D-08 · First-run median 45–60 min; same-route replay at least 50% shorter.
- [ ] D-09 · Confirm target devices, download budget, and pre-launch checklist.

## Records
| ID | Title | Status |
|---|---|---|
| ADR-0001 | Claude Code as a write-capable assistant under Core | pending_core |
