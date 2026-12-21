#!/usr/bin/env node
// audit-dist.mjs · eh-cache · read-only audit of a Vite build output and a host cache policy.
//
// Usage:  node .claude/skills/eh-cache/scripts/audit-dist.mjs <distDir> [--policy <policy.json>] [--src <dir>] [--allow-stale] [--json]
//
// Inputs
//   <distDir>        A finished `vite build` output (default `dist`). Never rebuilt or modified here.
//   --policy <file>  Optional JSON array describing what the host WILL send:
//                      { "match": "/index.html" | "/assets/*" | "/api/*" | "/*" | ..., "cacheControl": "<value>" }
//                    plus exactly one missing-asset rule:
//                      { "match": "/assets/<missing>", "status": 404, "cacheControl": "no-store", "contentType": "text/plain" }
//                    Policy checks read the JSON only; they never probe a live host (see references/trace-procedure.md).
//   --src <dir>      Source tree compared for staleness (default: `<distDir>/../src` when it exists).
//   --allow-stale    Report C5 as WARN instead of FAIL.
//   --json           Print the report as JSON.
//
// Output: the build time (newest file in distDir), then one line per check: PASS / FAIL / WARN.
// Exit:   0 all checks pass (WARN allowed) · 1 at least one FAIL · 2 usage or I/O error (never reported as a FAIL).
//
// File checks
//   C1 index-refs    every local src/href in index.html exists ("/assets/x", "./assets/x", "assets/x", "<base>/assets/x");
//                    FAIL also when index.html has a module script but no local reference resolved.
//   C2 chunk-refs    every "assets/x", "/assets/x", "./x", "../x" reference inside built JS/CSS exists.
//   C3 hashed-names  every file under assets/ carries a content hash. Authority: `.vite/manifest.json` when present;
//                    otherwise the heuristic `-<8 chars>.<ext>` with at least one digit, uppercase, `_` or `-` in the hash.
//   C4 no-sw         no worker or web-app manifest file and no `serviceWorker.register` / `serviceWorker?.register` call.
//   C5 fresh         no file in the source tree is newer than the newest file in distDir (else the dist is stale).
// Policy checks
//   P1 html-revalidates  every rule matching "/" or "/index.html" (including catch-alls) revalidates: `no-cache` or
//                        `max-age=0`, no `immutable`, no `s-maxage` > 0.
//   P2 assets-immutable  the "/assets/*" rule is long-lived + immutable and not private.
//   P3 api-private       every rule matching "/api/..." (including catch-alls) is `no-store` or `private`, never
//                        `public`, `s-maxage` or `immutable`.
//   P4 no-public-private-data  no rule naming api/save/export is `public`.
//   P5 missing-asset     the "/assets/<missing>" rule exists, status 404, `no-store`, content type not text/html.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, extname, resolve, relative, posix } from 'node:path'
import { pathToFileURL } from 'node:url'

export const HASHED = /-([A-Za-z0-9_-]{8})\.[a-z0-9]+$/
const hashLike = (name) => { const m = HASHED.exec(name); return !!m && /[0-9A-Z_-]/.test(m[1]) }
const SW_FILES = /^(sw|service-worker|registerSW)\.js$|\.webmanifest$|^manifest\.json$|^workbox-.*\.js$/
const SW_CALL = /serviceWorker\s*\??\.\s*register\s*\(|serviceWorker\s*\[\s*['"]register['"]\s*\]/
const EXT = 'js|mjs|css|woff2?|ttf|png|jpe?g|webp|avif|gif|svg|mp3|ogg|wav|mp4|webm|json|wasm'

function walk(dir, base = dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...walk(p, base))
    else out.push(relative(base, p).split('\\').join('/'))
  }
  return out
}

function newest(dir) {
  let t = 0, file = null
  for (const f of walk(dir)) { const m = statSync(join(dir, f)).mtimeMs; if (m > t) { t = m; file = f } }
  return { t, file }
}

/** Normalise a reference from `fromDir` (posix, relative to dist root) to a dist-relative path, or null if external. */
export function localPath(ref, fromDir = '') {
  const clean = ref.split(/[?#]/)[0]
  if (!clean || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(clean)) return null
  if (clean.startsWith('/')) {
    const i = clean.indexOf('/assets/')
    return i >= 0 ? clean.slice(i + 1) : clean.slice(1) // a sub-path base such as /game/assets/x
  }
  return posix.normalize(posix.join(fromDir, clean))
}

export function auditFiles(distDir, { srcDir = null, allowStale = false } = {}) {
  const checks = []
  const files = walk(distDir)
  const have = new Set(files)
  let manifest = null
  if (have.has('.vite/manifest.json')) {
    try { manifest = JSON.parse(readFileSync(join(distDir, '.vite/manifest.json'), 'utf8')) } catch { manifest = null }
  }

  const html = have.has('index.html') ? readFileSync(join(distDir, 'index.html'), 'utf8') : null
  const refs = html ? [...html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/g)].map((m) => localPath(m[1])).filter(Boolean) : []
  const missingHtml = html === null ? ['index.html'] : refs.filter((r) => !have.has(r))
  if (html && /<script[^>]*type=["']module["']/.test(html) && refs.length === 0) missingHtml.push('module script present but no local reference resolved')
  checks.push({ id: 'C1', name: 'index-refs', status: missingHtml.length ? 'FAIL' : 'PASS', detail: missingHtml })

  const missingChunk = new Set()
  const refRe = new RegExp(`["'(\\s]((?:\\.{1,2}/|/)?(?:[A-Za-z0-9_.-]+/)*[A-Za-z0-9_.-]+\\.(?:${EXT}))["')]`, 'g')
  for (const f of files.filter((f) => ['.js', '.mjs', '.css'].includes(extname(f)))) {
    const text = readFileSync(join(distDir, f), 'utf8')
    for (const m of text.matchAll(refRe)) {
      const ref = m[1]
      // Only references that are paths into the build: explicit ./ ../ / prefixes or an assets/ segment.
      if (!/^(?:\.{1,2}\/|\/)|(?:^|\/)assets\//.test(ref)) continue
      const dir = ref.startsWith('.') ? posix.dirname(f) : ''
      const p = localPath(ref, dir)
      if (p && !have.has(p)) missingChunk.add(`${f} -> ${p}`)
    }
  }
  checks.push({ id: 'C2', name: 'chunk-refs', status: missingChunk.size ? 'FAIL' : 'PASS', detail: [...missingChunk] })

  const hashedByManifest = manifest
    ? new Set(Object.values(manifest).flatMap((e) => [e.file, ...(e.css ?? []), ...(e.assets ?? [])]).filter(Boolean))
    : null
  const unhashed = files.filter((f) => f.startsWith('assets/') && !(hashedByManifest ? hashedByManifest.has(f) : hashLike(f)))
  checks.push({ id: 'C3', name: 'hashed-names', status: unhashed.length ? 'FAIL' : 'PASS', detail: unhashed, basis: manifest ? 'manifest' : 'heuristic' })

  const sw = files.filter((f) => SW_FILES.test(f.split('/').pop()))
  for (const f of files.filter((f) => ['.js', '.mjs', '.html'].includes(extname(f)))) {
    if (SW_CALL.test(readFileSync(join(distDir, f), 'utf8'))) sw.push(`${f} (serviceWorker register call)`)
  }
  checks.push({ id: 'C4', name: 'no-sw', status: sw.length ? 'FAIL' : 'PASS', detail: sw })

  const built = newest(distDir)
  const fresh = { id: 'C5', name: 'fresh', builtAt: new Date(built.t).toISOString(), detail: [] }
  if (srcDir && existsSync(srcDir)) {
    const src = newest(srcDir)
    const stale = src.t > built.t
    fresh.status = stale ? (allowStale ? 'WARN' : 'FAIL') : 'PASS'
    fresh.detail = stale ? [`dist is stale: ${src.file} changed ${new Date(src.t).toISOString()} after build ${fresh.builtAt}`] : [`source tree ${srcDir} not newer than build`]
  } else {
    fresh.status = 'WARN'
    fresh.detail = ['no source tree to compare; dist may be stale']
  }
  checks.push(fresh)
  return checks
}

const directives = (v) => String(v ?? '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean)
const num = (d, k) => { const x = d.find((s) => s.startsWith(k + '=')); return x ? Number(x.slice(k.length + 1)) : null }
const globRe = (g) => new RegExp('^' + g.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$')
const covers = (rule, path) => rule.match !== '/assets/<missing>' && globRe(rule.match).test(path)

export function auditPolicy(policy) {
  const checks = []
  const add = (id, name, bad, detail) => checks.push({ id, name, status: bad ? 'FAIL' : 'PASS', detail })

  const htmlRules = policy.filter((r) => covers(r, '/') || covers(r, '/index.html'))
  const htmlBad = htmlRules.filter((r) => {
    const d = directives(r.cacheControl)
    const revalidates = d.includes('no-cache') || num(d, 'max-age') === 0
    return !revalidates || d.includes('immutable') || (num(d, 's-maxage') ?? 0) > 0
  })
  add('P1', 'html-revalidates', htmlRules.length === 0 || htmlBad.length > 0,
    htmlRules.length === 0 ? ['no rule covers /index.html'] : htmlBad.map((r) => `${r.match}: ${r.cacheControl}`))

  const assets = policy.find((r) => r.match === '/assets/*')
  const ad = directives(assets?.cacheControl)
  add('P2', 'assets-immutable', !assets || !ad.includes('immutable') || (num(ad, 'max-age') ?? 0) < 86400 || ad.includes('private'),
    assets ? [assets.cacheControl] : ['no rule for /assets/*'])

  const apiRules = policy.filter((r) => covers(r, '/api/v1/health'))
  const apiBad = apiRules.filter((r) => {
    const d = directives(r.cacheControl)
    return !(d.includes('no-store') || d.includes('private')) || d.includes('public') || d.includes('immutable') || d.some((x) => x.startsWith('s-maxage'))
  })
  add('P3', 'api-private', apiRules.length === 0 || apiBad.length > 0,
    apiRules.length === 0 ? ['no rule covers /api/*'] : apiBad.map((r) => `${r.match}: ${r.cacheControl}`))

  const leaks = policy.filter((r) => /\/api\b|save|export/i.test(r.match) && directives(r.cacheControl).includes('public')).map((r) => r.match)
  add('P4', 'no-public-private-data', leaks.length > 0, leaks)

  const miss = policy.find((r) => r.match === '/assets/<missing>')
  const md = directives(miss?.cacheControl)
  const missBad = !miss || miss.status !== 404 || !md.includes('no-store') || /text\/html/i.test(miss.contentType ?? '')
  add('P5', 'missing-asset', missBad, miss ? [`status ${miss.status}, ${miss.cacheControl}, ${miss.contentType ?? 'type unspecified'}`] : ['no "/assets/<missing>" rule (status 404, no-store)'])
  return checks
}

function main(argv) {
  const args = argv.slice(2)
  const json = args.includes('--json')
  const valueOf = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : null }
  const policyPath = valueOf('--policy')
  const valued = new Set([args.indexOf('--policy') + 1, args.indexOf('--src') + 1].filter((i) => i > 0))
  const dist = args.find((a, i) => !a.startsWith('--') && !valued.has(i)) ?? 'dist'
  if (!existsSync(dist) || !statSync(dist).isDirectory()) { console.error(`audit-dist: not a directory: ${dist}`); return 2 }
  const srcDir = valueOf('--src') ?? (existsSync(join(resolve(dist), '..', 'src')) ? join(resolve(dist), '..', 'src') : null)
  let checks
  try {
    checks = auditFiles(dist, { srcDir, allowStale: args.includes('--allow-stale') })
  } catch (e) { console.error(`audit-dist: I/O error: ${e.message}`); return 2 }
  if (policyPath) {
    let policy
    try { policy = JSON.parse(readFileSync(policyPath, 'utf8')) } catch (e) { console.error(`audit-dist: bad policy: ${e.message}`); return 2 }
    if (!Array.isArray(policy)) { console.error('audit-dist: policy must be an array'); return 2 }
    checks = checks.concat(auditPolicy(policy))
  }
  const builtAt = checks.find((c) => c.id === 'C5')?.builtAt
  if (json) console.log(JSON.stringify({ dist, builtAt, checks }, null, 2))
  else {
    console.log(`dist ${dist} · built ${builtAt} (newest file)`)
    for (const c of checks) console.log(`${c.status} ${c.id} ${c.name}${c.detail.length ? ' :: ' + c.detail.slice(0, 5).join(' | ') : ''}`)
  }
  return checks.some((c) => c.status === 'FAIL') ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = main(process.argv)
