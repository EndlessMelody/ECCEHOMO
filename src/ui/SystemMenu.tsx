// In-run system menu (P-004): a typographic list over the dimmed scene.
// Non-modal on purpose: dialogs it opens return focus to the item that opened them.
import { useEffect, useRef } from 'react'
import { Diamond, Rule } from './kit/Ornaments'
import styles from './systemMenu.module.css'

export type SystemMenuItem = {
  id: string
  label: string
  disabled?: boolean
  hint?: string
  tone?: 'leave'
}

type Props = {
  groups: readonly (readonly SystemMenuItem[])[]
  onClose: () => void
  onSelect: (id: string, opener: HTMLButtonElement | null) => void
  lastSave?: string
}

function Item({ item, first, onSelect }: { item: SystemMenuItem; first: boolean; onSelect: Props['onSelect'] }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (first) ref.current?.focus() }, [first])
  return (
    <li>
      <button ref={ref} type="button" className={styles.item} data-tone={item.tone} disabled={item.disabled}
        onClick={(event) => onSelect(item.id, event.currentTarget)}>
        <Diamond className={styles.marker} />
        <span>{item.label}</span>
        {item.hint && <kbd className={styles.hint}>{item.hint}</kbd>}
      </button>
    </li>
  )
}

export function SystemMenu({ groups, onClose, onSelect, lastSave }: Props) {
  return (
    <div className={styles.layer}>
      <div className={styles.dim} aria-hidden="true" onClick={onClose} />
      <nav id="system-menu" className={styles.menu} aria-label="Menu hệ thống">
        <p className={styles.eyebrow}>Tạm dừng</p>
        <p className={styles.title}>ECCE HOMO</p>
        <ul className={styles.list}>
          {groups.map((group, g) => (
            <li key={g} className={styles.group}>
              {g > 0 && <Rule className={styles.groupRule} />}
              <ul>{group.map((item, i) => <Item key={item.id} item={item} first={g === 0 && i === 0} onSelect={onSelect} />)}</ul>
            </li>
          ))}
        </ul>
        {lastSave && <p className={styles.lastSave}>Bản lưu gần nhất · {lastSave}</p>}
        <p className={styles.keys} aria-hidden="true"><kbd>Esc</kbd> Đóng · <kbd>Chuột phải</kbd> Menu</p>
      </nav>
    </div>
  )
}
