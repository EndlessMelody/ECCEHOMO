import { useId, useRef, type ReactNode } from 'react'
import type { EnvironmentFocus, SlotView } from '../contracts/view'
import { Diamond, Rosette, Rule } from './kit/Ornaments'
import { describeSlotTime } from './slotText'
import styles from './titleScreen.module.css'

export type TitleAction = 'continue' | 'start' | 'load' | 'library' | 'settings' | 'info' | 'exit'

type Props = {
  /** The save Tiếp tục resumes; null hides the entry. */
  continueSlot: SlotView | null
  /** Saves are still being read: Tiếp tục is shown disabled rather than popping in later. */
  loading: boolean
  /** Why Thư viện cannot open, or null when it has content. */
  libraryUnavailable: string | null
  /** Only when the runtime can really close itself (never in a browser tab). */
  canExit: boolean
  onSelect: (action: TitleAction, opener: HTMLButtonElement | null) => void
  feedback: ReactNode
  /** Hover and focus hints for the environment layer; purely decorative. */
  onCue?: (focus: EnvironmentFocus) => void
}

type ItemProps = {
  label: string
  action: TitleAction
  cue: EnvironmentFocus
  onSelect: Props['onSelect']
  onCue?: (focus: EnvironmentFocus) => void
  /** Shown as a tooltip and read as the description; a disabled item explains why. */
  hint?: string
  disabled?: boolean
  waiting?: boolean
}

function MenuItem({ label, action, cue, onSelect, onCue, hint, disabled, waiting }: ItemProps) {
  const own = useRef<HTMLButtonElement | null>(null)
  const hintId = useId()
  return (
    <span className={styles.slot}>
      <button ref={(node) => {
        own.current = node
      }} type="button" className={styles.item} data-action={action}
        tabIndex={waiting ? -1 : undefined} aria-disabled={disabled || undefined} aria-describedby={hint ? hintId : undefined}
        onClick={() => { if (!disabled) onSelect(action, own.current) }}
        onPointerEnter={() => onCue?.(cue)} onPointerLeave={() => onCue?.('none')}
        onFocus={() => onCue?.(cue)} onBlur={() => onCue?.('none')}>
        <Diamond className={styles.marker} />
        <span className={styles.label}>{label}</span>
        <span className={styles.line} aria-hidden="true" />
      </button>
      {hint && <span id={hintId} role="tooltip" className={styles.hint}>{hint}</span>}
    </span>
  )
}

export function TitleScreen({ continueSlot, loading, libraryUnavailable, canExit, onSelect, feedback, onCue }: Props) {
  const resume = continueSlot !== null
  const common = { onSelect, onCue }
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
          {(resume || loading) && (
            <MenuItem {...common} label="Tiếp tục" action="continue" cue="continue"
              disabled={!resume} waiting={!resume} hint={resume ? describeContinue(continueSlot) : 'Đang đọc dữ liệu lưu…'} />
          )}
          <MenuItem {...common} label="Bắt đầu" action="start" cue="start" />
          <MenuItem {...common} label="Tải trò chơi" action="load" cue="load" disabled={loading} waiting={loading}
            hint={loading ? 'Đang đọc dữ liệu lưu…' : undefined} />
          <MenuItem {...common} label="Thư viện" action="library" cue="library"
            disabled={libraryUnavailable !== null} hint={libraryUnavailable ?? undefined} />
          <MenuItem {...common} label="Cài đặt" action="settings" cue="settings" />
          <MenuItem {...common} label="Thông tin" action="info" cue="none" />
          {canExit && <MenuItem {...common} label="Thoát" action="exit" cue="none" />}
        </nav>
        <div className={styles.feedback}>{feedback}</div>
      </div>
      <p className={styles.edition} aria-hidden="true">Bản demo · Kickstarter</p>
    </section>
  )
}

function describeContinue(slot: SlotView) {
  const where = slot.finished ? 'Đã kết thúc' : slot.excerpt ? `“${slot.excerpt}”` : ''
  return [describeSlotTime(slot), where].filter(Boolean).join(' · ')
}

const petals = Array.from({ length: 14 }, (_, i) => ({
  left: `${8 + ((i * 41) % 90)}%`,
  animationDuration: `${13 + (i * 5) % 10}s`,
  animationDelay: `${-((i * 2.9) % 20)}s`,
}))
