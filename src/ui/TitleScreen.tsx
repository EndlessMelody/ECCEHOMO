import { useRef, type ReactNode, type Ref } from 'react'
import type { EnvironmentFocus } from '../contracts/view'
import { Diamond, Rosette, Rule } from './kit/Ornaments'
import styles from './titleScreen.module.css'

type Props = {
  primaryRef: Ref<HTMLButtonElement>
  canContinue: boolean
  showRecovery: boolean
  canQuickLoad: boolean
  onStart: () => void
  onContinue: () => void
  onSettings: (opener: HTMLButtonElement | null) => void
  onLibrary: (opener: HTMLButtonElement | null) => void
  onRecovery: (opener: HTMLButtonElement | null) => void
  onQuickLoad: () => void
  feedback: ReactNode
  /** Hover and focus hints for the environment layer; purely decorative. */
  onCue?: (focus: EnvironmentFocus) => void
}

function MenuItem({ label, onActivate, buttonRef, cue, onCue }: {
  label: string
  onActivate: () => void
  buttonRef?: Ref<HTMLButtonElement>
  cue: EnvironmentFocus
  onCue?: (focus: EnvironmentFocus) => void
}) {
  return (
    <button ref={buttonRef} type="button" className={styles.item} onClick={onActivate}
      onPointerEnter={() => onCue?.(cue)} onPointerLeave={() => onCue?.('none')}
      onFocus={() => onCue?.(cue)} onBlur={() => onCue?.('none')}>
      <Diamond className={styles.marker} />
      <span>{label}</span>
    </button>
  )
}

export function TitleScreen({
  primaryRef, canContinue, showRecovery, canQuickLoad,
  onStart, onContinue, onSettings, onLibrary, onRecovery, onQuickLoad, feedback, onCue,
}: Props) {
  const settingsRef = useRef<HTMLButtonElement>(null)
  const libraryRef = useRef<HTMLButtonElement>(null)
  const recoveryRef = useRef<HTMLButtonElement>(null)

  return (
    <section className={styles.title} aria-label="Màn hình đầu">
      {/* The rose-window zone of the scene; the wordmark never covers it. */}
      <div className={styles.art} data-testid="title-art" aria-hidden="true">
        <div className={styles.petals}>{petals.map((style, i) => <i key={i} style={style} />)}</div>
      </div>
      <div className={styles.content}>
        <p className={styles.kicker}><Rule direction="in" className={styles.kickerRule} />Một bản kinh chiều tan vỡ</p>
        <h1 className={styles.wordmark} aria-label="ECCEHOMO">
          <span aria-hidden="true">ECCE</span>
          <span aria-hidden="true" className={styles.homo}>HOMO</span>
        </h1>
        <div className={styles.ornament} aria-hidden="true"><Rule direction="in" /><Rosette /><Rule /></div>
        <p className={styles.epigraph}>“Hãy nhìn xem người này&nbsp;— rồi nói cho ta biết, ai là kẻ có tội.”</p>
        <nav className={styles.menu} aria-label="Menu chính">
          <MenuItem buttonRef={primaryRef} label="Bắt đầu" cue="start" onCue={onCue} onActivate={onStart} />
          {canContinue && <MenuItem label="Tiếp tục" cue="continue" onCue={onCue} onActivate={onContinue} />}
          {showRecovery && <MenuItem buttonRef={recoveryRef} label="Phục hồi" cue="load" onCue={onCue} onActivate={() => onRecovery(recoveryRef.current)} />}
          <MenuItem buttonRef={settingsRef} label="Cài đặt" cue="settings" onCue={onCue} onActivate={() => onSettings(settingsRef.current)} />
          <MenuItem buttonRef={libraryRef} label="Lưu/Tải" cue="library" onCue={onCue} onActivate={() => onLibrary(libraryRef.current)} />
          {canQuickLoad && <MenuItem label="Tải nhanh" cue="load" onCue={onCue} onActivate={onQuickLoad} />}
        </nav>
        <div className={styles.feedback}>{feedback}</div>
      </div>
      <p className={styles.edition} aria-hidden="true">Bản demo · Kickstarter</p>
    </section>
  )
}

const petals = Array.from({ length: 14 }, (_, i) => ({
  left: `${8 + ((i * 41) % 90)}%`,
  animationDuration: `${13 + (i * 5) % 10}s`,
  animationDelay: `${-((i * 2.9) % 20)}s`,
}))
