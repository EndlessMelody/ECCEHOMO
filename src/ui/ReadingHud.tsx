import { type KeyboardEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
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
  onToggleSkip: () => void
  onQuickSave: () => void
  canQuickSave: boolean
  blocked: boolean
  onHide: (hidden: boolean) => void
  onOpen: (panel: ReadingPanel, opener: HTMLButtonElement | null) => void
  onToggleMenu: () => void
}

function guardActivation(event: KeyboardEvent<HTMLElement>) {
  if (isAdvanceKey(event.key) && ignoresShortcut(event.nativeEvent)) event.preventDefault()
}

const Sep = () => <span className={styles.quickSep} aria-hidden="true" />

export function ReadingHud({ dialogue, navigation, controls, menuOpen, hideRef, restoreRef, menuRef, onToggleAuto, onToggleSkip, onQuickSave, canQuickSave, blocked, onHide, onOpen, onToggleMenu }: Props) {
  const { gameplay, accessibility } = controls.settings
  const minimal = gameplay.quickMenu === 'minimal' && !accessibility.persistentQuickMenu
  const expanded = gameplay.quickMenu === 'expanded'
  const [idle, setIdle] = useState(false)
  const autoHide = dialogue && !blocked && gameplay.quickMenuAutoHide && !accessibility.persistentQuickMenu
  useEffect(() => {
    if (!autoHide) return
    let timer: number
    const wake = () => {
      setIdle(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), gameplay.quickMenuDelay * 1000)
    }
    wake()
    window.addEventListener('pointermove', wake, { passive: true })
    window.addEventListener('pointerdown', wake, { passive: true })
    window.addEventListener('keydown', wake)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [autoHide, gameplay.quickMenuDelay])
  const backlogRef = useRef<HTMLButtonElement>(null)
  if (controls.hudHidden && navigation) {
    return <div className={styles.restoreHud} onKeyDownCapture={guardActivation}>
      <button ref={restoreRef} type="button" className={styles.quickButton} onClick={() => onHide(false)}>Hiện menu</button>
    </div>
  }
  const items: ReactNode[] = []
  if (navigation && !minimal) items.push(
    <button key="log" ref={backlogRef} type="button" className={styles.quickButton}
      onClick={() => onOpen('backlog', backlogRef.current)}>Nhật ký</button>,
  )
  if (dialogue && !minimal) items.push(
    <button key="auto" type="button" className={styles.quickButton} aria-pressed={controls.auto} onClick={onToggleAuto}>
      Tự động
    </button>,
    <button key="skip" type="button" className={styles.quickButton} aria-pressed={controls.skip || controls.skipHeld}
      aria-disabled={!controls.currentRead && !controls.skip}
      title="Chỉ bỏ qua lời thoại đã đọc"
      onClick={() => { if (controls.currentRead || controls.skip) onToggleSkip() }}>
      Bỏ qua
    </button>,
  )
  if (navigation && expanded) items.push(
    <button key="save" type="button" className={styles.quickButton} disabled={!canQuickSave} onClick={onQuickSave}>Lưu nhanh</button>,
    <button key="settings" type="button" className={styles.quickButton}
      onClick={(event) => onOpen('settings', event.currentTarget)}>Cài đặt</button>,
  )
  items.push(
    <button key="menu" ref={menuRef} type="button" className={styles.quickButton} aria-expanded={menuOpen}
      aria-controls={menuOpen ? 'system-menu' : undefined} onClick={onToggleMenu}>Menu</button>,
  )
  return (
    <nav className={styles.readingHud} aria-label="Điều khiển đọc"
      data-idle={autoHide && idle && !controls.auto && !controls.skip && !controls.skipHeld} data-expanded={expanded} onKeyDownCapture={guardActivation}>
      {items.flatMap((item, i) => (i === 0 ? [item] : [<Sep key={`sep-${i}`} />, item]))}
      {dialogue && !minimal && <button ref={hideRef} type="button" className={`${styles.quickButton} ${styles.quickHide}`}
        onClick={() => onHide(true)} aria-label="Ẩn menu" title="Ẩn giao diện">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4">
          <path d="M2.5 12c2.6-3.6 5.8-5.4 9.5-5.4s6.9 1.8 9.5 5.4c-2.6 3.6-5.8 5.4-9.5 5.4S5.1 15.6 2.5 12Z" />
          <path d="M9.2 12 12 9.2 14.8 12 12 14.8Z" fill="currentColor" stroke="none" /><path d="M4 20 20 4" />
        </svg>
      </button>}
    </nav>
  )
}
