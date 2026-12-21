import { useId, type FocusEvent, type PointerEvent, type ReactNode } from 'react'
import type { EnvironmentFocus, SlotView } from '../contracts/view'
import { useCaption } from './kit/caption'
import { Caption, IconButton } from './kit/IconButton'
import { Diamond, Rosette, Rule } from './kit/Ornaments'
import { describeSlotTime } from './slotText'
import styles from './titleScreen.module.css'

export type TitleAction = 'continue' | 'start' | 'load' | 'library' | 'settings' | 'info' | 'exit'

type Props = {
  /** The save Tiếp tục resumes: the newest save that passed validation. Null means Bắt đầu leads. */
  continueSlot: SlotView | null
  /** Saves are still being read: the primary capsule stays blank so the wrong CTA never flashes. */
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

const READING = 'Đang đọc dữ liệu lưu…'

function cueOf(target: EventTarget | null): EnvironmentFocus {
  const cue = target instanceof Element ? target.closest<HTMLElement>('[data-cue]')?.dataset.cue : undefined
  return (cue as EnvironmentFocus | undefined) ?? 'none'
}

/**
 * The lobby at rest (Glass UI §1): one primary capsule, a quieter secondary band, then an engraved
 * divider and icon-only utilities. Hierarchy uses size, shape, order and an ornament, not colour alone.
 */
export function TitleScreen({ continueSlot, loading, libraryUnavailable, canExit, onSelect, feedback, onCue }: Props) {
  const resume = !loading && continueSlot !== null
  const metaId = useId()
  const { caption, show } = useCaption()
  const cue = {
    onPointerOver: (event: PointerEvent) => onCue?.(cueOf(event.target)),
    onPointerLeave: () => onCue?.('none'),
    onFocus: (event: FocusEvent) => onCue?.(cueOf(event.target)),
    onBlur: () => onCue?.('none'),
  }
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
        <nav className={styles.menu} aria-label="Menu chính" {...cue}>
          <div className={styles.primaryRow} data-testid="title-primary" data-state={loading ? 'loading' : resume ? 'continue' : 'start'}>
            {loading ? (
              <span className={`${styles.primary} ${styles.pending}`} aria-hidden="true"><Diamond hollow className={styles.primaryMark} /></span>
            ) : (
              <button type="button" className={styles.primary} data-cta="primary" data-action={resume ? 'continue' : 'start'}
                data-cue={resume ? 'continue' : 'start'} aria-describedby={resume ? metaId : undefined}
                onClick={(event) => onSelect(resume ? 'continue' : 'start', event.currentTarget)}>
                <Diamond className={styles.primaryMark} />
                <span>{resume ? 'Tiếp tục' : 'Bắt đầu'}</span>
              </button>
            )}
            {loading && <span className="visually-hidden" role="status">{READING}</span>}
            {resume && <p id={metaId} className={styles.resumeMeta}>{describeContinue(continueSlot)}</p>}
          </div>
          <div className={styles.secondary} role="group" aria-label="Lựa chọn khác">
            {resume && <button type="button" className={styles.secondaryItem} data-action="start" data-cue="start"
              onClick={(event) => onSelect('start', event.currentTarget)}>Bắt đầu</button>}
            {resume && <span className={styles.secondaryDot} aria-hidden="true" />}
            <SecondaryLoad loading={loading} onSelect={onSelect} />
          </div>
          <div className={styles.divider} aria-hidden="true"><Rule direction="in" /><Diamond hollow /><Rule /></div>
          <div className={styles.utility} role="group" aria-label="Tiện ích">
            <span data-cue="library"><IconButton label="Thư viện" icon="library" onCaption={show} testId="title-library"
              disabledReason={libraryUnavailable ?? undefined} onActivate={(button) => onSelect('library', button)} /></span>
            <span data-cue="settings"><IconButton label="Cài đặt" icon="settings" onCaption={show}
              onActivate={(button) => onSelect('settings', button)} /></span>
            <span><IconButton label="Thông tin" icon="info" onCaption={show} onActivate={(button) => onSelect('info', button)} /></span>
            {canExit && <span><IconButton label="Thoát" icon="exit" onCaption={show} onActivate={(button) => onSelect('exit', button)} /></span>}
          </div>
          <Caption caption={caption} className={styles.caption} />
        </nav>
        <div className={styles.feedback}>{feedback}</div>
      </div>
    </section>
  )
}

function SecondaryLoad({ loading, onSelect }: { loading: boolean; onSelect: Props['onSelect'] }) {
  const reasonId = useId()
  return <>
    <button type="button" className={styles.secondaryItem} data-action="load" data-cue="load"
      aria-disabled={loading || undefined} aria-describedby={loading ? reasonId : undefined}
      onClick={(event) => { if (!loading) onSelect('load', event.currentTarget) }}>Tải trò chơi</button>
    {loading && <span id={reasonId} hidden>{READING}</span>}
  </>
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
