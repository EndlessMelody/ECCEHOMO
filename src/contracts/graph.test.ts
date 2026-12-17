import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { parseGraph } from './graph'

// T01 baseline: `npm run mock` (seed 42017) must have produced this exact file.
const EXPECTED_SHA256 = '2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981'
const raw = readFileSync(new URL('../content/mock/graph.json', import.meta.url), 'utf8')

describe('mock graph contract', () => {
  it('matches the recorded seed-42017 hash', () => {
    expect(createHash('sha256').update(raw).digest('hex')).toBe(EXPECTED_SHA256)
  })

  it('parses and passes graph invariants', () => {
    const graph = parseGraph(JSON.parse(raw))
    expect(Object.keys(graph.nodes)).toHaveLength(373)
    expect(graph.entry).toBe('m0.0')
  })

  it('rejects a dangling next', () => {
    const graph = JSON.parse(raw)
    graph.nodes['m0.0'].next = 'nowhere'
    expect(() => parseGraph(graph)).toThrow(/missing node nowhere/)
  })

  it('rejects unknown fields', () => {
    const graph = JSON.parse(raw)
    graph.nodes.end.extra = true
    expect(() => parseGraph(graph)).toThrow()
  })
})
