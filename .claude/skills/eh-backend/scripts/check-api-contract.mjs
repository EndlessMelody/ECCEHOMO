#!/usr/bin/env node
// check-api-contract.mjs · read-only structural check for eh-backend API contract Markdown.
// Usage: node check-api-contract.mjs <contract.md> [more.md ...]
// Input: one or more Markdown files written from assets/api-contract-starter.md.
// Output: "OK <file>" per passing file on stdout; "FAIL <file>: <reason>" lines on stderr.
// Exit: 0 all pass, 1 any contract fails, 2 usage or read error. No dependencies, writes nothing.
// Rules:
//  1. Required headings exist (see REQUIRED).
//  2. A "Status:" line exists. Routes outside the §14 allowlist must say PROPOSAL.
//  3. The "Status codes" table has at least one 2xx row, and every row's first cell is a status.
//  4. Any 429 or 503 row must mention Retry-After or backoff.
//  5. "Never logged" / diagnostics section must exist and the file must not suggest logging the body.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const REQUIRED = [
  'Purpose and data rights', 'Request', 'Response', 'Status codes', 'Idempotency',
  'Concurrency and conflicts', 'Limits', 'Diagnostics and privacy', 'Offline and consent behaviour',
  'Tests (Fastify inject)', 'Open decisions for Core',
]
// Routes that system-design §14 defines. Anything else must be a PROPOSAL.
export const DESIGN_ROUTES = ['GET /api/v1/health', 'POST /api/v1/completions']

export function checkContract(text) {
  const errors = []
  const headings = new Set([...text.matchAll(/^##\s+(.+?)\s*$/gm)].map((m) => m[1]))
  for (const h of REQUIRED) if (!headings.has(h)) errors.push(`missing heading "## ${h}"`)

  const title = text.match(/^#\s+.*?`([A-Z]+ \/api\/[^`\s]+)`/m)
  if (!title) errors.push('title must name the route as `METHOD /api/...`')
  const status = text.match(/^Status:\s*(.+)$/m)
  if (!status) errors.push('missing "Status:" line')
  if (title && status) {
    const route = title[1]
    if (!DESIGN_ROUTES.includes(route) && !/PROPOSAL/.test(status[1])) {
      errors.push(`route ${route} is not in §14, so Status must say PROPOSAL`)
    }
  }

  const section = (name) => {
    const start = text.indexOf(`## ${name}`)
    if (start < 0) return ''
    const rest = text.slice(start + name.length + 3)
    const end = rest.search(/^##\s/m)
    return end < 0 ? rest : rest.slice(0, end)
  }

  const rows = section('Status codes').split('\n')
    .filter((l) => /^\|/.test(l) && !/^\|\s*-/.test(l) && !/^\|\s*Status\s*\|/.test(l))
  if (rows.length === 0) errors.push('status table has no rows')
  let has2xx = false
  for (const row of rows) {
    const cells = row.split('|').map((c) => c.trim())
    const first = cells[1] ?? ''
    if (!/^[1-5]\d\d\b/.test(first)) { errors.push(`status row does not start with a code: "${first}"`); continue }
    if (/^2\d\d/.test(first)) has2xx = true
    if (/^(429|503)\b/.test(first) && !/retry-after|backoff|as catalogue/i.test(row)) {
      errors.push(`${first} row must state Retry-After or backoff`)
    }
  }
  if (rows.length && !has2xx) errors.push('status table has no 2xx row')

  const diag = section('Diagnostics and privacy')
  if (!/never/i.test(diag)) errors.push('Diagnostics section must list what is never logged')
  if (/log(s|ged)?\s+(the\s+)?(request\s+)?body\b(?![^.\n]*\b(never|no|not)\b)/i.test(diag) && !/no body|never body|not log body|no headers, no body/i.test(diag)) {
    errors.push('Diagnostics section appears to log the request body')
  }
  return errors
}

function main(argv) {
  if (argv.length === 0) { console.error('usage: node check-api-contract.mjs <contract.md> [...]'); return 2 }
  let failed = false
  for (const file of argv) {
    let text
    try { text = readFileSync(file, 'utf8') } catch (e) { console.error(`FAIL ${file}: cannot read (${e.code ?? e.message})`); return 2 }
    const errors = checkContract(text)
    if (errors.length) { failed = true; for (const e of errors) console.error(`FAIL ${file}: ${e}`) }
    else console.log(`OK ${file}`)
  }
  return failed ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main(process.argv.slice(2))
