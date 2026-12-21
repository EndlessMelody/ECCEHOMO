// node --test .claude/skills/eh-cache/scripts/audit-dist.test.mjs
// Builds throwaway fixtures in the OS temp folder; never touches the repository's dist/.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { auditFiles, auditPolicy, HASHED, localPath } from './audit-dist.mjs'

const SCRIPT = fileURLToPath(new URL('./audit-dist.mjs', import.meta.url))
function fixture(files) {
  const dir = mkdtempSync(join(tmpdir(), 'eh-cache-'))
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true })
    writeFileSync(join(dir, name), body)
  }
  return dir
}
const byId = (checks) => Object.fromEntries(checks.map((c) => [c.id, c]))
const good = {
  'index.html': '<script type="module" crossorigin src="/assets/index-s_yWBwvR.js"></script><link rel="stylesheet" href="/assets/index-D3B1ArqO.css">',
  'assets/index-s_yWBwvR.js': 'const d=["assets/CathedralCanvas-Dv4B-aL0.js"];import("./CathedralCanvas-Dv4B-aL0.js")',
  'assets/CathedralCanvas-Dv4B-aL0.js': 'export {}',
  'assets/index-D3B1ArqO.css': 'body{font:url(/assets/figtree-latin-400-normal-g7Dtegnw.woff2)}',
  'assets/figtree-latin-400-normal-g7Dtegnw.woff2': 'x',
}
const okPolicy = [
  { match: '/index.html', cacheControl: 'no-cache' },
  { match: '/assets/*', cacheControl: 'public, max-age=31536000, immutable' },
  { match: '/api/*', cacheControl: 'private, no-store' },
  { match: '/assets/<missing>', status: 404, cacheControl: 'no-store', contentType: 'text/plain' },
]
const withFixture = (t, files) => { const d = fixture(files); t.after(() => rmSync(d, { recursive: true, force: true })); return d }

test('hash heuristic accepts Vite names and rejects plain words', () => {
  assert.ok(HASHED.test('assets/CathedralCanvas-Dv4B-aL0.js'))
  assert.equal(byId(auditFiles(fixture({ 'assets/stained-material.js': '' }))).C3.status, 'FAIL') // R14 E3
})

test('a consistent build passes C1..C4', (t) => {
  const dir = withFixture(t, good)
  for (const c of auditFiles(dir).filter((c) => c.id !== 'C5')) assert.equal(c.status, 'PASS', `${c.id} ${c.detail}`)
})

test('C1: HTML points at a deleted entry chunk (absolute, ./ relative, sub-path base)', (t) => {
  const { 'assets/index-s_yWBwvR.js': _gone, ...rest } = good
  for (const html of ['src="/assets/index-s_yWBwvR.js"', 'src="./assets/index-s_yWBwvR.js"', 'src="/game/assets/index-s_yWBwvR.js"']) {
    const dir = withFixture(t, { ...rest, 'index.html': `<script type="module" ${html}></script>` })
    assert.deepEqual(byId(auditFiles(dir)).C1.detail, ['assets/index-s_yWBwvR.js'], html) // R14 E1
  }
})

test('C1: a module script with no resolvable local reference fails', (t) => {
  const dir = withFixture(t, { 'index.html': '<script type="module">import "x"</script>' })
  assert.equal(byId(auditFiles(dir)).C1.status, 'FAIL')
})

test('C2: missing chunk via relative import() or via assets/ list fails', (t) => {
  const dir = withFixture(t, { ...good, 'assets/index-s_yWBwvR.js': 'import("./CathedralCanvas-ZZZZZZZZ.js")' })
  assert.deepEqual(byId(auditFiles(dir)).C2.detail, ['assets/index-s_yWBwvR.js -> assets/CathedralCanvas-ZZZZZZZZ.js']) // R14 E5
})

test('C3 uses .vite/manifest.json as authority when present', (t) => {
  const dir = withFixture(t, { ...good, 'assets/lowercase-abcdefgh.js': '', '.vite/manifest.json': JSON.stringify({ 'src/main.tsx': { file: 'assets/index-s_yWBwvR.js', css: ['assets/index-D3B1ArqO.css'], assets: ['assets/figtree-latin-400-normal-g7Dtegnw.woff2'] }, 'c': { file: 'assets/CathedralCanvas-Dv4B-aL0.js' } }) })
  const c3 = byId(auditFiles(dir)).C3
  assert.equal(c3.basis, 'manifest')
  assert.deepEqual(c3.detail, ['assets/lowercase-abcdefgh.js'])
})

test('C4: sw.js, optional-chained and bracket register calls all fail', (t) => {
  for (const extra of [{ 'sw.js': '' }, { 'assets/a-AAAA1111.js': 'navigator.serviceWorker?.register("/sw.js")' }, { 'assets/a-AAAA1111.js': 'navigator.serviceWorker["register"]("/sw.js")' }]) {
    assert.equal(byId(auditFiles(withFixture(t, { ...good, ...extra }))).C4.status, 'FAIL', JSON.stringify(extra)) // R14 E4
  }
})

test('C5: source newer than dist is stale (FAIL, or WARN with allowStale); no source → WARN', (t) => {
  const dist = withFixture(t, good)
  const src = withFixture(t, { 'main.tsx': 'x' })
  const old = new Date('2026-01-01T00:00:00Z')
  for (const f of Object.keys(good)) utimesSync(join(dist, f), old, old)
  assert.equal(byId(auditFiles(dist, { srcDir: src })).C5.status, 'FAIL')
  assert.equal(byId(auditFiles(dist, { srcDir: src, allowStale: true })).C5.status, 'WARN')
  assert.equal(byId(auditFiles(dist)).C5.status, 'WARN')
  assert.equal(byId(auditFiles(dist)).C5.builtAt, old.toISOString())
})

test('CLI: trailing slash or backslash on the dist path does not crash; missing dir exits 2', (t) => {
  const dir = withFixture(t, good)
  for (const arg of [dir + '/', dir + '\\']) {
    const r = spawnSync(process.execPath, [SCRIPT, arg, '--allow-stale'], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stdout + r.stderr) // R14 E2
    assert.match(r.stdout, /PASS C1/)
  }
  assert.equal(spawnSync(process.execPath, [SCRIPT, join(dir, 'nope')]).status, 2)
})

test('localPath ignores external URLs', () => {
  assert.equal(localPath('https://x.test/a.js'), null)
  assert.equal(localPath('data:text/css,x'), null)
  assert.equal(localPath('../b-AAAA1111.js', 'assets/sub'), 'assets/b-AAAA1111.js')
})

test('policy: §16 shape with missing-asset rule passes', () => {
  for (const c of auditPolicy(okPolicy)) assert.equal(c.status, 'PASS', c.id)
})

test('policy: HTML with s-maxage or public long life fails P1 (R14 P1)', () => {
  const p = okPolicy.map((r) => (r.match === '/index.html' ? { ...r, cacheControl: 'public, max-age=0, s-maxage=86400' } : r))
  assert.equal(byId(auditPolicy(p)).P1.status, 'FAIL')
})

test('policy: catch-all immutable rule fails P1 and P3 (R14 P2)', () => {
  const r = byId(auditPolicy([...okPolicy, { match: '/*', cacheControl: 'public, max-age=31536000, immutable' }]))
  assert.equal(r.P1.status, 'FAIL')
  assert.equal(r.P3.status, 'FAIL')
})

test('policy: missing-asset rule absent, 200, html or cacheable fails P5', () => {
  const base = okPolicy.filter((r) => r.match !== '/assets/<missing>')
  assert.equal(byId(auditPolicy(base)).P5.status, 'FAIL')
  for (const bad of [{ status: 200, cacheControl: 'no-store' }, { status: 404, cacheControl: 'no-store', contentType: 'text/html' }, { status: 404, cacheControl: 'max-age=60' }]) {
    assert.equal(byId(auditPolicy([...base, { match: '/assets/<missing>', ...bad }])).P5.status, 'FAIL', JSON.stringify(bad))
  }
})

test('policy: swapped headers fail P1..P4', () => {
  const bad = byId(auditPolicy([
    { match: '/index.html', cacheControl: 'max-age=31536000, immutable' },
    { match: '/assets/*', cacheControl: 'no-cache' },
    { match: '/api/*', cacheControl: 'public, s-maxage=60' },
  ]))
  for (const id of ['P1', 'P2', 'P3', 'P4']) assert.equal(bad[id].status, 'FAIL', id)
})
