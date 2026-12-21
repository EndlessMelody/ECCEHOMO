// Eliora's quiet rail at the lower left of the dialogue (Glass UI §4–5). Wide screens show the
// medallion, name and three stat marks; narrow screens keep only the two triggers.
import type { PsycheView } from '../contracts/view'
import { IconButton } from './kit/IconButton'
import { Icon } from './kit/Icons'
import styles from './psyche.module.css'

export type PsycheTab = 'stats' | 'inventory'

export function CharacterRail({ psyche, onOpen, decorative = false }: {
  psyche: PsycheView
  onOpen?: (tab: PsycheTab, opener: HTMLButtonElement) => void
  /** Settings preview: the same look, nothing to press. */
  decorative?: boolean
}) {
  const held = psyche.items.reduce((sum, item) => sum + item.count, 0)
  const summary = psyche.stats.map((stat) => (
    <span key={stat.id} className={styles.railStat} data-stat={stat.id}>
      <span className={styles.railLatin}>{stat.latin.slice(0, 1)}</span>
      <span className={styles.railMeter}><i style={{ inlineSize: `${(stat.value / stat.max) * 100}%` }} /></span>
    </span>
  ))
  return (
    <div className={styles.rail} data-testid={decorative ? undefined : 'character-rail'}>
      <div className={styles.railIdentity} aria-hidden="true">
        <span className={styles.railName}>{psyche.character}</span>
        <span className={styles.railStats}>{summary}</span>
      </div>
      <div className={styles.railTriggers}>
        {decorative ? <>
          <span className={styles.railGhost} aria-hidden="true"><Icon name="profile" size={20} /></span>
          <span className={styles.railGhost} aria-hidden="true"><Icon name="bag" size={20} /></span>
        </> : <>
          <IconButton label={`Hồ sơ ${psyche.character}`} icon="profile" size="small" testId="rail-profile"
            onActivate={(button) => onOpen?.('stats', button)} />
          <span className={styles.bagSlot}>
            <IconButton label={held ? `Hành trang · ${held} vật phẩm` : 'Hành trang'} icon="bag" size="small" testId="rail-bag"
              onActivate={(button) => onOpen?.('inventory', button)} />
            {held > 0 && <span className={styles.badge} aria-hidden="true">{held}</span>}
          </span>
        </>}
      </div>
    </div>
  )
}
