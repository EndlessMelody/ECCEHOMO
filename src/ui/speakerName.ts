// Player-facing speaker names (P-004). The graph carries ids; players never see them.
// A localized cast table (id → name, accent) is pending Core's decision; until then ids
// get a neutral numbered label instead of the raw technical id.

export type CastEntry = Readonly<{ name: string; accent?: string }>
export type Cast = Readonly<Record<string, CastEntry>>

export const isNarrator = (speaker: string) => speaker.trim() === '' || /^(narrator|narration|NAR)$/i.test(speaker)

const technicalId = /^SPK_(\d+)$/

export function speakerName(id: string, cast: Cast = {}): string {
  const entry = cast[id]
  if (entry) return entry.name
  const match = technicalId.exec(id)
  return match ? `Nhân vật ${Number(match[1]) + 1}` : id
}

export function speakerAccent(id: string, cast: Cast = {}): string | undefined {
  return cast[id]?.accent
}
