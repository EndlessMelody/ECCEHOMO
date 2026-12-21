// Psyche details (Glass UI §5). Opening it pauses Auto, Skip and the reveal through the 'psyche'
// overlay, exactly like Nhật ký and Cài đặt.
import { useId, useState, type KeyboardEvent } from 'react'
import type { Settings } from '../contracts/settings'
import type { PsycheView } from '../contracts/view'
import { ActionButton } from './kit/ActionButton'
import { Icon } from './kit/Icons'
import { ReadingDialog } from './kit/ReadingControls'
import type { PsycheTab } from './CharacterRail'
import readingStyles from './reading.module.css'
import styles from './psyche.module.css'

const tabs: readonly [PsycheTab, string][] = [['stats', 'Chỉ số'], ['inventory', 'Hành trang']]
const signed = (n: number) => (n > 0 ? '+' + n : String(n))

export function PsychePanel({ psyche, initialTab, accessibility, close }: {
  psyche: PsycheView; initialTab: PsycheTab; accessibility: Settings['accessibility']; close: () => void
}) {
  const [tab, setTab] = useState<PsycheTab>(initialTab)
  const id = useId()
  const label = `Hồ sơ ${psyche.character}`
  function keyTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + 1) % tabs.length
    setTab(tabs[next][0])
    document.getElementById(id + '-' + tabs[next][0])?.focus()
  }
  return (
    <ReadingDialog label={label} close={close} width="min(46rem, 94vw)" accessibility={accessibility}>
      <section className={readingStyles.readingPanel} data-testid="psyche-panel">
        <header className={readingStyles.panelHeader}>
          <h2><span className={styles.panelEyebrow}>Psyche</span>{psyche.character}</h2>
          <ActionButton label="Đóng" onActivate={close} />
        </header>
        <div className={styles.tabs} role="tablist" aria-label="Hồ sơ">
          {tabs.map(([key, text], index) => (
            <button key={key} id={id + '-' + key} type="button" role="tab" aria-selected={tab === key} tabIndex={tab === key ? 0 : -1}
              aria-controls={id + '-panel'} onClick={() => setTab(key)} onKeyDown={(event) => keyTab(event, index)}>{text}</button>
          ))}
        </div>
        <div id={id + '-panel'} role="tabpanel" aria-labelledby={id + '-' + tab} tabIndex={0} className={styles.tabPanel}>
          {tab === 'stats' ? <>
            <ul className={styles.stats}>
              {psyche.stats.map((stat) => (
                <li key={stat.id} data-stat={stat.id}>
                  <div className={styles.statHead}>
                    <span className={styles.statName}>{stat.label}<span lang="la" className={styles.statLatin}>{stat.latin}</span></span>
                    <span className={styles.statValue} data-testid={'stat-' + stat.id}>{stat.value}<span aria-hidden="true"> / </span><span className="visually-hidden"> trên </span>{stat.max}</span>
                  </div>
                  <div className={styles.meter} role="meter" aria-label={stat.label} aria-valuemin={0} aria-valuemax={stat.max} aria-valuenow={stat.value}>
                    {Array.from({ length: stat.max }, (_, i) => <i key={i} data-on={i < stat.value || undefined} />)}
                  </div>
                  {stat.lastCause && <p className={styles.cause}>{signed(stat.lastDelta)} · {stat.lastCause}</p>}
                </li>
              ))}
            </ul>
            <h3 className={readingStyles.groupTitle}>Những lựa chọn đã định hình {psyche.character}</h3>
            {psyche.history.length
              ? <ol className={styles.history}>{psyche.history.map((entry, i) => <li key={i}>{entry}</li>)}</ol>
              : <p className={styles.empty}>Chưa có lựa chọn nào.</p>}
          </> : <>
            <h3 className={readingStyles.groupTitle}>Vật phẩm</h3>
            {psyche.items.length ? <ul className={styles.items}>
              {psyche.items.map((item) => (
                <li key={item.id} data-item={item.id} data-state={item.state}>
                  <Icon name="key" />
                  <div>
                    <p className={styles.itemName}>{item.label}<span className={styles.count} data-testid={'count-' + item.id}>× {item.count}</span></p>
                    <p className={styles.note}>{item.note}</p>
                  </div>
                </li>
              ))}
            </ul> : <p className={styles.empty}>Hành trang còn trống.</p>}
            <h3 className={readingStyles.groupTitle}>Ký ức</h3>
            <ul className={styles.items}>
              {psyche.memories.map((memory) => (
                <li key={memory.id} data-memory={memory.id} data-unlocked={memory.unlocked}>
                  <Icon name="memory" />
                  <div>
                    <p className={styles.itemName}>{memory.unlocked ? memory.label : 'Ký ức chưa mở'}
                      <span className={styles.state}>{memory.unlocked ? 'Đã mở khóa' : 'Còn khóa'}</span></p>
                    <p className={styles.note}>{memory.note}</p>
                  </div>
                </li>
              ))}
            </ul>
          </>}
        </div>
        <footer className={readingStyles.panelFooter}>
          <span className={styles.paused}>Tự động và Bỏ qua tạm dừng khi xem hồ sơ.</span>
          <ActionButton label="Trở lại đọc" variant="primary" onActivate={close} />
        </footer>
      </section>
    </ReadingDialog>
  )
}
