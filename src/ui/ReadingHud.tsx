import { Fragment, type KeyboardEvent, type RefObject, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ReadingControlsSnapshot } from '../contracts/view'
import { useCaption } from './kit/caption'
import { Caption, IconButton } from './kit/IconButton'
import type { IconName } from './kit/Icons'
import { ignoresShortcut, isAdvanceKey } from './readingInput'
import type { ReadingPanel } from './ReadingPanels'
import styles from './reading.module.css'

type Props = {
  dialogue: boolean
  /** Reading screens show the log; the end screen only offers the menu. */
  navigation: boolean
  controls: ReadingControlsSnapshot
  menuOpen: boolean
  hideRef: RefObject<HTMLButtonElement | null>
  restoreRef: RefObject<HTMLButtonElement | null>
  menuRef: RefObject<HTMLButtonElement | null>
  onToggleAuto: () => void
  onToggleSkip: () => void
  onQuickSave: () => void
  /** Why Lưu nhanh cannot run now, or undefined when it can. */
  quickSaveReason?: string
  onQuickLoad: (opener: HTMLButtonElement) => void
  quickLoadReason?: string
  blocked: boolean
  onHide: (hidden: boolean) => void
  onOpen: (panel: ReadingPanel, opener: HTMLButtonElement | null) => void
  onToggleMenu: () => void
}

function guardActivation(event: KeyboardEvent<HTMLElement>) {
  if (isAdvanceKey(event.key) && ignoresShortcut(event.nativeEvent)) event.preventDefault()
}

/** Below this width the Progress group and Cài đặt move to the system menu (the overflow). */
const NARROW = '(max-width: 600px)'
function subscribeNarrow(listener: () => void) {
  const query = window.matchMedia(NARROW)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
const isNarrow = () => window.matchMedia(NARROW).matches
function useNarrowHud() { return useSyncExternalStore(subscribeNarrow, isNarrow, () => false) }

type Item = {
  id: string
  label: string
  icon: IconName
  group: 'reading' | 'progress' | 'view'
  /** Hidden in compact mode (and on narrow screens): reachable from the system menu instead. */
  extra?: boolean
  run: (button: HTMLButtonElement) => void
  caption?: string
  disabledReason?: string
  pressed?: boolean
  expanded?: boolean
  ref?: RefObject<HTMLButtonElement | null>
}

const groupLabels = { reading: 'Đọc', progress: 'Tiến độ', view: 'Hiển thị' } as const

/**
 * Icon-only quick menu above the dialogue (Glass UI §3). Groups: Reading, Progress, View.
 * A click shows one localised caption for ~1.5 s; disabled items explain themselves and never act.
 */
export function ReadingHud(props: Props) {
  const { dialogue, navigation, controls, menuOpen, hideRef, restoreRef, menuRef, blocked, onHide, onOpen } = props
  const { gameplay, accessibility } = controls.settings
  const minimal = gameplay.quickMenu === 'minimal' && !accessibility.persistentQuickMenu
  const narrow = useNarrowHud()
  const expanded = gameplay.quickMenu === 'expanded' && !narrow
  const [idle, setIdle] = useState(false)
  const { caption, show, clear } = useCaption()
  // A touch on the faded tray only reveals it: it must not run an action the player could not see.
  const swallowTap = useRef(false)
  const autoHide = dialogue && !blocked && gameplay.quickMenuAutoHide && !accessibility.persistentQuickMenu
  useEffect(() => {
    if (!autoHide) return
    let timer: number
    const wake = () => {
      setIdle(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), gameplay.quickMenuDelay * 1000)
    }
    wake()
    window.addEventListener('pointermove', wake, { passive: true })
    window.addEventListener('pointerdown', wake, { passive: true })
    window.addEventListener('keydown', wake)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [autoHide, gameplay.quickMenuDelay])
  // A caption belongs to the moment it was asked for; an overlay or the hidden HUD ends it.
  useEffect(() => { if (blocked) clear() }, [blocked, clear])

  if (controls.hudHidden && navigation) {
    return <div className={styles.restoreHud} onKeyDownCapture={guardActivation}>
      <IconButton ref={restoreRef} label="Hiện giao diện" icon="show" className={styles.glassIcon} onActivate={() => onHide(false)} />
    </div>
  }

  const skipOn = controls.skip || controls.skipHeld
  const all: Item[] = [
    ...(navigation ? [{ id: 'backlog', label: 'Nhật ký', icon: 'backlog', group: 'reading', run: (b) => onOpen('backlog', b) } satisfies Item] : []),
    ...(dialogue ? [
      { id: 'auto', label: 'Tự động', icon: 'auto', group: 'reading', pressed: controls.auto,
        caption: 'Tự động · ' + (controls.auto ? 'Tắt' : 'Bật'), run: () => props.onToggleAuto() },
      { id: 'skip', label: 'Bỏ qua', icon: 'skip', group: 'reading', pressed: skipOn,
        caption: 'Bỏ qua · ' + (controls.skip ? 'Tắt' : 'Bật'),
        disabledReason: !controls.currentRead && !controls.skip ? 'Chỉ bỏ qua lời thoại đã đọc' : undefined,
        run: () => props.onToggleSkip() },
    ] satisfies Item[] : []),
    ...(navigation ? [
      { id: 'quick-save', label: 'Lưu nhanh', icon: 'quickSave', group: 'progress', extra: true,
        disabledReason: props.quickSaveReason, run: () => props.onQuickSave() },
      { id: 'quick-load', label: 'Tải nhanh', icon: 'quickLoad', group: 'progress', extra: true,
        disabledReason: props.quickLoadReason, run: (b) => props.onQuickLoad(b) },
    ] satisfies Item[] : []),
    ...(dialogue ? [{ id: 'hide', label: 'Ẩn giao diện', icon: 'hide', group: 'view', ref: hideRef, run: () => onHide(true) } satisfies Item] : []),
    ...(navigation ? [{ id: 'settings', label: 'Cài đặt', icon: 'settings', group: 'view', extra: true, run: (b) => onOpen('settings', b) } satisfies Item] : []),
    { id: 'menu', label: 'Menu', icon: 'menu', group: 'view', ref: menuRef, expanded: menuOpen, run: () => props.onToggleMenu() },
  ]
  const faded = autoHide && idle && !controls.auto && !controls.skip && !controls.skipHeld
  const visible = all.filter((item) => item.id === 'menu' || (!minimal && (expanded || !item.extra)))
  const groups = (['reading', 'progress', 'view'] as const)
    .map((group) => ({ group, items: visible.filter((item) => item.group === group) }))
    .filter(({ items }) => items.length > 0)

  return (
    <nav className={styles.readingHud} aria-label="Điều khiển đọc" data-mode={minimal ? 'minimal' : expanded ? 'expanded' : 'compact'}
      data-idle={faded} data-expanded={expanded}
      onPointerDownCapture={(event) => { swallowTap.current = faded && event.pointerType !== 'mouse' }}
      onClickCapture={(event) => {
        if (!swallowTap.current) return
        swallowTap.current = false
        event.preventDefault()
        event.stopPropagation()
      }}
      onKeyDownCapture={guardActivation}>
      <Caption caption={caption} className={styles.hudCaption} />
      <div className={styles.hudTray}>
        {groups.map(({ group, items }, g) => (
          <Fragment key={group}>
            {g > 0 && <span className={styles.quickSep} aria-hidden="true" />}
            <div role="group" aria-label={groupLabels[group]} className={styles.hudGroup}>
              {items.map((item) => (
                <IconButton key={item.id} ref={item.ref} label={item.label} icon={item.icon} testId={'quick-' + item.id}
                  pressed={item.pressed} expanded={item.id === 'menu' ? item.expanded : undefined}
                  controls={item.id === 'menu' && menuOpen ? 'system-menu' : undefined}
                  caption={item.caption} onCaption={show} disabledReason={item.disabledReason}
                  onActivate={item.run} />
              ))}
            </div>
          </Fragment>
        ))}
      </div>
    </nav>
  )
}

