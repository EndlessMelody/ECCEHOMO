import type { MouseEvent, RefObject } from 'react'
import type { ViewModel } from '../contracts/view'
import { ignoresShortcut, isAdvanceKey, isEditable } from './readingInput'
import styles from './reading.module.css'

type Props = {
  vm: Extract<ViewModel, { screen: 'choice' }>
  primaryRef: RefObject<HTMLButtonElement | null>
  choose: (optionId: string, event?: MouseEvent) => void
}

export function ReadingChoice({ vm, primaryRef, choose }: Props) {
  return (
    <div className={styles.choiceScene}>
      <section className={`${styles.panel} ${styles.choices}`} role="group" aria-label="Lựa chọn"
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
            className={styles.choice} onClick={(event) => choose(option.id, event)}>
            <span className={styles.number} aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <span>{option.label}</span>
          </button>
        ))}
      </section>
    </div>
  )
}
