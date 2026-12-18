import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Settings } from '../contracts/settings'
import type { SessionView, ShellView, SlotView } from '../contracts/view'
import { ActionButton } from './kit/ActionButton'
import { SaveDialog, type Confirmation } from './kit/SaveOverlays'
import { downloadSave } from './saveDownload'
import { describeSlotTime, newestSlot, slotName } from './slotText'
import { speakerName } from './speakerName'
import styles from './saveLoad.module.css'

export type SaveLibraryEntry = 'library' | 'recovery'
type Category = SlotView['kind']
type Position = { category: Category; page: number }

const categories: readonly { id: Category; label: string }[] = [
  { id: 'manual', label: 'Thủ công' }, { id: 'auto', label: 'Tự động' }, { id: 'quick', label: 'Nhanh' },
]
const pageSize = 6

function inCategory(slots: readonly SlotView[], category: Category) {
  return slots.filter((slot) => slot.kind === category).sort((a, b) => a.slot.localeCompare(b.slot))
}

function initialPosition(entry: SaveLibraryEntry, slots: readonly SlotView[]): Position {
  if (entry === 'recovery') {
    for (const { id } of categories) {
      const index = inCategory(slots, id).findIndex((slot) => slot.state === 'invalid')
      if (index !== -1) return { category: id, page: Math.floor(index / pageSize) }
    }
  }
  return { category: 'manual', page: 0 }
}

function slotDetail(slot: SlotView) {
  if (slot.state === 'empty') return 'Trống'
  if (slot.state === 'invalid') return slot.problem ?? 'Bản lưu bị hỏng.'
  return slot.finished ? 'Kết thúc' : slot.excerpt || 'Tiến độ đã lưu'
}

type Props = {
  entry: SaveLibraryEntry
  accessibility: Settings['accessibility']
  shell: ShellView
  session: SessionView
  inRun: boolean
  status: ReactNode
  close: () => void
  confirm: (request: Confirmation) => void
  load: (slot: string, opener: HTMLButtonElement | null) => void
}

export function SaveLoadDialog({ entry, accessibility, shell, session, inRun, status, close, confirm, load }: Props) {
  const [position, setPosition] = useState(() => initialPosition(entry, shell.slots))
  const [selectedId, setSelectedId] = useState<string>()
  const [message, setMessage] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const firstSlotRef = useRef<HTMLButtonElement>(null)
  const saveRef = useRef<HTMLButtonElement>(null)
  const loadRef = useRef<HTMLButtonElement>(null)
  const importRef = useRef<HTMLButtonElement>(null)
  const importTargetRef = useRef<SlotView | null>(null)
  const focusPageRef = useRef(false)
  const categorySlots = inCategory(shell.slots, position.category)
  const pageCount = Math.max(1, Math.ceil(categorySlots.length / pageSize))
  const page = Math.min(position.page, pageCount - 1)
  const visibleSlots = categorySlots.slice(page * pageSize, (page + 1) * pageSize)
  const latest = newestSlot(shell.slots)
  const selected = visibleSlots.find((slot) => slot.slot === selectedId)
  const writable = shell.ready && !shell.readOnly && shell.saveState !== 'saving'
  const canWriteSlot = writable && selected?.kind === 'manual'

  useEffect(() => {
    if (!focusPageRef.current) return
    focusPageRef.current = false
    firstSlotRef.current?.focus()
  }, [page])

  function navigate(next: Position) {
    setSelectedId(undefined)
    setMessage('')
    setPosition(next)
  }

  function changeSlot(slot: SlotView, label: string, opener: HTMLButtonElement | null, action: () => void) {
    setMessage('')
    if (slot.state === 'empty') action()
    else confirm({
      title: 'Ghi đè bản lưu?',
      description: 'Bản lưu hiện tại trong ô ' + slot.slot + ' sẽ được thay thế.',
      label,
      action,
      opener,
    })
  }

  function save() {
    if (!selected || !canWriteSlot || !inRun) return
    const { slot, revision } = selected
    changeSlot(selected, 'Ghi đè', saveRef.current, () => session.dispatch({ type: 'SAVE', slot, expectedRevision: revision }))
  }

  function importFile(file: File) {
    const target = importTargetRef.current ?? selected
    importTargetRef.current = null
    if (target?.kind !== 'manual' || !writable || target.slot !== selected?.slot) return
    const { slot, revision } = target
    changeSlot(target, 'Nhập và ghi đè', importRef.current, () => {
      void session.files.importText(() => file.text(), file.size, slot, revision).then(setMessage)
    })
  }

  async function exportSave() {
    setMessage(await (selected?.state === 'valid'
      ? downloadSave(selected.slot + '.json', () => session.files.exportSlot(selected.slot))
      : downloadSave('eccehomo.json', session.files.exportCurrent)))
  }

  return (
    <SaveDialog close={close}>
      <section className={styles.library} style={{ fontSize: accessibility.uiScale + '%' }}
        data-high-contrast={accessibility.highContrast} data-strong-focus={accessibility.strongFocus}>
        <header className={styles.header}>
          <h2>Lưu/Tải</h2>
          <ActionButton label="Đóng" onActivate={close} />
        </header>
        <div className={styles.categories} role="group" aria-label="Loại ô lưu">
          {categories.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={position.category === id}
              onClick={(event) => {
                event.currentTarget.focus()
                if (position.category !== id) navigate({ category: id, page: 0 })
              }}>{label}</button>
          ))}
        </div>
        {!shell.ready && <p>Đang đọc bản lưu…</p>}
        <ul className={styles.slots} aria-label="Ô lưu">
          {visibleSlots.map((slot, i) => (
            <li key={slot.slot}>
              <button ref={i === 0 ? firstSlotRef : undefined} type="button" className={styles.card}
                data-slot={slot.slot} data-slot-state={slot.state} aria-pressed={slot.slot === selectedId}
                onKeyDown={(event) => { if (event.key === 'Enter' && event.repeat) event.preventDefault() }}
                onClick={() => { setSelectedId(slot.slot); setMessage('') }}>
                <strong>{slotName(slot)}</strong>
                {latest?.slot === slot.slot && <span className={styles.marker}>Mới nhất</span>}
                <span className={styles.detail}>
                  {!slot.finished && slot.excerpt && slot.speaker && <b>{speakerName(slot.speaker)} · </b>}
                  {slotDetail(slot)}
                </span>
                {slot.state === 'valid' && <small>{describeSlotTime(slot)}</small>}
              </button>
            </li>
          ))}
        </ul>
        {pageCount > 1 && (
          <nav className={styles.pagination} aria-label="Trang ô lưu">
            <ActionButton label="Trang trước" isDisabled={page === 0} onActivate={() => {
              focusPageRef.current = true
              navigate({ category: position.category, page: page - 1 })
            }} />
            <p aria-live="polite" aria-atomic="true">Trang {page + 1} / {pageCount}</p>
            <ActionButton label="Trang sau" isDisabled={page + 1 === pageCount} onActivate={() => {
              focusPageRef.current = true
              navigate({ category: position.category, page: page + 1 })
            }} />
          </nav>
        )}
        <footer>
          <div className={styles.actions}>
            <ActionButton ref={saveRef} label="Lưu vào ô" isDisabled={!canWriteSlot || !inRun} onActivate={save} />
            <ActionButton ref={loadRef} label="Tải bản lưu" variant="primary" isDisabled={selected?.state !== 'valid'}
              onActivate={() => { if (selected?.state === 'valid') load(selected.slot, loadRef.current) }} />
            <ActionButton label="Xuất bản lưu" isDisabled={!inRun && selected?.state !== 'valid'} onActivate={() => { void exportSave() }} />
            <ActionButton ref={importRef} label="Nhập bản lưu" isDisabled={!canWriteSlot} onActivate={() => {
              if (!selected || !canWriteSlot) return
              importTargetRef.current = selected
              input.current?.click()
            }} />
            <input ref={input} type="file" accept=".json,application/json" aria-label="Tệp bản lưu" hidden
              onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (file) importFile(file)
                else importTargetRef.current = null
              }} />
            {selected?.state === 'invalid' && (
              <ActionButton label="Tải bản lỗi" onActivate={() => {
                void downloadSave(selected.slot + '.raw.json', () => session.files.exportRaw(selected.slot)).then(setMessage)
              }} />
            )}
          </div>
          {status}
          <p className={styles.feedback} aria-live="polite">{message || shell.problem}</p>
        </footer>
      </section>
    </SaveDialog>
  )
}
