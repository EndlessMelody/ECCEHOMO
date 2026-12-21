---
type: index
tags: [eccehomo, skills]
---

# ECCEHOMO skill library (`eh-*`)

Fifteen repository-local Claude Code skills in `.claude/skills/eh-*/`. Each one teaches a reusable procedure: what to check, which repository anchors to read, which artifact to produce and how to verify it. They are advisory. A skill never grants permission, and never overrides [CLAUDE.md](../../CLAUDE.md), ADR-0001 or Core's decisions.

- Canonical facts every skill relies on: [shared/project-facts.md](shared/project-facts.md). Read it first: no narrative canon exists yet, the Psyche script is a PROTOTYPE, and `server/` does not exist.
- Evidence labels and the decision-record format: [shared/decision-record.md](shared/decision-record.md)
- Routing rules: [routing.json](routing.json) · Shared artifacts: [artifacts.json](artifacts.json) · Sources: [sources.json](sources.json) · Decisions: [decisions.md](decisions.md)
- Research reports: [research/](research/) · Reviews: [reviews/](reviews/) · Resume state: [manifest.json](manifest.json)

## How a skill gets used
1. **Native (Claude Code).** Claude reads each skill's `description` and may load the skill by itself through the Skill tool. Activation is the model's judgment; it is not guaranteed (decisions D-S05).
2. **Explicit.** Type `/eh-theology …` (or ask "use eh-theology"). This always loads it.
3. **Repository guidance.** The routing block in `CLAUDE.md` tells agents to classify the task. When the task is ambiguous, it tells them to ask the static router:
   ```
   node tools/skills/route.mjs "Ngăn bản deploy mới đọc nhầm graph cũ từ cache" --paths src/main.tsx
   node tools/skills/route.mjs "recolor the faith meter" --json
   ```
   The router is deterministic and offline. Its answer is advice, not proof of native loading.

## Catalog by family

| Family | Skill | Use when | Native artifact (owner of shared artifact) | Main anchors | Status |
|---|---|---|---|---|---|
| Narrative | [eh-story](../../.claude/skills/eh-story/SKILL.md) | writing or revising a scene, beats, voice, subtext, withheld memory | scene brief, beat sheet, voice samples; **#1 story bible** | `src/contracts/graph.ts`, `src/content/psyche.ts` (PROTOTYPE) | researched, peer-reviewed |
| Narrative | [eh-continuity](../../.claude/skills/eh-continuity/SKILL.md) | a merge or join line, callbacks, who-knows-what, plot holes | **#2 continuity ledger**, knowledge matrix; `check-ledger.mjs` | `src/engine/reduce.ts`, `src/app/psyche.ts` | researched, peer-reviewed |
| Systems | [eh-psyche](../../.claude/skills/eh-psyche/SKILL.md) | stats fides/voluntas/memoria, items (brass key), memories, restore invariants | stat glossary, transition table, item ledger; `audit-psyche.mjs` | `src/content/psyche.ts`, `src/app/psyche.ts` (WIP) | researched, peer-reviewed |
| Systems | [eh-game-theory](../../.claude/skills/eh-game-theory/SKILL.md) | dominance, incentives, replay exploits, player archetypes | **#3 decision model**; `dominance-audit.mjs` | psyche rules, choice nodes | researched, peer-reviewed |
| Meaning | [eh-theology](../../.claude/skills/eh-theology/SKILL.md) | scripture (John 19), doctrine, liturgy, sacred motifs, collective-blame risk | **#4 theology/philosophy dossier**, tradition matrix, motif register | title, P-004, P-005 | researched, peer-reviewed |
| Meaning | [eh-existential](../../.claude/skills/eh-existential/SKILL.md) | freedom, bad faith, obedience as excuse, commitment, the absurd | argument map, counterreading, dossier philosophy columns | `voluntas`/`fides` (PROTOTYPE) | researched, peer-reviewed |
| Interface | [eh-vn-ui](../../.claude/skills/eh-vn-ui/SKILL.md) | Lobby/Title hierarchy, HUD, icon disclosure, glass, dialogs, press→command | **#5 UI state matrix** + capture protocol; `check-capture-manifest.mjs` | `src/ui/**` | researched, peer-reviewed |
| Interface | [eh-a11y-i18n](../../.claude/skills/eh-a11y-i18n/SKILL.md) | Vietnamese graphemes/diacritics, focus, zoom/reflow, screen reader, reduced motion | grapheme samples, focus order, a11y evidence; `grapheme-check.mjs` | `src/app/readingTiming.ts`, `src/ui/ReadingLine.tsx` | researched, peer-reviewed |
| Engine | [eh-runtime](../../.claude/skills/eh-runtime/SKILL.md) | Auto/Skip/reveal timing, stamps and epochs, stale input, pause/resume | transition matrix, command trace, fake-clock tests | `src/engine/**`, `src/app/readingController.ts` | researched, peer-reviewed |
| Engine | [eh-media](../../.claude/skills/eh-media/SKILL.md) | voice/BGM/video/caption cues across Load, null assets, autoplay | cue sheet, lifetime diagram, media ledger; `check-media.mjs` | `src/app/mediaEffects.ts`, `src/adapters/nullMedia.ts` | researched, peer-reviewed |
| Data | [eh-backend](../../.claude/skills/eh-backend/SKILL.md) | Fastify routes per §14 (DESIGN only), idempotency, errors, logging | API contract, error catalogue, inject tests; `check-api-contract.mjs` | `docs/system-design.md` §14 | researched, peer-reviewed |
| Data | [eh-persistence](../../.claude/skills/eh-persistence/SKILL.md) | IndexedDB/SaveV1, migrations, two tabs, quota, recovery | **#6 API and persistence contract**, schema map, recovery matrix; `triage-save.mjs` | `src/storage/**`, `src/contracts/save.ts` | researched, peer-reviewed |
| Delivery | [eh-cache](../../.claude/skills/eh-cache/SKILL.md) | stale HTML/graph/chunks after deploy, Cache-Control, SW proposals | **#7 caching matrix**, invalidation plan; `audit-dist.mjs` | `index.html`, `vite.config.ts`, `src/main.tsx` | researched, peer-reviewed |
| Delivery | [eh-performance](../../.claude/skills/eh-performance/SKILL.md) | draw calls, frame time, blur cost, covered/idle scenes, leaks | **#8 performance report**; `frame-stats.mjs` | `src/stage/cathedral/**` | researched, peer-reviewed |
| Quality | [eh-verification](../../.claude/skills/eh-verification/SKILL.md) | regression scenarios, repro scripts, evidence manifests | verification pack; **#9 narrative event trace**; `check-evidence.mjs` | `tests/e2e/**`, `playwright.config.ts` | researched, peer-reviewed |

"Peer-reviewed" means a second researcher wrote an adversarial review in [reviews/](reviews/). See the final report for which findings were fixed.

## Role agents (`.claude/agents/`)
Read-only, they cannot spawn further agents, and none has Bash or edit tools (D-S04): `eh-taxonomy-editor` (A1), `eh-research-librarian` (A2), `eh-integration-architect` (A3), `eh-evaluation-lead` (A4), `eh-topic-researcher` (one instance per topic). A role coordinates work; a skill teaches a procedure.

## Maintenance
| Task | Command |
|---|---|
| Structural check (names, frontmatter, links, routing, artifacts, sources, frozen kit) | `node tools/skills/check.mjs --run-script-tests` |
| Rebuild the source index after editing `research/R??-sources.json` | `node tools/skills/build-sources.mjs` (idempotence check: `--check`) |
| Static routing evaluation | `node tools/skills/eval/run-static.mjs tools/skills/eval/<cases>.json <label>` |
| Native routing evaluation (spends API usage) | `CLAUDE_BIN=<claude.exe> node tools/skills/eval/run-native.mjs tools/skills/eval/<cases>.json <label>`, then `node tools/skills/eval/score-routing.mjs tools/skills/eval/results/native-<label>/observed.json tools/skills/eval/<cases>.json` |
| One script's tests | `node --test .claude/skills/<skill>/scripts/<name>.test.mjs` (on Node 24, pass a file, not a directory) |

**Refresh when canon or versions change.** Each skill's `references/rationale.md` lists "Revisit when" triggers, and `reviews/A3-integration.md` §4 lists file→skill invalidation rules.
- Canon approved by Core: update [shared/project-facts.md](shared/project-facts.md), then the story bible and continuity ledger, and re-run eh-theology/eh-existential on affected scenes.
- `package.json` versions change: re-verify the sources tied to that library (`sources.json` → `reviewTrigger`).
- Every refresh: re-run `check.mjs` and both evaluations, and append the results to the report. Never edit the frozen case files (`routing-cases.json` and the hashes in `manifest.json`). Add a new held-out file instead, written by someone who has not seen `routing.json`.

**Removal that preserves user work.** Delete `.claude/skills/eh-*`, `.claude/agents/eh-*.md`, `docs/skills/`, `tools/skills/`, and the block between `<!-- eh-skills:begin -->` and `<!-- eh-skills:end -->` in `CLAUDE.md`. None of these is imported by app code, tests, the build or CI, so `npm run verify` is unaffected. Check with `git status` that only those paths changed.
