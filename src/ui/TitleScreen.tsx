import { useRef, type ReactNode, type Ref } from 'react'
import { ActionButton } from './kit/ActionButton'
import styles from './titleScreen.module.css'

type Props = {
  primaryRef: Ref<HTMLButtonElement>
  canContinue: boolean
  showRecovery: boolean
  canQuickLoad: boolean
  onStart: () => void
  onContinue: () => void
  onSettings: (opener: HTMLButtonElement | null) => void
  onLibrary: (opener: HTMLButtonElement | null) => void
  onRecovery: (opener: HTMLButtonElement | null) => void
  onQuickLoad: () => void
  feedback: ReactNode
}

export function TitleScreen({
  primaryRef, canContinue, showRecovery, canQuickLoad,
  onStart, onContinue, onSettings, onLibrary, onRecovery, onQuickLoad, feedback,
}: Props) {
  const settingsRef = useRef<HTMLButtonElement>(null)
  const libraryRef = useRef<HTMLButtonElement>(null)
  const recoveryRef = useRef<HTMLButtonElement>(null)

  return (
    <section className={styles.title} aria-label="Màn hình đầu">
      <div className={styles.art} data-testid="title-art" aria-hidden="true" />
      <div className={styles.content}>
        <h1>ECCEHOMO</h1>
        <nav className={styles.menu} aria-label="Menu chính">
          <ActionButton ref={primaryRef} label="Bắt đầu" variant="primary" onActivate={onStart} />
          {canContinue && <ActionButton label="Tiếp tục" onActivate={onContinue} />}
          {showRecovery && (
            <ActionButton ref={recoveryRef} label="Phục hồi" onActivate={() => onRecovery(recoveryRef.current)} />
          )}
          <ActionButton ref={settingsRef} label="Cài đặt" onActivate={() => onSettings(settingsRef.current)} />
          <ActionButton ref={libraryRef} label="Lưu/Tải" onActivate={() => onLibrary(libraryRef.current)} />
          {canQuickLoad && <ActionButton label="Tải nhanh" onActivate={onQuickLoad} />}
        </nav>
        {feedback}
      </div>
    </section>
  )
}
