import { Dialog } from '@astryxdesign/core/Dialog'
import { useSyncExternalStore, type ReactNode } from 'react'
import type { Settings } from '../../contracts/settings'
import styles from '../reading.module.css'

const compact = '(max-width: 600px), (max-height: 480px)'
const isCompact = () => window.matchMedia(compact).matches
function subscribe(listener: () => void) {
  const query = window.matchMedia(compact)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

export function ReadingDialog({ label, close, children, width = 'min(42rem, 94vw)', accessibility }: {
  label: string; close: () => void; children: ReactNode; width?: string; accessibility: Settings['accessibility']
}) {
  const fullscreen = useSyncExternalStore(subscribe, isCompact)
  return (
    <Dialog isOpen purpose="form" variant={fullscreen ? 'fullscreen' : 'standard'}
      aria-label={label} width={width} maxHeight="85dvh"
      className={styles.readingDialog} onOpenChange={(open) => { if (!open) close() }}>
      <div data-high-contrast={accessibility.highContrast} data-strong-focus={accessibility.strongFocus}
        style={{ fontSize: accessibility.uiScale + '%' }}>{children}</div>
    </Dialog>
  )
}
