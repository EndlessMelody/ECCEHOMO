import { useRef, useSyncExternalStore, type MouseEvent, type RefObject } from 'react'
import type { ReadingView, ViewModel } from '../contracts/view'
import { Rosette, Rule } from './kit/Ornaments'
import { ignoresShortcut, isAdvanceKey } from './readingInput'
import { speakerName } from './speakerName'
import styles from './reading.module.css'

type Props = {
  vm: Extract<ViewModel, { screen: 'dialogue' }>
  reading: ReadingView
  primaryRef: RefObject<HTMLButtonElement | null>
  consumesChoiceClick: (event: MouseEvent) => boolean
  advance: () => void
}

/** Narration has no speaker. The mock graph marks it with an empty or narrator id. */
const narrator = (speaker: string) => speaker.trim() === '' || /^(narrator|narration|NAR)$/i.test(speaker)

export function ReadingLine({ vm, reading, primaryRef, consumesChoiceClick, advance }: Props) {
  const snapshot = useSyncExternalStore(reading.subscribe, reading.getSnapshot)
  const armed = useRef(false)
  const narration = narrator(vm.speaker)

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
      <div className={styles.band}>
        <p className={styles.nameplate} data-testid="speaker" aria-hidden="true" hidden={narration}>
          <Rosette />
          <span className={styles.name}>{speakerName(vm.speaker)}</span>
          <Rule className={styles.nameRule} />
        </p>
        <p className={styles.line} data-testid="line" aria-hidden="true">
          <span className={styles.measure}>{vm.text}</span>
          <span data-testid="line-text">{snapshot.text}</span>
        </p>
        <button ref={primaryRef} type="button" className={styles.advance} aria-label="Tiếp" onClick={advance}>
          <span aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}
