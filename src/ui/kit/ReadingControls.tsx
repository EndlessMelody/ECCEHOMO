import { Dialog } from '@astryxdesign/core/Dialog'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Slider } from '@astryxdesign/core/Slider'
import { Switch } from '@astryxdesign/core/Switch'
import { useId, useSyncExternalStore, type ReactNode } from 'react'
import type { GraphicsQuality } from '../../contracts/view'
import styles from '../reading.module.css'

const compact = '(max-width: 600px), (max-height: 480px)'
const isCompact = () => window.matchMedia(compact).matches
function subscribe(listener: () => void) {
  const query = window.matchMedia(compact)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

export function ReadingDialog({ label, close, children }: { label: string; close: () => void; children: ReactNode }) {
  const fullscreen = useSyncExternalStore(subscribe, isCompact)
  return (
    <Dialog isOpen purpose="form" variant={fullscreen ? 'fullscreen' : 'standard'}
      aria-label={label} width="min(42rem, 94vw)" maxHeight="85dvh"
      className={styles.readingDialog} onOpenChange={(open) => { if (!open) close() }}>
      {children}
    </Dialog>
  )
}

export function ReadingSpeed({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slider label="Tốc độ chữ" min={15} max={90} step={1} width="100%" value={value}
    controlClassName="reading-speed-track" controlStyle={{ minBlockSize: 44 }} valueDisplay="text" formatValue={(speed) => `${speed} ký tự/giây`} onChange={onChange} />
}

export function ReadingSwitch({ label, value, onChange }: {
  label: string
  value: boolean
  onChange: (value: boolean) => void
}) {
  return <Switch label={label} value={value} onChange={onChange} width="100%" labelPosition="start" labelSpacing="spread" />
}

const qualityLabels: readonly [GraphicsQuality, string][] = [
  ['auto', 'Tự động'], ['high', 'Cao'], ['medium', 'Vừa'], ['low', 'Thấp'], ['off', 'Tắt'],
]

/** Five-way choice for the 3D cathedral. "Tắt" keeps the static backdrop. */
export function ReadingQuality({ value, onChange }: { value: GraphicsQuality; onChange: (value: GraphicsQuality) => void }) {
  const hintId = useId()
  // Equal-width segments truncate "Tự động" on a phone; let them hug their labels there.
  const compactLayout = useSyncExternalStore(subscribe, isCompact)
  return (
    <div className={styles.quality}>
      <span className={styles.qualityLabel} aria-hidden="true">Chất lượng đồ họa</span>
      <SegmentedControl label="Chất lượng đồ họa" value={value} layout={compactLayout ? 'hug' : 'fill'} aria-describedby={hintId}
        onChange={(next) => onChange(next as GraphicsQuality)}>
        {qualityLabels.map(([quality, label]) => <SegmentedControlItem key={quality} value={quality} label={label} />)}
      </SegmentedControl>
      <p id={hintId} className={styles.qualityHint}>Tự động chọn theo máy. Tắt dùng nền tĩnh, nhẹ nhất.</p>
    </div>
  )
}
