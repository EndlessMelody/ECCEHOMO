// PreferencesPort (P-005): a small synchronous key/value record, read once before the first render.
// Records come back unvalidated: the caller decodes them as untrusted data.

export interface PreferencesPort {
  /** The stored record, or undefined when there is none or storage cannot be read. Never throws. */
  read(): unknown
  /** Best effort. Returns false when the record could not be written. Never throws. */
  write(record: unknown): boolean
}
