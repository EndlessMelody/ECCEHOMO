---
type: decisions
tags: [eccehomo, skills]
---

# Skill library decisions (D-S)

Deduplicated rationale for the `eh-*` skill library. These are tooling decisions inside the agent's authority (ADR-0001 lets Claude edit files on `feat/*`); none changes gameplay, canon, saves, dependencies or permissions. Core may REVISE or REJECT any of them.

## D-S01 · Claude Code paths instead of the kit's Codex paths (FACT-based)
- **What:** Skills live at `.claude/skills/eh-<topic>/SKILL.md`, role definitions at `.claude/agents/eh-*.md`, routing guidance in a delimited block of `CLAUDE.md`. The kit's `.agents/skills/`, `agents/openai.yaml`, `.codex/agents/*.toml` and `AGENTS.md` are not created.
- **Why:** The repository is operated with Claude Code (`CLAUDE.md`, `.claude/settings.json`, ADR-0001). Claude Code discovers project skills at `.claude/skills/<name>/SKILL.md` and subagents at `.claude/agents/<name>.md` (SRC-CC-01, SRC-CC-02). It reads `AGENTS.md` only when no `CLAUDE.md` exists (SRC-CC-05), so a second instruction file would be dead weight. Codex documentation was not verified in this run (UNKNOWN), so no Codex file is claimed to work.
- **Alternative:** Mirror every skill into `.agents/skills/` for Codex. Rejected for now: duplicated files drift, and nobody runs Codex on this repo today.
- **Revisit when:** Core adopts Codex; then add a generated mirror, not a hand copy.

## D-S02 · Frontmatter kept to `name`, `description`, `paths`
- **What:** Each SKILL.md uses `name` (= folder), `description` (≤ 900 chars, bilingual) and `paths` (globs relative to the repo root) where a skill has clear code ownership. No `allowed-tools`, no `context: fork`, no `model`.
- **Why:** `description` + `when_to_use` are truncated at 1,536 characters in the listing; unknown fields are ignored; `paths` is a documented glob trigger, though its activation details are thin (SRC-CC-01). `allowed-tools` would pre-approve tools while the skill is active, and a skill must never widen permissions (project rule).
- **Cost:** `paths` is under-documented, so native path activation is reported as UNKNOWN until the native eval shows it.

## D-S03 · Name collisions
- **What:** All names carry the `eh-` prefix. Reserved names (`synced`, `anthropic-skills*`) and the user-level skills (`find-skills`, `synced`) do not collide.
- **Why:** Personal skills (`~/.claude/skills`) shadow same-named project skills (SRC-CC-01). A prefixed name avoids silent shadowing.
- **Verification:** `node tools/skills/check.mjs` fails on a name that exists under `~/.claude/skills`.

## D-S04 · Role agents are read-only and cannot spawn
- **What:** `.claude/agents/eh-*.md` set `tools: Read, Grep, Glob` (plus `WebFetch, WebSearch` for librarian and researcher) and `disallowedTools: Agent, Edit, Write, Bash, PowerShell`.
- **Why:** There is no dedicated read-only mode; an allowlist is the documented way to restrict tools, and subagents may otherwise nest up to three levels (SRC-CC-02). The kit asks for no recursive spawning.
- **Cost:** A role cannot run `node tools/skills/route.mjs` itself; the lead runs scripts and passes the output.

## D-S05 · Two routing layers, measured separately
- **What:** (1) Native: descriptions and `paths` let Claude Code choose a skill on its own. (2) Repository guidance: the `CLAUDE.md` block tells agents to classify the task, consult `node tools/skills/route.mjs`, read the chosen SKILL.md and name it.
- **Why:** Auto-activation is model judgment with no documented guarantee (SRC-CC-01). A deterministic router gives an auditable fallback but proves nothing about native loading.
- **Verification:** Static results come from `tools/skills/eval/run-static.mjs`. Native results come from `tools/skills/eval/run-native.mjs`, which reads `Skill` tool_use events from `claude -p --output-format stream-json` (SRC-CC-03). The two are reported in separate files and never merged.

## D-S06 · Research agents wrote their own skill drafts
- **What:** The kit makes the director the sole integration writer. In this run each topic researcher wrote the drafts in its own folder (`.claude/skills/eh-<topic>/`, `docs/skills/research/R<nn>-*`), and the director integrated them (routing, catalog, sources, CLAUDE.md block, checks) and reviewed them.
- **Why:** Fifteen full drafts would not fit one context. Folder ownership kept the writers from overlapping.
- **Cost:** A worker's draft could carry an unsupported claim. The A2 source audit and the cross-reviews exist to catch that; the gaps they find are listed in the report.

## D-S07 · Interrupted run
- **FACT:** On 2026-12-18 every research agent stopped mid-task on an account usage limit (HTTP 429). They were resumed with their transcripts intact once the limit reset. `docs/skills/manifest.json` records phase status so later sessions can resume.

## D-S08 · CLAUDE.md routing block delivered as a patch
- **FACT:** Appending the delimited routing block to `CLAUDE.md` was denied by the session's auto-mode permission classifier on 2026-12-19. The agent did not retry it another way.
- **What:** The block lives in [claude-md-routing-block.md](claude-md-routing-block.md) as a PROPOSAL for Core to apply. Until Core applies it, repository-guidance routing is **pending**: future sessions see only the native descriptions.
- **Verification:** The guidance text was measured separately. The native runner passed it with `--append-system-prompt` (label `acceptance-guidance`), and `CLAUDE.md` was never modified. This measures the text, not its placement in `CLAUDE.md`.

## D-S09 · How native skill loads are observed
- **FACT (observed with client 2.1.352):** A model-chosen load appears as an assistant `tool_use` named `Skill`. Every load, explicit ones included, is followed by a user message starting `Base directory for this skill: …/.claude/skills/<name>`, sometimes preceded by `Launching skill: <name>`.
- **What:** `tools/skills/eval/run-native.mjs` counts both signals. A session that ends in an API error with no tool use is recorded as NOT_RUN, never as "no skill".
- **Why:** The first guidance run and the first explicit-control run hit the account usage limit. Their sessions emitted 4 events and no tool calls, and the old runner counted them as "no skill". Those folders are kept as `*-INVALID-usage-limit` and excluded from every reported number.

## Sources for D-S01…D-S05 (Claude Code docs, accessed 2026-12-18; verified by a docs subagent against client 2.1.352)
- SRC-CC-01 https://code.claude.com/docs/en/skills.md: discovery, precedence, frontmatter, 1,536-char listing limit, `paths`, progressive disclosure.
- SRC-CC-02 https://code.claude.com/docs/en/sub-agents.md: agent frontmatter, `tools`/`disallowedTools`, nesting depth.
- SRC-CC-03 https://code.claude.com/docs/en/headless.md: `-p`, stream-json `tool_use` blocks, `/skill` in print mode, `--bare` skips skills.
- SRC-CC-04 https://code.claude.com/docs/en/cli-reference.md: `--max-turns`, `--setting-sources`, `--no-session-persistence`, `--model`.
- SRC-CC-05 https://code.claude.com/docs/en/memory.md: CLAUDE.md location, the under-200-lines guidance, AGENTS.md fallback, `.claude/rules/`.
