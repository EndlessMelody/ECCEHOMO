# Proposed CLAUDE.md routing block (PROPOSAL, not applied)

Writing this block into CLAUDE.md was blocked by the auto-mode permission classifier on 2026-12-19, so it is delivered as a patch. To apply it, Core appends the text between the fences to the end of `CLAUDE.md`. To remove it, delete the lines from `eh-skills:begin` to `eh-skills:end`. The native evaluation measured this text separately, by passing it with `--append-system-prompt` (label `acceptance-guidance`).

```markdown

<!-- eh-skills:begin (ECCEHOMO skill routing; catalog docs/skills/README.md; remove this block to disable) -->
## Skills (`.claude/skills/eh-*`)
Before editing, classify the task by intent, planned edit paths and the behavior it changes. Pick one primary `eh-*` skill and the fewest supporting ones, read their `SKILL.md`, and state the names with a one-line reason. If unsure, run `node tools/skills/route.mjs "<task>" --paths <files>`. A route is advice, not permission. A bare keyword (faith, key, save, scene, glass, cache) or an identifier such as `faithColor` is not a domain signal. Re-check the selection when the diff reaches a new module. If an expected skill did not load, open its `SKILL.md` by path. Never skip a skill's verification step silently. No `eh-*` skill applies to unrelated work. Skills never override the rules above.
<!-- eh-skills:end -->
```
