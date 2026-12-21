// Run: node --test .claude/skills/eh-backend/scripts/check-api-contract.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { checkContract } from './check-api-contract.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const asset = (f) => join(here, '..', 'assets', f)
const read = (f) => readFileSync(asset(f), 'utf8')

test('filled completions contract passes', () => {
  assert.deepEqual(checkContract(read('api-contract-completions.md')), [])
})

test('save-sync PROPOSAL contract passes', () => {
  assert.deepEqual(checkContract(read('api-contract-save-sync-PROPOSAL.md')), [])
})

test('a non-§14 route without PROPOSAL status fails', () => {
  const text = read('api-contract-save-sync-PROPOSAL.md').replace(/^Status:.*$/m, 'Status: DESIGN')
  assert.ok(checkContract(text).some((e) => e.includes('must say PROPOSAL')))
})

test('a missing heading fails', () => {
  const text = read('api-contract-completions.md').replace('## Idempotency\n', '## Idem\n')
  assert.ok(checkContract(text).some((e) => e.includes('"## Idempotency"')))
})

test('a 429 row without Retry-After fails', () => {
  const text = read('api-contract-completions.md').replace(/^\| 429 .*$/m, '| 429 | Rate limit hit | `rate-limited` | try again | yes |')
  assert.ok(checkContract(text).some((e) => e.startsWith('429')))
})

test('the clean starter is not a finished contract (placeholder rows fail)', () => {
  assert.ok(checkContract(read('api-contract-starter.md')).length > 0)
})

test('CLI exits 0 on pass, 1 on fail, 2 on usage', () => {
  const cli = join(here, 'check-api-contract.mjs')
  assert.match(execFileSync(process.execPath, [cli, asset('api-contract-completions.md')], { encoding: 'utf8' }), /^OK /)
  const code = (args) => { try { execFileSync(process.execPath, [cli, ...args], { stdio: 'pipe' }); return 0 } catch (e) { return e.status } }
  assert.equal(code([asset('api-contract-starter.md')]), 1)
  assert.equal(code([]), 2)
})
