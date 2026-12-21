// Psyche content mapping (Glass UI §5). Data only: which accepted decisions shape Eliora.
// Node and option ids must exist in the graph as choice options; `checkPsycheRules` drops any that
// do not, and psyche.test.ts fails the build if one is missing. The mock graph labels its options
// "Mock A" / "Mock B"; the meaning here is the demo's working script until real content lands.

export type PsycheStatKey = 'fides' | 'voluntas' | 'memoria'

export type PsycheEffect =
  | { stat: PsycheStatKey; delta: number }
  | { item: string; state: string }
  | { memory: string }

export type PsycheOutcome = Readonly<{
  /** Shown under the option on the choice screen and in the decision history. */
  label: string
  effects: readonly PsycheEffect[]
}>

export type PsycheOption = PsycheOutcome & Readonly<{
  /** The outcome needs this item to be held; otherwise `fallback` applies. */
  requires?: string
  fallback?: PsycheOutcome
}>

export type PsycheRules = Readonly<{
  character: string
  stats: Readonly<Record<PsycheStatKey, { label: string; latin: string; base: number }>>
  max: number
  items: Readonly<Record<string, { label: string; held: string; notes: Readonly<Record<string, string>> }>>
  memories: Readonly<Record<string, { label: string; note: string; locked: string }>>
  /** nodeId → optionId → outcome. */
  decisions: Readonly<Record<string, Readonly<Record<string, PsycheOption>>>>
}>

export const psycheRules: PsycheRules = {
  character: 'Eliora',
  max: 10,
  stats: {
    fides: { label: 'Đức tin', latin: 'Fides', base: 5 },
    voluntas: { label: 'Ý chí', latin: 'Voluntas', base: 4 },
    memoria: { label: 'Ký ức', latin: 'Memoria', base: 3 },
  },
  items: {
    'brass-key': {
      label: 'Chìa khóa đồng',
      held: 'held',
      notes: {
        held: 'Lạnh trong lòng bàn tay. Vừa với ổ khóa nhà nguyện.',
        left: 'Vẫn nằm trên bàn thờ, nơi Eliora đã để lại.',
        spent: 'Đã mở cửa nhà nguyện. Ổ khóa giữ nó lại.',
      },
    },
  },
  memories: {
    chapel: {
      label: 'Nhà nguyện khóa kín',
      note: 'Mùi sáp ong, một tấm khăn thêu tên mẹ.',
      locked: 'Một cánh cửa còn khóa.',
    },
  },
  decisions: {
    q0: {
      a: { label: 'Cầm lấy chìa khóa đồng', effects: [{ stat: 'voluntas', delta: 1 }, { item: 'brass-key', state: 'held' }] },
      b: { label: 'Để chìa khóa lại trên bàn thờ', effects: [{ stat: 'fides', delta: 1 }, { item: 'brass-key', state: 'left' }] },
    },
    q1: {
      a: {
        label: 'Mở cửa nhà nguyện bằng chìa khóa',
        requires: 'brass-key',
        effects: [{ item: 'brass-key', state: 'spent' }, { memory: 'chapel' }, { stat: 'memoria', delta: 2 }],
        fallback: { label: 'Thử cánh cửa nhà nguyện đã khóa', effects: [{ stat: 'voluntas', delta: 1 }] },
      },
      b: { label: 'Quỳ xuống cầu nguyện', effects: [{ stat: 'fides', delta: 1 }] },
    },
  },
}
