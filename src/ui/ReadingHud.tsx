import { type KeyboardEvent, type ReactNode, type RefObject, useRef } from 'react'
import type { ReadingControlsSnapshot } from '../contracts/view'
import { ignoresShortcut, isAdvanceKey } from './readingInput'
import type { ReadingPanel } from './ReadingPanels'
import styles from './reading.module.css'

type Props = {
  dialogue: boolean
  /** Reading screens show the log; the end screen only offers the menu. */
  navigation: boolean
  controls: ReadingControlsSnapshot
  menuOpen: boolean
  hideRef: RefObject<HTMLButtonElement | null>
  restoreRef: RefObject<HTMLButtonElement | null>
  menuRef: RefObject<HTMLButtonElement | null>
  onToggleAuto: () => void
  onHide: (hidden: boolean) => void
  onOpen: (panel: ReadingPanel, opener: HTMLButtonElement | null) => void
  onToggleMenu: () => void
}

function guardActivation(event: KeyboardEvent<HTMLElement>) {
  if (isAdvanceKey(event.key) && ignoresShortcut(event.nativeEvent)) event.preventDefault()
}

const Sep = () => <span className={styles.quickSep} aria-hidden="true" />

/** The quiet bottom-right cluster: Nhật ký · Tự động · Menu. Everything else lives in the system menu. */
export function ReadingHud({ dialogue, navigation, controls, menuOpen, hideRef, restoreRef, menuRef, onToggleAuto, onHide, onOpen, onToggleMenu }: Props) {
  const backlogRef = useRef<HTMLButtonElement>(null)
  if (controls.hudHidden && navigation) {
    return <div className={styles.restoreHud} onKeyDownCapture={guardActivation}>
      <button ref={restoreRef} type="button" className={styles.quickButton} onClick={() => onHide(false)}>Hiện menu</button>
    </div>
  }
  const items: ReactNode[] = []
  if (navigation) items.push(
    <button key="log" ref={backlogRef} type="button" className={styles.quickButton}
      onClick={() => onOpen('backlog', backlogRef.current)}>Nhật ký</button>,
  )
  if (dialogue) items.push(
    <button key="auto" type="button" className={styles.quickButton} aria-pressed={controls.auto} onClick={onToggleAuto}>
      Tự động
    </button>,
  )
  items.push(
    <button key="menu" ref={menuRef} type="button" className={styles.quickButton} aria-expanded={menuOpen}
      aria-controls="system-menu" onClick={onToggleMenu}>Menu</button>,
  )
  return (
    <nav className={styles.readingHud} aria-label="Điều khiển đọc" onKeyDownCapture={guardActivation}>
      {items.flatMap((item, i) => (i === 0 ? [item] : [<Sep key={`sep-${i}`} />, item]))}
      {dialogue && <button ref={hideRef} type="button" className={`${styles.quickButton} ${styles.quickHide}`}
        onClick={() => onHide(true)} aria-label="Ẩn menu" title="Ẩn giao diện (H)">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4">
          <path d="M2.5 12c2.6-3.6 5.8-5.4 9.5-5.4s6.9 1.8 9.5 5.4c-2.6 3.6-5.8 5.4-9.5 5.4S5.1 15.6 2.5 12Z" />
          <path d="M9.2 12 12 9.2 14.8 12 12 14.8Z" fill="currentColor" stroke="none" /><path d="M4 20 20 4" />
        </svg>
      </button>}
    </nav>
  )
}
