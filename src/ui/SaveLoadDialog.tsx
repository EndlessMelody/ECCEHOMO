import { useRef, useState, type ReactNode } from 'react'
import type { SessionView, ShellView, SlotView } from '../contracts/view'
import { ActionButton } from './kit/ActionButton'
import { SaveDialog, type Confirmation } from './kit/SaveOverlays'
import { downloadSave } from './saveDownload'

const savedAtFormat = new Intl.DateTimeFormat('vi', { dateStyle: 'short', timeStyle: 'short' })
function slotDetail(slot: SlotView) {
  if (slot.state === 'empty') return 'Trống'
  if (slot.state === 'invalid') return slot.problem ?? 'Bản lưu bị hỏng.'
  const location = slot.finished ? 'Kết thúc' : slot.nodeId
  return slot.savedAt ? location + ' · ' + savedAtFormat.format(new Date(slot.savedAt)) : location
}

type Props = {
  shell: ShellView
  session: SessionView
  inRun: boolean
  status: ReactNode
  close: () => void
  confirm: (request: Confirmation) => void
  load: (slot: string) => void
}

export function SaveLoadDialog({ shell, session, inRun, status, close, confirm, load }: Props) {
  const [selectedId, setSelectedId] = useState<string>()
  const [message, setMessage] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const selected = shell.slots.find((slot) => slot.slot === selectedId)
  const writable = shell.ready && !shell.readOnly && shell.saveState !== 'saving'

  function changeSlot(slot: SlotView, label: string, action: () => void) {
    setMessage('')
    if (slot.state === 'empty') action()
    else confirm({
      title: 'Ghi đè bản lưu?',
      description: 'Bản lưu hiện tại trong ô ' + slot.slot + ' sẽ được thay thế.',
      label,
      action,
    })
  }

  function save() {
    if (!selected) return
    const { slot, revision } = selected
    changeSlot(selected, 'Ghi đè', () => session.dispatch({ type: 'SAVE', slot, expectedRevision: revision }))
  }

  function importFile(file: File) {
    if (!selected) return
    const { slot, revision } = selected
    changeSlot(selected, 'Nhập và ghi đè', () => {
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
      <section className="save-dialog">
        <header className="save-actions">
          <h2>Lưu/Tải</h2>
          <ActionButton label="Đóng" onActivate={close} />
        </header>
        {!shell.ready && <p>Đang đọc bản lưu…</p>}
        <ul className="save-slots" aria-label="Ô lưu">
          {shell.slots.map((slot) => (
            <li key={slot.slot}>
              <button type="button" className="save-slot" aria-pressed={slot.slot === selectedId}
                onClick={() => { setSelectedId(slot.slot); setMessage('') }}>
                <strong>{slot.slot}</strong>
                <span>{slotDetail(slot)}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="save-actions">
          <ActionButton label="Lưu vào ô" isDisabled={!writable || !inRun || selected?.kind !== 'manual'} onActivate={save} />
          <ActionButton label="Tải bản lưu" isDisabled={selected?.state !== 'valid'} onActivate={() => { if (selected) load(selected.slot) }} />
          <ActionButton label="Xuất bản lưu" isDisabled={!inRun && selected?.state !== 'valid'} onActivate={() => { void exportSave() }} />
          <ActionButton label="Nhập bản lưu" isDisabled={!writable || selected?.kind !== 'manual'}
            onActivate={() => input.current?.click()} />
          <input ref={input} type="file" accept=".json,application/json" aria-label="Tệp bản lưu" hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file) importFile(file)
            }} />
          {selected?.state === 'invalid' && (
            <ActionButton label="Tải bản lỗi" onActivate={() => {
              void downloadSave(selected.slot + '.raw.json', () => session.files.exportRaw(selected.slot)).then(setMessage)
            }} />
          )}
        </div>
        {status}
        <p aria-live="polite">{message || shell.problem}</p>
      </section>
    </SaveDialog>
  )
}
