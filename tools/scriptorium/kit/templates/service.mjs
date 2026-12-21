export function summarize({kinds}) {
  const counts = {total:kinds.length,line:0,choice:0,end:0}
  for (const kind of kinds) {
    if (kind==='line' || kind==='choice' || kind==='end') counts[kind]++
  }
  return counts
}
