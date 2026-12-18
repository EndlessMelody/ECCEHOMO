import { AlertDialog } from '@astryxdesign/core/AlertDialog'
import { Banner } from '@astryxdesign/core/Banner'
import { Dialog } from '@astryxdesign/core/Dialog'
import { useSyncExternalStore, type ReactNode } from 'react'
import { ActionButton } from './ActionButton'
import styles from '../saveLoad.module.css'

const mobile = '(max-width: 600px), (max-height: 480px), (pointer: coarse) and (max-height: 600px)'
const isMobile = () => window.matchMedia(mobile).matches
function subscribe(onChange: () => void) {
  const query = window.matchMedia(mobile)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

export function SaveDialog({ close, children }: { close: () => void; children: ReactNode }) {
  const fullscreen = useSyncExternalStore(subscribe, isMobile)
  return (
    <Dialog isOpen purpose="form" aria-label="Lưu/Tải" width="min(70rem, 94vw)" maxHeight="90dvh" className={styles.dialog}
      variant={fullscreen ? 'fullscreen' : 'standard'} onOpenChange={(open) => { if (!open) close() }}>
      {children}
    </Dialog>
  )
}

export type Confirmation = {
  title: string
  description: string
  label: string
  action: () => void
  opener?: HTMLButtonElement | null
}

export function Confirm({ request, close }: { request: Confirmation; close: () => void }) {
  return (
    <AlertDialog isOpen title={request.title} description={request.description} cancelLabel="Hủy"
      actionLabel={request.label} onOpenChange={(open) => { if (!open) close() }}
      onAction={() => { close(); request.action() }} />
  )
}

export function VolatileBanner({ canExport, onExport }: { canExport: boolean; onExport: () => void }) {
  return (
    <Banner role="alert" status="warning" title="Phiên này chỉ lưu tạm"
      endContent={<ActionButton label="Xuất bản lưu" isDisabled={!canExport} onActivate={onExport} />} />
  )
}
