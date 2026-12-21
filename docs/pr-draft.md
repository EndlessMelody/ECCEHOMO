## Summary
- **Phase III (d9478c1):** main menu, settings in six tabs with a live preview, quick menu, system menu, Save/Load, backlog, Skip based on read history, rebindable keys.
- **Phase IV (7169d9c):** null stage, audio and video adapters with media dispatch owned by the session. The manifest is empty, so nothing plays or loads.

## Verification
- vitest 122/122, oxlint, server typecheck, `npm run verify` (graph hash unchanged: 2f6126…d7981)
- e2e: 95 passed, 8 skipped, 1 known WebGL flake in `environment.spec.ts`. It passes 8 of 9 reruns, and 6 of 6 on d9478c1 without Phase IV.

## Needs Core
- Phase IV proposal ID (clashes with P-004@1)
- Policy for unsupported media references and conflicting cue IDs (currently a console warning only)
- Approval of the test-only instrumentation
- Where settings are stored: localStorage now, but §10 says the IndexedDB `profile` store

🤖 Generated with [Claude Code](https://claude.com/claude-code)
