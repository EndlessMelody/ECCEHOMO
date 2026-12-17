# ADR-0001 · Claude Code as a write-capable assistant under Core

- **Status:** pending_core (draft written by Claude Code on 2026-12-17; Core to ACCEPT / REVISE / REJECT)
- **Owner:** Melody (Core)
- **Amends:** system-design §1 "Nguyên tắc cứng" and decision D-01

## Context
§1 of the design says only Core edits code, applies patches, installs dependencies, commits, merges, and releases. Advisors (A01–A10) only answer in chat. During workspace setup Core chose to let Claude Code in this repo act as a **full assistant**, so routine edits and test runs are not bottlenecked on Core's hands, while Core keeps every decision that affects shared history, users, or money.

## Decision
Claude Code running in this repo **may**:
- edit files in the working tree (except the protected paths below);
- run npm scripts, vitest, Playwright tests, oxlint, tsc, and read-only git commands;
- create local branches and commit on `feat/*` or `fix/*` branches.

Claude Code **must not** (enforced, not just written down):
| Action | Enforcement |
|---|---|
| Commit, merge, rebase, cherry-pick, or revert on `main`/`master` | `.claude/hooks/guard-branch.mjs` (PreToolUse, exit 2) |
| `git push`, add or change remotes, `gh pr create/merge`, `gh release/workflow/secret/repo/api` | `deny` in `.claude/settings.json` |
| Deploy (`vercel`, Vercel MCP) or send mail (Gmail MCP) | `deny` on both MCP servers and the CLI |
| Read or edit `.env*` secrets, `var/`, `*.sqlite`, `~/.ssh` | `deny` Read/Edit rules |
| Change its own permissions or hooks | `deny` Edit/Write on `.claude/settings.json` and `.claude/hooks/**` |

These always **ask Core first**: `npm install/uninstall/update`, `npx playwright install`, `git merge/rebase/reset/checkout/clean/tag`, and edits to `docs/decisions/**` or `docs/system-design.md`.

Unchanged from §1: Core alone ACCEPTs proposals and ADRs, merges into `main`, pushes, configures GitHub rulesets and CI, holds secrets, and triggers releases (`RELEASE <sha> <digest> <env>`). Advisor sessions (A01–A10) stay read-only as §1–2 describe.

## Consequences
- Faster iteration: Claude can implement an ACCEPTed proposal end to end on a branch and leave it for Core to review with `git diff main...feat/x`.
- Core review stays the gate: nothing reaches `main` or any remote without Core.
- Limits of enforcement: permission rules match command prefixes. A command that reads a secret indirectly (e.g. a script that prints `.env`) is not caught by Read rules. Core keeps real secrets out of this machine's repo checkout where possible and relies on GitHub branch protection (§1.4) as the second line.
- User-level `~/.claude/settings.json` allows `git push *` globally. The project `deny` overrides it inside this repo only.

## Tests / verification
- `git commit` on `main` → blocked by hook; on `feat/runtime-sandbox` → allowed.
- `git push` → denied. `npm install x` → prompts. Reading `.env` → denied.
- Vercel and Gmail tools unavailable in sessions started in this repo.

## Review when
- A second human developer joins (switch to CODEOWNERS + required reviews, §1.4).
- Any release pipeline is automated.
- Claude Code permission or hook semantics change in a new version.
