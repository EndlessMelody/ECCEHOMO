// node --test .claude/skills/eh-a11y-i18n/scripts/grapheme-check.test.mjs   (Node 24, no dependencies)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { check, decodeEscapes, graphemeRevealSteps, splittingSteps } from './grapheme-check.mjs'

const script = fileURLToPath(new URL('./grapheme-check.mjs', import.meta.url))
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })

test('NFC "nguyện" is 6 code units and 6 graphemes: code-unit stepping happens to be safe', () => {
  const r = check('nguy\u1EC7n')
  assert.equal(r.isNFC, true)
  assert.equal(r.utf16Length, 6)
  assert.equal(r.graphemeCount, 6)
  assert.equal(r.nfdLength, 8) // ệ = e + U+0323 + U+0302 in NFD (dot below sorts first, ccc 220 < 230)
  assert.equal(r.noCodeUnitSplit, true)
})

test('NFD "nguyện" keeps 6 graphemes but code-unit stepping would show a bare e and a half-stacked mark', () => {
  const r = check('nguy\u1EC7n', { form: 'NFD' })
  assert.equal(r.isNFD, true)
  assert.equal(r.utf16Length, 8)
  assert.equal(r.graphemeCount, 6)
  assert.deepEqual(r.splittingSteps.map((s) => s.k), [5, 6])
  assert.equal(r.splittingSteps[0].prefix, 'nguye')
})

test('"tưởng" NFC vs NFD: ở decomposes to o + horn + hook above, still one grapheme', () => {
  const nfc = check('t\u01B0\u1EDFng')
  assert.equal(nfc.noCodeUnitSplit, true)
  assert.equal(nfc.nfdLength, 8)
  const nfd = check('t\u01B0\u1EDFng', { form: 'NFD' })
  assert.equal(nfd.graphemeCount, 5)
  assert.equal(nfd.noCodeUnitSplit, false)
  assert.deepEqual(nfd.splittingSteps.map((s) => s.k), [2, 4, 5])
})

test('marks typed in non-canonical order normalize to the same NFC character', () => {
  assert.equal('e\u0302\u0323'.normalize('NFC'), '\u1EC7')
  assert.equal('e\u0323\u0302'.normalize('NFC'), '\u1EC7')
  assert.notEqual('e\u0302\u0323', 'e\u0323\u0302') // raw strings differ: compare only after normalize
})

test('stacked combining marks with no precomposed form stay one grapheme and fail code-unit stepping', () => {
  const stacked = 'a\u0306\u0301\u0323' // a + breve + acute + dot below: NFC gives ặ + U+0301, still one cluster
  const r = check(stacked)
  assert.equal(r.graphemeCount, 1)
  assert.equal(r.nfcGraphemeCount, 1)
  assert.equal(r.noCodeUnitSplit, false)
  assert.deepEqual(splittingSteps(stacked), [1, 2, 3])
  assert.equal(r.contentOk, false) // NFC leaves U+0301 on ặ: no such Vietnamese letter
  assert.equal(r.exitCode, 3)
})

test('grapheme reveal steps are exactly the prefixes on cluster ends and never split', () => {
  const nfd = 'nguy\u1EC7n'.normalize('NFD')
  const steps = graphemeRevealSteps(nfd)
  assert.equal(steps.length, 6)
  assert.equal(steps[4], 'nguy' + 'e\u0323\u0302')
  for (const prefix of steps) assert.equal(splittingSteps(nfd).includes(prefix.length), false)
})

test('a long Vietnamese name with an emoji-free surrogate-free NFC form passes; adding an emoji ZWJ sequence fails', () => {
  assert.equal(check('Nguyễn Thị Phương Thảo Hoàng Ngọc Trường').exitCode, 0)
  assert.equal(check('Trường 👩🏽‍🚀').exitCode, 1)
})

test('decodeEscapes turns \\u escapes into code points so NFD can be typed in a Windows shell', () => {
  assert.equal(decodeEscapes('e\\u0323\\u0302'), 'e\u0323\u0302')
  assert.equal(decodeEscapes('\\u{1F469}'), '\u{1F469}')
})

test('CLI: exit 0 for NFC "nguyện", exit 1 for its NFD form, exit 2 on bad usage', () => {
  const ok = run('nguyện')
  assert.equal(ok.status, 0, ok.stderr)
  assert.match(ok.stdout, /no code-unit split/)
  assert.doesNotMatch(ok.stdout, /PASS/)
  const bad = run('--form=NFD', 'nguyện')
  assert.equal(bad.status, 1)
  assert.match(bad.stdout, /REVEAL SPLIT : 2 UTF-16 reveal step/)
  assert.equal(run('--form=NFKC', 'x').status, 2)
})

test('CLI: --json output parses and agrees with check()', () => {
  const out = run('--json', 'tu\\u031B\\u0309o\\u031Bng')
  assert.equal(out.status, 1)
  const parsed = JSON.parse(out.stdout)
  assert.equal(parsed.isNFC, false)
  assert.equal(parsed.graphemeCount, check(decodeEscapes('tu\\u031B\\u0309o\\u031Bng')).graphemeCount)
})

test('content: "sô´" with a spacing acute is wrong text, exit 3 (not a font or reveal fault)', () => {
  for (const spacing of ['\u00B4', '\u02CA', '\u02CB', '\u02DC', '\u0060']) {
    const r = check('s\u00F4' + spacing)
    assert.equal(r.contentOk, false, spacing)
    assert.equal(r.contentIssues[0].kind, 'spacing-diacritic')
    assert.equal(r.exitCode, 3)
  }
  assert.equal(check('s\u1ED1').exitCode, 0) // NFC số
})

test('content: same-class marks keep their order, so o+acute+circumflex never becomes ố', () => {
  assert.equal('o\u0302\u0301'.normalize('NFC'), '\u1ED1')
  assert.equal('o\u0301\u0302'.normalize('NFC'), '\u00F3\u0302') // both ccc 230: no reordering
  const wrong = check('so\u0301\u0302')
  assert.equal(wrong.contentIssues[0].kind, 'mark-left-after-NFC')
  assert.equal(wrong.exitCode, 3)
  assert.equal(check('so\u0302\u0301').exitCode, 1) // correct NFD số: only the reveal warning
})

test('CLI: exit 3 for "sô´" and the report never prints PASS', () => {
  const out = run('s\\u00f4\\u00b4')
  assert.equal(out.status, 3)
  assert.match(out.stdout, /CONTENT ISSUE/)
  assert.doesNotMatch(out.stdout, /PASS/)
})
