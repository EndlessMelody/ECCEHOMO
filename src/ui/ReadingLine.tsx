import { useLayoutEffect, useRef, useSyncExternalStore, type MouseEvent, type ReactNode, type RefObject } from 'react'
import type { PsycheView, ReadingView, ViewModel } from '../contracts/view'
import { CharacterRail, type PsycheTab } from './CharacterRail'
import { ignoresShortcut, isAdvanceKey } from './readingInput'
import { isNarrator, speakerName } from './speakerName'
import styles from './reading.module.css'

export type DialogueAnchor = Readonly<{ body: number; plate: number }>

type Props = {
  vm: Extract<ViewModel, { screen: 'dialogue' }>
  reading: ReadingView
  primaryRef: RefObject<HTMLButtonElement | null>
  consumesChoiceClick: (event: MouseEvent) => boolean
  advance: () => void
  psyche: PsycheView
  onPsyche: (tab: PsycheTab, opener: HTMLButtonElement) => void
  /** Distances in px from the viewport bottom to the top of the body and of the nameplate row. */
  onAnchor?: (anchor: DialogueAnchor | undefined) => void
}

/**
 * The layered dialogue (Glass UI §4): an amethyst glass body, a rose-glass nameplate joined to it by
 * a gold stem (absent for narration), a quiet character rail at the lower left, the line itself and
 * an inset gold diamond. Shared by the reading screen and the Settings preview so the preview is real.
 */
export function DialogueBand({ name, narration, text, revealed, lineKey, rail, children, preview = false, bodyRef, bandRef }: {
  name: string
  narration: boolean
  /** Full line, laid out invisibly so the box never jumps while it reveals. */
  text: string
  revealed: string
  /** Changes per line; restarts the fade-in reveal effect. */
  lineKey: string
  rail?: ReactNode
  children?: ReactNode
  preview?: boolean
  bodyRef?: RefObject<HTMLDivElement | null>
  bandRef?: RefObject<HTMLDivElement | null>
}) {
  return (
    <div ref={bandRef} className={styles.band} data-preview={preview || undefined} data-narration={narration || undefined}>
      <div className={styles.plateRow} aria-hidden="true">
        <p className={styles.nameplate} data-testid={preview ? undefined : 'speaker'} hidden={narration}>
          <span className={styles.name}>{name}</span>
        </p>
        {!narration && <span className={styles.stem} data-testid={preview ? undefined : 'name-stem'} />}
      </div>
      <div ref={bodyRef} className={styles.body} data-testid={preview ? undefined : 'dialogue-body'}>
        {rail && <div className={styles.railSlot}>{rail}</div>}
        <p key={lineKey} className={styles.line} data-testid={preview ? undefined : 'line'} aria-hidden="true">
          <span className={styles.measure}>{text}</span>
          <span data-testid={preview ? undefined : 'line-text'}>{revealed}</span>
        </p>
        {children}
      </div>
    </div>
  )
}

export function ReadingLine({ vm, reading, primaryRef, consumesChoiceClick, advance, psyche, onPsyche, onAnchor }: Props) {
  const snapshot = useSyncExternalStore(reading.subscribe, reading.getSnapshot)
  const armed = useRef(false)
  const bodyRef = useRef<HTMLDivElement>(null)
  const bandRef = useRef<HTMLDivElement>(null)
  const narration = isNarrator(vm.speaker)

  useLayoutEffect(() => {
    const body = bodyRef.current
    const band = bandRef.current
    if (!body || !band || !onAnchor) return
    // Layout offsets, not getBoundingClientRect: the band enters with a translateY animation, and a
    // transform ending fires no ResizeObserver, so a mid-animation reading would stick.
    const report = () => {
      const scene = band.offsetParent instanceof HTMLElement ? band.offsetParent.getBoundingClientRect().top : 0
      const plateTop = scene + band.offsetTop
      onAnchor({
        body: Math.round(window.innerHeight - (plateTop + body.offsetTop)),
        plate: Math.round(window.innerHeight - plateTop),
      })
    }
    report()
    const observer = new ResizeObserver(report)
    observer.observe(body)
    observer.observe(band)
    window.addEventListener('resize', report)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', report)
      // Choice and end screens have no body; the next line (same commit) reports its own anchor.
      onAnchor(undefined)
    }
  }, [onAnchor])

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
      <DialogueBand name={speakerName(vm.speaker)} narration={narration} text={vm.text} revealed={snapshot.text} lineKey={vm.key}
        bodyRef={bodyRef} bandRef={bandRef} rail={<CharacterRail psyche={psyche} onOpen={onPsyche} />}>
        <button ref={primaryRef} type="button" className={styles.advance} aria-label="Tiếp" onClick={advance}>
          <span aria-hidden="true" />
        </button>
      </DialogueBand>
    </section>
  )
}
