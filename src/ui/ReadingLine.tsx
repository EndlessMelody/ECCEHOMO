import { useRef, useSyncExternalStore, type MouseEvent, type ReactNode, type RefObject } from 'react'
import type { ReadingView, ViewModel } from '../contracts/view'
import { Rosette, Rule } from './kit/Ornaments'
import { ignoresShortcut, isAdvanceKey } from './readingInput'
import { isNarrator, speakerName } from './speakerName'
import styles from './reading.module.css'

type Props = {
  vm: Extract<ViewModel, { screen: 'dialogue' }>
  reading: ReadingView
  primaryRef: RefObject<HTMLButtonElement | null>
  consumesChoiceClick: (event: MouseEvent) => boolean
  advance: () => void
}

/**
 * The dialogue presentation itself: nameplate, the line as revealed so far, and an end slot.
 * Shared by the reading screen and the Settings preview so the preview is the real thing.
 */
export function DialogueBand({ name, narration, text, revealed, lineKey, children, preview = false }: {
  name: string
  narration: boolean
  /** Full line, laid out invisibly so the box never jumps while it reveals. */
  text: string
  revealed: string
  /** Changes per line; restarts the fade-in reveal effect. */
  lineKey: string
  children?: ReactNode
  preview?: boolean
}) {
  return (
    <div className={styles.band} data-preview={preview || undefined}>
      <p className={styles.nameplate} data-testid={preview ? undefined : 'speaker'} aria-hidden="true" hidden={narration}>
        <Rosette />
        <span className={styles.name}>{name}</span>
        <Rule className={styles.nameRule} />
      </p>
      <p key={lineKey} className={styles.line} data-testid={preview ? undefined : 'line'} aria-hidden="true">
        <span className={styles.measure}>{text}</span>
        <span data-testid={preview ? undefined : 'line-text'}>{revealed}</span>
      </p>
      {children}
    </div>
  )
}

export function ReadingLine({ vm, reading, primaryRef, consumesChoiceClick, advance }: Props) {
  const snapshot = useSyncExternalStore(reading.subscribe, reading.getSnapshot)
  const armed = useRef(false)
  const narration = isNarrator(vm.speaker)

  function onClick(event: MouseEvent<HTMLElement>) {
    if (!armed.current) return
    armed.current = false
    if ((event.target as Element).closest('button,a,input,textarea,select,[contenteditable]')) return
    if (window.getSelection()?.isCollapsed === false) return
    advance()
  }

  // The whole scene is the reading surface; only the band at the bottom is drawn.
  return (
    <section className={styles.dialogueScene} aria-label="Lời thoại"
      data-reading-phase={snapshot.complete ? 'waiting' : 'revealing'}
      data-narration={narration || undefined}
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
      <DialogueBand name={speakerName(vm.speaker)} narration={narration} text={vm.text} revealed={snapshot.text} lineKey={vm.key}>
        <button ref={primaryRef} type="button" className={styles.advance} aria-label="Tiếp" onClick={advance}>
          <span aria-hidden="true" />
        </button>
      </DialogueBand>
    </section>
  )
}
