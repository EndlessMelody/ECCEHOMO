import type { ReadingControlsSnapshot, ReadingView } from '../contracts/view'
import { ActionButton } from './kit/ActionButton'
import { ReadingDialog, ReadingQuality, ReadingSpeed, ReadingSwitch } from './kit/ReadingControls'
import { speakerName } from './speakerName'
import styles from './reading.module.css'

export type ReadingPanel = 'settings' | 'backlog'

type Props = {
  panel: ReadingPanel
  controls: ReadingControlsSnapshot
  reading: ReadingView
  close: () => void
}

export function ReadingPanels({ panel, controls, reading, close }: Props) {
  const label = panel === 'settings' ? 'Cài đặt' : 'Nhật ký'
  return (
    <ReadingDialog label={label} close={close}>
      <section className={styles.readingPanel}>
        <header className={styles.panelHeader}>
          <h2>{label}</h2>
          <ActionButton label="Đóng" onActivate={close} />
        </header>
        {panel === 'settings' ? (
          <>
            <h3 className={styles.groupTitle}>Văn bản</h3>
            <div className={styles.setting}>
              <ReadingSpeed value={controls.settings.speed} onChange={(speed) => reading.setSettings({ speed })} />
            </div>
            <div className={styles.setting}>
              <ReadingSwitch label="Hiện ngay" value={controls.settings.instant}
                onChange={(instant) => reading.setSettings({ instant })} />
            </div>
            <h3 className={styles.groupTitle}>Trợ năng</h3>
            <div className={styles.setting}>
              <ReadingSwitch label="Giảm chuyển động" value={controls.settings.reducedMotion}
                onChange={(reducedMotion) => reading.setSettings({ reducedMotion })} />
              {controls.systemReducedMotion && <p>Thiết bị đang bật giảm chuyển động.</p>}
            </div>
            <h3 className={styles.groupTitle}>Đồ họa</h3>
            <div className={styles.setting}>
              <ReadingQuality value={controls.settings.graphics} onChange={(graphics) => reading.setSettings({ graphics })} />
            </div>
            <footer className={styles.panelFooter}>
              <ActionButton label="Khôi phục mặc định" onActivate={reading.resetSettings} />
              <ActionButton label="Xong" variant="primary" onActivate={close} />
            </footer>
          </>
        ) : (
          <>
            {controls.backlog.length === 0
              ? <p>Chưa có lời thoại đã đọc.</p>
              : <ol className={styles.backlog}>
                  {controls.backlog.map((entry) => (
                    <li key={entry.key}>
                      <strong>{speakerName(entry.speaker)}</strong>
                      <span>{entry.text}</span>
                    </li>
                  ))}
                </ol>}
            <footer className={styles.panelFooter}>
              <ActionButton label="Trở lại hiện tại" variant="primary" onActivate={close} />
            </footer>
          </>
        )}
      </section>
    </ReadingDialog>
  )
}
