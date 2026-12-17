// Hashing, canonical JSON and decoding of untrusted save data (P-002).
// Everything read from IndexedDB or an imported file goes through here first.
import {
  FORBIDDEN_KEYS, MAX_IMPORT_BYTES, MAX_JSON_DEPTH, PortableSave, SaveBody, SaveV1, StoredSlot,
  type SaveBody as SaveBodyT, type SaveV1 as SaveV1T, type StoredSlot as StoredSlotT,
} from '../contracts/save'
import type { Result, SaveError } from '../ports/save'

/** JSON with object keys sorted at every level, so the same body always hashes the same. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort()
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

export const utf8 = (text: string) => new TextEncoder().encode(text)

/** SHA-256 hex. crypto.subtle exists only in secure contexts (https or localhost). */
export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('crypto.subtle unavailable (not a secure context)')
  const bytes = typeof data === 'string' ? utf8(data) : data
  const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Rejects (not strips) dangerous keys and deep nesting before Zod sees the value.
 * Zod's record skips `__proto__` silently, so this scan is the real guard.
 */
export function findUnsafe(value: unknown, depth = 0): string | null {
  if (depth > MAX_JSON_DEPTH) return 'nested too deeply'
  if (!value || typeof value !== 'object') return null
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string') return 'symbol key'
    if (FORBIDDEN_KEYS.includes(key)) return `forbidden key ${key}`
    const problem = findUnsafe((value as Record<string, unknown>)[key], depth + 1)
    if (problem) return problem
  }
  return null
}

const corrupt = (detail: string): { ok: false; error: SaveError } => ({ ok: false, error: { code: 'corrupt', detail } })

function futureVersion(body: unknown): number | null {
  const v = (body as { schemaVersion?: unknown } | null)?.schemaVersion
  return typeof v === 'number' && Number.isInteger(v) && v > 1 ? v : null
}

export const issues = (error: { issues: { path: PropertyKey[]; message: string }[] }) =>
  error.issues.slice(0, 3).map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ')

/** Schema, checksum and graph identity of one stored row. The path through the graph is checked by the caller. */
export async function decodeRecord(raw: unknown, graphHash: string): Promise<Result<{ save: SaveV1T; record: StoredSlotT }>> {
  const unsafe = findUnsafe(raw)
  if (unsafe) return corrupt(unsafe)
  const row = StoredSlot.safeParse(raw)
  if (!row.success) return corrupt(issues(row.error))
  const future = futureVersion(row.data.body)
  if (future) return { ok: false, error: { code: 'future-schema', version: future } }
  const body = SaveBody.safeParse(row.data.body)
  if (!body.success) return corrupt(issues(body.error))
  if ((await sha256Hex(canonicalJson(body.data))) !== row.data.sum) return corrupt('checksum mismatch')
  if (body.data.graphHash !== graphHash) return { ok: false, error: { code: 'graph-mismatch' } }
  const { slot, revision, savedAt } = row.data
  const save = SaveV1.parse({ ...body.data, slot, revision, savedAt })
  return { ok: true, value: { save, record: row.data } }
}

/** Export: whitelisted body only, with a checksum that detects damage (it does not prove authorship). */
export async function encodePortable(body: SaveBodyT): Promise<string> {
  const save = SaveBody.parse(body)
  const file: PortableSave = { format: 'eccehomo-save', schemaVersion: 1, checksum: await sha256Hex(canonicalJson(save)), save }
  return JSON.stringify(file, null, 2)
}

/**
 * Import: size is checked by the caller before reading the file (File.size) and again here on the bytes.
 * Returns the body only; slot, revision and savedAt always come from the store.
 */
export async function decodePortable(text: string, graphHash: string): Promise<Result<SaveBodyT>> {
  const bytes = utf8(text).byteLength
  if (bytes > MAX_IMPORT_BYTES) return { ok: false, error: { code: 'too-large', bytes } }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return corrupt('not JSON')
  }
  const unsafe = findUnsafe(raw)
  if (unsafe) return corrupt(unsafe)
  const future = futureVersion(raw) ?? futureVersion((raw as { save?: unknown } | null)?.save)
  if (future) return { ok: false, error: { code: 'future-schema', version: future } }
  const file = PortableSave.safeParse(raw)
  if (!file.success) return corrupt(issues(file.error))
  if ((await sha256Hex(canonicalJson(file.data.save))) !== file.data.checksum) return corrupt('checksum mismatch')
  if (file.data.save.graphHash !== graphHash) return { ok: false, error: { code: 'graph-mismatch' } }
  return { ok: true, value: file.data.save }
}
