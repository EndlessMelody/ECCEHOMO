// PreToolUse hook (ADR-0001): Claude may commit only on feature branches.
// Blocks `git commit` / `git merge` / `git cherry-pick` / `git revert` / `git rebase`
// when the target repo's current branch is main or master.
// Exit 2 = block the tool call and show stderr to Claude.
import { execFileSync } from 'node:child_process'

const PROTECTED = new Set(['main', 'master'])
const WRITES_HISTORY = /\bgit\b(?:\s+-C\s+("[^"]+"|'[^']+'|\S+))?(?:\s+-c\s+\S+)*\s+(commit|merge|cherry-pick|revert|rebase|am)\b/g

let raw = ''
for await (const chunk of process.stdin) raw += chunk

let input
try { input = JSON.parse(raw) } catch { process.exit(0) }

const command = String(input?.tool_input?.command ?? '')
const cwd = input?.cwd || process.cwd()

for (const match of command.matchAll(WRITES_HISTORY)) {
  const dir = match[1] ? match[1].replace(/^["']|["']$/g, '') : cwd
  let branch = ''
  try {
    branch = execFileSync('git', ['symbolic-ref', '--short', 'HEAD'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    continue // not a repo or detached HEAD: let git itself decide
  }
  if (PROTECTED.has(branch)) {
    process.stderr.write(
      `Blocked by .claude/hooks/guard-branch.mjs: "git ${match[2]}" on protected branch "${branch}". ` +
      `Per ADR-0001 Claude only writes history on feat/* or fix/* branches; Core merges into main. ` +
      `Create or switch to a feature branch first (git switch -c feat/<topic>).\n`
    )
    process.exit(2)
  }
}
process.exit(0)
