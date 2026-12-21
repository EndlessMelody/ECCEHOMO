// Parses, indexes and validates editor text off the main thread (P-006).
import {indexText,diagnose} from './language.mjs'

self.onmessage = ({data}) => {
  const {id, text} = data
  const started = performance.now()
  let index = null
  try {index = indexText(text)} catch { /* Broken structure: only syntax diagnostics follow. */ }
  const {graph, diagnostics} = diagnose(text, index ?? undefined)
  self.postMessage({id, graph, diagnostics, index:graph ? index : null, ms:performance.now() - started})
}
