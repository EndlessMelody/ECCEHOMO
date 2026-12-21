// Icon-only controls with a click caption (Glass UI). No hover text and no native `title` tooltips:
// the accessible name is the Vietnamese label, and a click or tap shows one short glass caption.
import { useId, type Ref } from 'react'
import type { CaptionState } from './caption'
import { Icon, type IconName } from './Icons'
import styles from './iconButton.module.css'

/** The glass caption itself. Polite live region, so screen readers hear state changes once. */
export function Caption({ caption, className }: { caption: CaptionState; className?: string }) {
  return (
    <div className={`${styles.captionSlot} ${className ?? ''}`} role="status" aria-live="polite" data-testid="glass-caption">
      {caption && <span key={caption.id} className={styles.caption}>{caption.text}</span>}
    </div>
  )
}

type Props = {
  label: string
  icon: IconName
  /** Runs only when the control is enabled. */
  onActivate: (button: HTMLButtonElement) => void
  /** Text for the caption after activation, e.g. "Tự động · Bật". Defaults to the label. */
  caption?: string
  onCaption?: (text: string) => void
  /** Why the control cannot act now. Makes it aria-disabled: focusable, explained, never dispatching. */
  disabledReason?: string
  pressed?: boolean
  expanded?: boolean
  controls?: string
  className?: string
  size?: 'regular' | 'small'
  ref?: Ref<HTMLButtonElement>
  testId?: string
}

export function IconButton({ label, icon, onActivate, caption, onCaption, disabledReason, pressed, expanded, controls, className, size = 'regular', ref, testId }: Props) {
  const reasonId = useId()
  const disabled = disabledReason !== undefined
  return (
    <>
      <button ref={ref} type="button" className={`${styles.button} ${className ?? ''}`} data-size={size} aria-label={label}
        aria-pressed={pressed} aria-expanded={expanded} aria-controls={controls}
        aria-disabled={disabled || undefined} aria-describedby={disabled ? reasonId : undefined} data-testid={testId}
        onClick={(event) => {
          if (disabled) {
            onCaption?.(`${label} · ${disabledReason}`)
            return
          }
          onCaption?.(caption ?? label)
          onActivate(event.currentTarget)
        }}>
        <Icon name={icon} size={size === 'small' ? 20 : 22} />
      </button>
      {disabled && <span id={reasonId} hidden>{disabledReason}</span>}
    </>
  )
}
