// Run: node --test .claude/skills/eh-story/scripts/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkBrief } from './check-scene-brief.mjs'

const asset = (name) => readFileSync(fileURLToPath(new URL(`../assets/${name}`, import.meta.url)), 'utf8')

const brief = ({ beat = '| 1 | pass | guard | show key | key seen | hand opens |', variants = 2, draft = '| L1 | NAR | Cửa đóng. |', extra = '' } = {}) => `
## 2. Beat sheet
| # | Want | Obstacle | Decision | Cost | Observable change |
|---|---|---|---|---|---|
${beat}

## 3. Says / believes / withholds
| Variant | Says | Believes (never on screen) | Withholds |
|---|---|---|---|
${Array.from({ length: variants }, (_, i) => `| V${i + 1} | a | b | c |`).join('\n')}

## 4. Draft lines
| Node | speaker | text |
|---|---|---|
${draft}
${extra}`

test('filled PROTOTYPE example passes', () => {
  const r = checkBrief(asset('scene-brief.prototype-example.md'))
  assert.deepEqual(r.errors, [])
  assert.equal(r.stats.variants, 3)
})

test('clean starter fails because it is unfilled', () => {
  const r = checkBrief(asset('scene-brief.starter.md'))
  assert.ok(r.errors.some((e) => e.startsWith('E2')))
})

test('minimal valid brief passes', () => {
  assert.deepEqual(checkBrief(brief()).errors, [])
})

test('missing beat sheet is E1', () => {
  assert.ok(checkBrief('## 3. Says / believes / withholds\n').errors.some((e) => e.startsWith('E1')))
})

test('bare none needs a reason unless the row is a merge', () => {
  assert.ok(checkBrief(brief({ beat: '| 1 | pass | none | x | y | z |' })).errors.some((e) => e.startsWith('E2')))
  assert.deepEqual(checkBrief(brief({ beat: '| 1 | (merge) | none | none | none: shared facts only | door shut |' })).errors, [])
  assert.deepEqual(checkBrief(brief({ beat: '| 1 | pass | guard | wait | none: she loses nothing yet | z |' })).errors, [])
})

test('one variant is not enough (E3)', () => {
  assert.ok(checkBrief(brief({ variants: 1 })).errors.some((e) => e.startsWith('E3')))
})

test('empty speaker is E4', () => {
  assert.ok(checkBrief(brief({ draft: '| L1 |  | Cửa đóng. |' })).errors.some((e) => e.startsWith('E4')))
})

test('narration exposition is a warning, not an error', () => {
  const r = checkBrief(brief({ draft: '| X1 | NAR | Eliora nhớ lại ngày ấy. |' }))
  assert.deepEqual(r.errors, [])
  assert.equal(r.warnings.length, 1)
})

test('CANON without an approving doc path is E5; with one it passes', () => {
  const row = (cite) => `\n## Register\n| ID | Fact | Label | Approved in |\n|---|---|---|---|\n| F-1 | x | CANON | ${cite} |\n`
  assert.ok(checkBrief(brief({ extra: row('none') })).errors.some((e) => e.startsWith('E5')))
  assert.deepEqual(checkBrief(brief({ extra: row('docs/canon/chapter-1.md') })).errors, [])
})
