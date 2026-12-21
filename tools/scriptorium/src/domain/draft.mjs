// Copy-on-write project drafts.
// A structural edit used to structuredClone the whole project, about 60 ms and a full copy in the
// undo stack at 20,000 nodes. A draft now shares every node with the previous revision and clones a
// node the first time the edit reads it through `draft.graph.nodes`. Earlier revisions stay immutable,
// so undo snapshots cost only the nodes an edit touched.
const shallow = new Set(['layout','notes'])

// Clone-on-first-read record: shares every value with the previous revision until an edit reads it.
function lazyRecord(source) {
  const target = {...source}, owned = new Set()
  const proxy = new Proxy(target, {
    get(t, key) {
      const value = t[key]
      if (typeof key === 'string' && !owned.has(key) && value !== null && typeof value === 'object' && Object.hasOwn(t, key)) {
        owned.add(key)
        return t[key] = structuredClone(value)
      }
      return value
    },
    set(t, key, value) {t[key] = value; owned.add(key); return true},
    deleteProperty(t, key) {owned.delete(key); return delete t[key]}
  })
  return {proxy, target}
}

export function createDraft(project) {
  const nodes = {...project.graph.nodes}
  const owned = new Set()
  const proxy = new Proxy(nodes, {
    get(target, key) {
      const value = target[key]
      if (typeof key === 'string' && !owned.has(key) && value !== null && typeof value === 'object' && Object.hasOwn(target, key)) {
        const copy = structuredClone(value)
        target[key] = copy
        owned.add(key)
        return copy
      }
      return value
    },
    set(target, key, value) {
      target[key] = value
      owned.add(key)
      return true
    },
    deleteProperty(target, key) {
      owned.delete(key)
      return delete target[key]
    }
  })
  const draft = {}
  let studio
  for (const [key, value] of Object.entries(project)) {
    if (key === 'graph') draft.graph = {...value, nodes: proxy, assets: structuredClone(value.assets)}
    // Studio data (comments, traces, translations) can be large: clone each part only when an edit reads it.
    else if (key === 'studio' && value !== null && typeof value === 'object') {studio = lazyRecord(value); draft.studio = studio.proxy}
    else if (shallow.has(key) && value !== null && typeof value === 'object') draft[key] = {...value}
    else draft[key] = value !== null && typeof value === 'object' ? structuredClone(value) : value
  }
  return {
    draft,
    // Swap the proxy for its plain target so the committed project is an ordinary object.
    finish() {
      if (draft.graph?.nodes === proxy) draft.graph = {...draft.graph, nodes}
      if (studio && draft.studio === studio.proxy) draft.studio = studio.target
      return draft
    }
  }
}
