import { useRef, type KeyboardEvent, type RefObject } from 'react'
import type { ReadingControlsSnapshot } from '../contracts/view'
import { ActionButton } from './kit/ActionButton'
import { ignoresShortcut, isAdvanceKey } from './readingInput'
import type { ReadingPanel } from './ReadingPanels'
import styles from './reading.module.css'

type Props = {
  dialogue: boolean
  controls: ReadingControlsSnapshot
  hideRef: RefObject<HTMLButtonElement | null>
  restoreRef: RefObject<HTMLButtonElement | null>
  onToggleAuto: () => void
  onHide: (hidden: boolean) => void
  onOpen: (panel: ReadingPanel, opener: HTMLButtonElement | null) => void
}

function guardActivation(event: KeyboardEvent<HTMLElement>) {
  if (isAdvanceKey(event.key) && ignoresShortcut(event.nativeEvent)) event.preventDefault()
}

export function ReadingHud({ dialogue, controls, hideRef, restoreRef, onToggleAuto, onHide, onOpen }: Props) {
  const backlogRef = useRef<HTMLButtonElement>(null)
  const settingsRef = useRef<HTMLButtonElement>(null)
  if (controls.hudHidden) {
    return <div className={styles.restoreHud} onKeyDownCapture={guardActivation}>
      <ActionButton ref={restoreRef} label="Hiện menu" onActivate={() => onHide(false)} />
    </div>
  }
  return (
    <nav className={styles.readingHud} aria-label="Điều khiển đọc" onKeyDownCapture={guardActivation}>
      {dialogue && <button type="button" className={styles.autoToggle} aria-pressed={controls.auto} onClick={onToggleAuto}>
        Tự động <span aria-hidden="true">{controls.auto ? 'Bật' : 'Tắt'}</span>
      </button>}
      <ActionButton ref={backlogRef} label="Nhật ký" onActivate={() => onOpen('backlog', backlogRef.current)} />
      <ActionButton ref={settingsRef} label="Cài đặt" onActivate={() => onOpen('settings', settingsRef.current)} />
      {dialogue && <ActionButton ref={hideRef} label="Ẩn menu" onActivate={() => onHide(true)} />}
    </nav>
  )
}
