// Player-facing text for save slots (Phase III). Everything comes from SlotView, never raw save data.
import type { SlotView } from '../contracts/view'

const savedAtFormat = new Intl.DateTimeFormat('vi', { dateStyle: 'short', timeStyle: 'short' })

export function slotName(slot: SlotView) {
  if (slot.kind === 'quick') return 'Lưu nhanh'
  if (slot.kind === 'auto') return `Tự động ${Number(slot.slot.slice(5)) + 1}`
  return `Ô ${slot.slot.slice(7)}`
}

/** `1 giờ 05 phút`, `12 phút`, `dưới 1 phút`. */
export function formatPlaytime(ms: number) {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'dưới 1 phút'
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} giờ ${String(minutes % 60).padStart(2, '0')} phút` : `${minutes} phút`
}

export function formatSavedAt(iso: string) {
  return savedAtFormat.format(new Date(iso))
}

export function describeSlotTime(slot: SlotView) {
  return [slot.savedAt && formatSavedAt(slot.savedAt), slot.playMs !== undefined ? `Đã chơi ${formatPlaytime(slot.playMs)}` : '']
    .filter(Boolean).join(' · ')
}

/** The valid slot with the highest write order: the "most recent" marker. */
export function newestSlot(slots: readonly SlotView[]) {
  return slots.reduce<SlotView | null>((best, s) =>
    s.state === 'valid' && (s.writeSeq ?? 0) > (best?.writeSeq ?? -1) ? s : best, null)
}
