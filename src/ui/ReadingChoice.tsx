import { useId, type MouseEvent, type RefObject } from 'react'
import type { ViewModel } from '../contracts/view'
import { ignoresShortcut, isAdvanceKey, isEditable } from './readingInput'
import styles from './reading.module.css'

type Props = {
  vm: Extract<ViewModel, { screen: 'choice' }>
  primaryRef: RefObject<HTMLButtonElement | null>
  choose: (optionId: string, event?: MouseEvent) => void
  /** What each option means for Eliora (Psyche content mapping); shown under the label. */
  offers?: Readonly<Record<string, string>>
}

const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']

export function ReadingChoice({ vm, primaryRef, choose, offers = {} }: Props) {
  const hintId = useId()
  return (
    <div className={styles.choiceScene}>
      <section className={styles.choices} role="group" aria-label="Lựa chọn"
        onKeyDownCapture={(event) => {
          if (isAdvanceKey(event.key) && ignoresShortcut(event.nativeEvent)) event.preventDefault()
        }}
        onKeyDown={(event) => {
          if (ignoresShortcut(event.nativeEvent) || isEditable(event.target) || !/^[1-9]$/.test(event.key)) return
          const option = vm.options[Number(event.key) - 1]
          if (!option) return
          event.preventDefault()
          choose(option.id)
        }}>
        {vm.options.map((option, i) => (
          <button key={option.id} ref={i === 0 ? primaryRef : undefined} type="button"
            className={styles.choice} style={{ animationDelay: `${i * 90}ms` }}
            aria-describedby={offers[option.id] ? `${hintId}-${option.id}` : undefined}
            onClick={(event) => choose(option.id, event)}>
            <span className={`${styles.cap} ${styles.capStart}`} aria-hidden="true" />
            <span className={`${styles.cap} ${styles.capEnd}`} aria-hidden="true" />
            <span className={styles.number} aria-hidden="true">{roman[i] ?? i + 1}</span>
            <span className={styles.choiceLabel}>{option.label}
              {offers[option.id] && <small className={styles.choiceOffer} aria-hidden="true">{offers[option.id]}</small>}
            </span>
          </button>
        ))}
      </section>
      {vm.options.map((option) => offers[option.id] &&
        <span key={option.id} id={`${hintId}-${option.id}`} hidden>{offers[option.id]}</span>)}
    </div>
  )
}
