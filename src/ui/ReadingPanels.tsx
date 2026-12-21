import { useLayoutEffect, useRef } from 'react'
import type { PsycheView, ReadingControlsSnapshot, ReadingView } from '../contracts/view'
import type { PsycheTab } from './CharacterRail'
import { PsychePanel } from './PsychePanel'
import { ActionButton } from './kit/ActionButton'
import { ReadingDialog } from './kit/ReadingControls'
import { SettingsPanel } from './settings/SettingsPanel'
import { isNarrator, speakerName } from './speakerName'
import styles from './reading.module.css'

export type ReadingPanel = 'settings' | 'backlog' | 'info' | 'psyche'

function Backlog({ entries }: { entries: ReadingControlsSnapshot['backlog'] }) {
  const list = useRef<HTMLOListElement>(null)
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [])
  if (!entries.length) return <p>Chưa có lời thoại đã đọc.</p>
  return (
    <ol ref={list} className={styles.backlog} tabIndex={0} aria-label="Lời thoại và lựa chọn đã đọc">
      {entries.map((entry) => (
        <li key={entry.key} data-kind={entry.kind} data-narration={entry.kind === 'line' && isNarrator(entry.speaker) || undefined}>
          {entry.kind === 'choice' ? <strong>Lựa chọn</strong>
            : !isNarrator(entry.speaker) && <strong>{speakerName(entry.speaker)}</strong>}
          <span>{entry.text}</span>
        </li>
      ))}
    </ol>
  )
}

export function ReadingPanels({ panel, controls, reading, close, psyche, psycheTab = 'stats' }: {
  panel: ReadingPanel; controls: ReadingControlsSnapshot; reading: ReadingView; close: () => void
  psyche?: PsycheView; psycheTab?: PsycheTab
}) {
  if (panel === 'settings') return <SettingsPanel controls={controls} reading={reading} close={close} psyche={psyche} />
  if (panel === 'psyche' && psyche) {
    return <PsychePanel psyche={psyche} initialTab={psycheTab} accessibility={controls.settings.accessibility} close={close} />
  }
  const label = panel === 'backlog' ? 'Nhật ký' : 'Thông tin'
  return (
    <ReadingDialog label={label} close={close} accessibility={controls.settings.accessibility}>
      <section className={styles.readingPanel}>
        <header className={styles.panelHeader}>
          <h2>{label}</h2>
          <ActionButton label="Đóng" onActivate={close} />
        </header>
        {panel === 'backlog' ? <>
          <Backlog entries={controls.backlog} />
          <footer className={styles.panelFooter}>
            <ActionButton label="Trở lại hiện tại" variant="primary" onActivate={close} />
          </footer>
        </> : <>
          <h3 className={styles.groupTitle}>ECCE HOMO</h3>
          <p>Một bản kinh chiều tan vỡ</p>
          <p>Bản chơi thử tương tác</p>
        </>}
      </section>
    </ReadingDialog>
  )
}
