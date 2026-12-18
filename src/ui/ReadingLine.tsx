import { useRef, useSyncExternalStore, type MouseEvent, type RefObject } from 'react'
import type { ReadingView, ViewModel } from '../contracts/view'
import { ActionButton } from './kit/ActionButton'
import { ignoresShortcut, isAdvanceKey } from './readingInput'
import styles from './reading.module.css'

type Props = {
  vm: Extract<ViewModel, { screen: 'dialogue' }>
  reading: ReadingView
  primaryRef: RefObject<HTMLButtonElement | null>
  consumesChoiceClick: (event: MouseEvent) => boolean
  advance: () => void
}

export function ReadingLine({ vm, reading, primaryRef, consumesChoiceClick, advance }: Props) {
  const snapshot = useSyncExternalStore(reading.subscribe, reading.getSnapshot)
  const armed = useRef(false)

  function onClick(event: MouseEvent<HTMLElement>) {
    if (!armed.current) return
    armed.current = false
    if ((event.target as Element).closest('button,a,input,textarea,select,[contenteditable]')) return
    if (window.getSelection()?.isCollapsed === false) return
    advance()
  }

  return (
    <div className={styles.dialogueScene}>
      <section className={`${styles.panel} ${styles.dialogue}`} aria-label="Lời thoại"
        data-reading-phase={snapshot.complete ? 'waiting' : 'revealing'}
        onPointerDown={(event) => { armed.current = event.isPrimary && event.button === 0 }}
        onPointerCancel={() => { armed.current = false }} onClick={onClick}
        onClickCapture={(event) => {
          if (!consumesChoiceClick(event)) return
          armed.current = false
          event.preventDefault()
          event.stopPropagation()
        }}
        onKeyDownCapture={(event) => {
          if (isAdvanceKey(event.key) && ignoresShortcut(event.nativeEvent)) event.preventDefault()
        }}>
        <p className={styles.nameplate} data-testid="speaker" aria-hidden="true">{vm.speaker}</p>
        <p className={styles.line} data-testid="line" aria-hidden="true">
          <span className={styles.measure}>{vm.text}</span>
          <span data-testid="line-text">{snapshot.text}</span>
        </p>
        <div className={styles.advance}>
          <ActionButton ref={primaryRef} label="Tiếp" onActivate={advance} />
        </div>
      </section>
    </div>
  )
}
