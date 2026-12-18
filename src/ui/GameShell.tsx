// Owns keyboard input, focus and click filtering for all screens (P-001).
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ComponentType, type MouseEvent } from 'react'
import type { EnvironmentFocus, EnvironmentView, Intent, SessionView, ViewModel } from '../contracts/view'
import { ActionButton } from './kit/ActionButton'
import { Confirm, VolatileBanner, type Confirmation } from './kit/SaveOverlays'
import { SaveLoadDialog, type SaveLibraryEntry } from './SaveLoadDialog'
import { downloadSave } from './saveDownload'
import { TitleScreen } from './TitleScreen'
import { SceneBackdrop } from './scene/SceneBackdrop'
import { speakerName } from './speakerName'
import { SystemMenu, type SystemMenuItem } from './SystemMenu'

import { ReadingChoice } from './ReadingChoice'
import { ReadingLine } from './ReadingLine'
import { ReadingHud } from './ReadingHud'
import { ReadingPanels, type ReadingPanel } from './ReadingPanels'
import { choiceGesture, followsChoice, ignoresShortcut, isAdvanceKey, isEditable, readingShortcut, type ChoiceGesture } from './readingInput'
import styles from './reading.module.css'

/** The 3D environment is injected by the composition root so the UI never imports `src/stage` (§5, P-005). */
export type EnvironmentComponent = ComponentType<{ view: EnvironmentView }>

export function GameShell({ session, Environment }: { session: SessionView; Environment?: EnvironmentComponent }) {
  const vm = useSyncExternalStore(session.subscribe, session.getView)
  const shell = useSyncExternalStore(session.subscribe, session.getShell)
  const { dispatch, reading } = session
  const controls = useSyncExternalStore(reading.subscribeControls, reading.getControlsSnapshot)
  const [readingPanel, setReadingPanel] = useState<ReadingPanel | null>(null)
  const [slotEntry, setSlotEntry] = useState<SaveLibraryEntry | null>(null)
  const showSlots = slotEntry !== null
  const [announcementAtToggle, setAnnouncementAtToggle] = useState<number>()
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [downloadProblem, setDownloadProblem] = useState('')
  // The menu belongs to one run epoch; a load, a new run or the title screen closes it by construction.
  const [menuAt, setMenuAt] = useState<string | null>(null)
  const [envFocus, setEnvFocus] = useState<EnvironmentFocus>('none')
  const menuRef = useRef<HTMLButtonElement>(null)
  const focusAfterMenuRef = useRef(false)
  const overlay = showSlots || confirmation !== null || readingPanel !== null
  const playing = vm.screen === 'dialogue' || vm.screen === 'choice'
  const hudHidden = vm.screen === 'dialogue' && controls.hudHidden
  const lastChoiceRef = useRef<ChoiceGesture | null>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const focusedKey = useRef(vm.key)
  const hideRef = useRef<HTMLButtonElement>(null)
  const restoreHudRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const focusAfterConfirmationRef = useRef<HTMLButtonElement | null>(null)
  const focusAfterPanelRef = useRef(false)
  const focusAfterHudRef = useRef(false)
  const epoch = 'at' in vm ? vm.at.epoch : vm.screen === 'end' ? vm.epoch : vm.key

  useEffect(() => session.reading.connect(), [session])
  useEffect(() => { lastChoiceRef.current = null }, [epoch])

  const menuKey = vm.screen === 'title' ? null : `${vm.screen === 'end' ? 'end' : 'run'}:${epoch}`
  const menuOpen = menuAt !== null && menuAt === menuKey
  useEffect(() => { reading.setOverlay('system-menu', menuOpen) }, [menuOpen, reading])
  useEffect(() => () => reading.setOverlay('system-menu', false), [reading])

  const showMenu = useCallback((open: boolean, restoreFocus = true) => {
    setMenuAt(open ? menuKey : null)
    focusAfterMenuRef.current = !open && restoreFocus
  }, [menuKey])

  const openReadingPanel = useCallback((panel: ReadingPanel, opener?: HTMLButtonElement | null) => {
    const view = session.getView()
    const canOpen = view.screen === 'dialogue' || view.screen === 'choice' || (view.screen === 'title' && panel === 'settings')
    if (overlay || !canOpen || reading.getControlsSnapshot().hudHidden) return
    openerRef.current = opener ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    reading.setOverlay(panel, true)
    setReadingPanel(panel)
  }, [overlay, reading, session])

  function closeReadingPanel() {
    if (!readingPanel) return
    focusAfterPanelRef.current = true
    reading.setOverlay(readingPanel, false)
    setReadingPanel(null)
  }

  const changeHud = useCallback((hidden: boolean) => {
    if (overlay || session.getView().screen !== 'dialogue' || reading.getControlsSnapshot().hudHidden === hidden) return
    reading.setHudHidden(hidden)
    focusAfterHudRef.current = reading.getControlsSnapshot().hudHidden === hidden
  }, [overlay, reading, session])

  // Native button activation stays native, including assistive technology clicks.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (overlay || ignoresShortcut(event) || isEditable(event.target)) return
      const view = session.getView()
      if (menuOpen) {
        if (event.key === 'Escape') {
          event.preventDefault()
          showMenu(false)
        }
        return
      }
      if (view.screen === 'end' && event.key === 'Escape') {
        event.preventDefault()
        showMenu(true)
        return
      }
      if (view.screen !== 'dialogue' && view.screen !== 'choice') return
      const hidden = reading.getControlsSnapshot().hudHidden
      const shortcut = readingShortcut(event.key, view.screen === 'dialogue', hidden)
      if (shortcut) {
        event.preventDefault()
        if (shortcut === 'auto') reading.toggleAuto()
        if (shortcut === 'hud') changeHud(!hidden)
        if (shortcut === 'backlog') openReadingPanel('backlog')
        if (shortcut === 'menu') showMenu(true)
        return
      }
      if (view.screen !== 'dialogue' || !isAdvanceKey(event.key)) return
      if (event.target instanceof Element && event.target.closest('button,a')) return
      event.preventDefault()
      lastChoiceRef.current = null
      dispatch({ type: 'READ_ADVANCE', at: view.at })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [changeHud, dispatch, menuOpen, openReadingPanel, overlay, reading, session, showMenu])

  useEffect(() => {
    if (!confirmation && focusAfterConfirmationRef.current) {
      const opener = focusAfterConfirmationRef.current
      focusAfterConfirmationRef.current = null
      if (showSlots && opener.isConnected && !opener.disabled) opener.focus()
    }
    if (overlay) return
    if (focusedKey.current !== vm.key) {
      focusedKey.current = vm.key
      focusAfterPanelRef.current = false
      focusAfterHudRef.current = false
      primaryRef.current?.focus()
      return
    }
    if (focusAfterPanelRef.current) {
      focusAfterPanelRef.current = false
      const opener = openerRef.current
      if (opener?.isConnected && opener.tabIndex >= 0 && opener.getClientRects().length && !opener.matches(':disabled')) {
        opener.focus()
      } else {
        primaryRef.current?.focus()
      }
    }
    if (focusAfterMenuRef.current && !menuOpen) {
      focusAfterMenuRef.current = false
      if (menuRef.current?.isConnected) menuRef.current.focus()
      else primaryRef.current?.focus()
    }
    if (focusAfterHudRef.current) {
      focusAfterHudRef.current = false
      const target = hudHidden ? restoreHudRef.current : hideRef.current
      if (target) target.focus()
      else primaryRef.current?.focus()
    }
  }, [vm.key, overlay, hudHidden, confirmation, showSlots, menuOpen])

  const inRun = vm.screen !== 'title'
  const quick = shell.slots.find((slot) => slot.kind === 'quick')
  function openSlots(entry: SaveLibraryEntry, opener: HTMLButtonElement | null) {
    openerRef.current = opener
    session.reading.setOverlay('save-dialog', true)
    setAnnouncementAtToggle(shell.announce?.id)
    setSlotEntry(entry)
  }
  function closeSlots() {
    focusAfterPanelRef.current = true
    session.reading.setOverlay('save-dialog', false)
    setAnnouncementAtToggle(shell.announce?.id)
    setSlotEntry(null)
  }
  function changeConfirmation(request: Confirmation | null) {
    if (!request && confirmation?.opener) focusAfterConfirmationRef.current = confirmation.opener
    session.reading.setOverlay('confirmation', request !== null)
    setConfirmation(request)
  }

  function choose(optionId: string, event?: MouseEvent) {
    if (overlay || vm.screen !== 'choice' || session.getView().key !== vm.key) return
    lastChoiceRef.current = event ? choiceGesture(event) : null
    dispatch({ type: 'CHOOSE', at: vm.at, optionId })
  }

  const announce = shell.announce?.id === announcementAtToggle ? null : shell.announce
  const status = (
    <div className="save-feedback" role="status" aria-label="Trạng thái lưu">
      {!inRun && shell.saveState === 'saving' ? 'Đang lưu…' : announce && <span key={announce.id}>{announce.text}</span>}
    </div>
  )

  function leaveProgress(intent: Intent, title: string, label: string, opener?: HTMLButtonElement | null) {
    const action = () => {
      if (showSlots) closeSlots()
      dispatch(intent)
    }
    if (shell.dirty) {
      changeConfirmation({
        title,
        label,
        description: 'Bạn có tiến độ chưa được lưu. Bạn có muốn rời vị trí hiện tại?',
        action,
        opener,
      })
    } else action()
  }

  function quickSave() {
    const action = () => dispatch({ type: 'QUICK_SAVE' })
    if (quick && quick.state !== 'empty') {
      const { slot, revision } = quick
      changeConfirmation({
        title: 'Ghi đè bản lưu nhanh?',
        description: 'Bản lưu nhanh hiện tại sẽ được thay thế.',
        label: 'Ghi đè',
        action: () => dispatch({ type: 'SAVE', slot, expectedRevision: revision }),
      })
    } else action()
  }

  function quickLoad() {
    leaveProgress({ type: 'QUICK_LOAD' }, 'Tải nhanh?', 'Tải nhanh')
  }

  const saveFeedback = (
    <>
      {shell.durability === 'volatile' && (
        <div className="save-feedback">
          <VolatileBanner canExport={inRun} onExport={() => {
            void downloadSave('eccehomo.json', session.files.exportCurrent).then(setDownloadProblem)
          }} />
        </div>
      )}
      {!showSlots && status}
      {(downloadProblem || shell.problem) && <p className="save-feedback">{downloadProblem || shell.problem}</p>}
    </>
  )

  const menuGroups: SystemMenuItem[][] = [
    [{ id: 'resume', label: 'Đọc tiếp' }],
    [
      { id: 'library', label: 'Lưu/Tải' },
      { id: 'quick-save', label: 'Lưu nhanh', disabled: !shell.ready || shell.readOnly || shell.saveState === 'saving' },
      { id: 'quick-load', label: 'Tải nhanh', disabled: quick?.state !== 'valid' },
    ],
    [
      ...(playing ? [{ id: 'backlog', label: 'Nhật ký' }, { id: 'settings', label: 'Cài đặt' }] : []),
      ...(vm.screen === 'dialogue' ? [{ id: 'hide', label: 'Ẩn giao diện', hint: 'H' }] : []),
    ],
    [{ id: 'title', label: 'Về màn hình đầu', tone: 'leave' as const }],
  ].filter((group) => group.length > 0)

  function selectMenu(id: string, opener: HTMLButtonElement | null) {
    switch (id) {
      case 'resume': return showMenu(false)
      case 'library': return openSlots('library', opener)
      case 'quick-save':
        // A quick save is a moment, not a destination: go straight back to reading.
        showMenu(false)
        return quickSave()
      case 'quick-load': return quickLoad()
      case 'backlog': return openReadingPanel('backlog', opener)
      case 'settings': return openReadingPanel('settings', opener)
      case 'hide':
        showMenu(false, false)
        reading.setHudHidden(true)
        focusAfterHudRef.current = true
        return
      case 'title': {
        const at = 'at' in vm ? vm.at.epoch : vm.screen === 'end' ? vm.epoch : null
        if (at !== null) leaveProgress({ type: 'RETURN_TITLE', epoch: at }, 'Về màn hình đầu?', 'Về màn hình đầu', opener)
      }
    }
  }

  const reducedMotion = controls.settings.reducedMotion || controls.systemReducedMotion
  const environment: EnvironmentView = {
    scene: vm.screen === 'title' ? 'title' : 'reading',
    // No progression flags exist yet (P-005): every route reads in the baseline mood.
    mood: 'innocence',
    focus: vm.screen === 'title' ? envFocus : 'none',
    reducedMotion,
    quality: controls.settings.graphics,
  }

  return (
    <main className={`stage ${styles.stage}`} data-testid="screen" data-screen={vm.screen} data-key={vm.key}
      data-theme="twilight" data-reduced-motion={reducedMotion} data-hud-hidden={hudHidden}
      data-node-id={'at' in vm ? vm.at.nodeId : undefined}
      data-save-state={shell.saveState} data-save-seq={shell.savedSeq ?? undefined}
      onContextMenu={(event) => {
        if (!inRun || overlay || isEditable(event.target)) return
        event.preventDefault()
        if (hudHidden) changeHud(false)
        else showMenu(!menuOpen)
      }}
      onWheel={(event) => {
        if (event.deltaY >= 0 || menuOpen || overlay || vm.screen !== 'dialogue') return
        openReadingPanel('backlog')
      }}>
      <SceneBackdrop />
      {Environment && <Environment view={environment} />}
      {inRun && <h1 className="visually-hidden">ECCEHOMO</h1>}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {vm.screen === 'dialogue' && <span key={vm.key}>{speakerName(vm.speaker)}. {vm.text}</span>}
      </div>
      {vm.screen === 'title' ? (
        <TitleScreen primaryRef={primaryRef} canContinue={shell.ready && shell.canContinue} showRecovery={shell.recovery}
          canQuickLoad={quick?.state === 'valid'} onStart={() => dispatch({ type: 'START' })}
          onContinue={() => dispatch({ type: 'CONTINUE' })} onSettings={(opener) => openReadingPanel('settings', opener)}
          onLibrary={(opener) => openSlots('library', opener)} onRecovery={(opener) => openSlots('recovery', opener)}
          onQuickLoad={quickLoad} feedback={saveFeedback} onCue={setEnvFocus} />
      ) : (
        <Screen vm={vm} primaryRef={primaryRef} session={session} consumesChoiceClick={(event) => {
          if (!followsChoice(event, lastChoiceRef.current)) return false
          lastChoiceRef.current = null
          return true
        }}
          choose={choose} advance={() => {
            if (overlay || menuOpen || vm.screen !== 'dialogue') return
            // With the interface hidden, the first touch brings it back instead of moving on.
            if (hudHidden) return changeHud(false)
            lastChoiceRef.current = null
            dispatch({ type: 'READ_ADVANCE', at: vm.at })
          }}
          returnTitle={(epoch) => leaveProgress({ type: 'RETURN_TITLE', epoch }, 'Về màn hình đầu?', 'Về màn hình đầu')} />
      )}
      {inRun && <ReadingHud dialogue={vm.screen === 'dialogue'} navigation={playing} controls={controls} menuOpen={menuOpen}
        hideRef={hideRef} restoreRef={restoreHudRef} menuRef={menuRef} onToggleAuto={reading.toggleAuto}
        onHide={changeHud} onOpen={openReadingPanel} onToggleMenu={() => showMenu(!menuOpen)} />}
      {inRun && <div className={styles.feedback}>{saveFeedback}</div>}
      {inRun && menuOpen && !hudHidden && <SystemMenu groups={menuGroups} onClose={() => showMenu(false)} onSelect={selectMenu} />}
      {slotEntry && (
        <SaveLoadDialog entry={slotEntry} shell={shell} session={session} inRun={inRun} close={closeSlots} confirm={changeConfirmation} status={status}
          load={(slot, opener) => leaveProgress({ type: 'LOAD', slot }, 'Tải bản lưu?', 'Tải bản lưu', opener)} />
      )}
      {readingPanel && <ReadingPanels panel={readingPanel} controls={controls} reading={reading} close={closeReadingPanel} />}
      {confirmation && <Confirm request={confirmation} close={() => changeConfirmation(null)} />}
    </main>
  )
}

type ScreenProps = {
  vm: Exclude<ViewModel, { screen: 'title' }>
  session: SessionView
  primaryRef: React.RefObject<HTMLButtonElement | null>
  consumesChoiceClick: (event: MouseEvent) => boolean
  choose: (optionId: string, event?: MouseEvent) => void
  advance: () => void
}

function Screen({ vm, session, primaryRef, consumesChoiceClick, choose, advance, returnTitle }: ScreenProps & {
  returnTitle: (epoch: number) => void
}) {
  switch (vm.screen) {
    case 'dialogue':
      return <ReadingLine key={vm.key} vm={vm} primaryRef={primaryRef} consumesChoiceClick={consumesChoiceClick} advance={advance} reading={session.reading} />
    case 'choice':
      return <ReadingChoice key={vm.key} vm={vm} primaryRef={primaryRef} choose={choose} />
    case 'end':
      return (
        <section className="panel" aria-label="Kết thúc">
          <p>Hết lượt chơi.</p>
          <ActionButton ref={primaryRef} label="Về màn hình đầu" variant="primary"
            onActivate={() => returnTitle(vm.epoch)} />
        </section>
      )
  }
}
