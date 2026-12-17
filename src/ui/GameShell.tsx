// Owns keyboard input, focus and click filtering for all screens (P-001).
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react'
import type { Intent, SessionView, ShellView, ViewModel } from '../contracts/view'
import { ActionButton } from './kit/ActionButton'
import { Confirm, VolatileBanner, type Confirmation } from './kit/SaveOverlays'
import { SaveLoadDialog } from './SaveLoadDialog'
import { downloadSave } from './saveDownload'

type Activation = 'advance' | 'choose' | null

export function GameShell({ session }: { session: SessionView }) {
  const vm = useSyncExternalStore(session.subscribe, session.getView)
  const shell = useSyncExternalStore(session.subscribe, session.getShell)
  const { dispatch } = session
  const [showSlots, setShowSlots] = useState(false)
  const [announcementAtToggle, setAnnouncementAtToggle] = useState<number>()
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [downloadProblem, setDownloadProblem] = useState('')
  const overlay = showSlots || confirmation !== null
  const latest = useRef(vm)
  const lastActivationRef = useRef<Activation>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const focusedKey = useRef(vm.key)
  const epoch = 'at' in vm ? vm.at.epoch : vm.screen === 'end' ? vm.epoch : vm.key

  useEffect(() => { latest.current = vm }, [vm])
  useEffect(() => { lastActivationRef.current = null }, [epoch])

  // One window listener; Enter/Space on a focused control is left to the native click.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (overlay || e.repeat || e.isComposing || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key !== 'Enter' && e.key !== ' ') return
      if ((e.target as Element | null)?.closest?.('button,a,input,textarea,select,[contenteditable]')) return
      const v = latest.current
      if (v.screen !== 'dialogue') return
      e.preventDefault()
      lastActivationRef.current = 'advance'
      dispatch({ type: 'ADVANCE', at: v.at })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dispatch, overlay])

  useEffect(() => {
    if (overlay || focusedKey.current === vm.key) return
    focusedKey.current = vm.key
    primaryRef.current?.focus()
  }, [vm.key, overlay])

  const inRun = vm.screen !== 'title'
  const quick = shell.slots.find((slot) => slot.kind === 'quick')
  function toggleSlots(open: boolean) {
    setAnnouncementAtToggle(shell.announce?.id)
    setShowSlots(open)
  }
  const announce = shell.announce?.id === announcementAtToggle ? null : shell.announce
  const status = (
    <div className="save-feedback" role="status" aria-label="Trạng thái lưu">
      {!inRun && shell.saveState === 'saving' ? 'Đang lưu…' : announce && <span key={announce.id}>{announce.text}</span>}
    </div>
  )

  function leaveProgress(intent: Intent, title: string, label: string) {
    const action = () => {
      if (showSlots) toggleSlots(false)
      dispatch(intent)
    }
    if (shell.dirty) {
      setConfirmation({
        title,
        label,
        description: 'Bạn có tiến độ chưa được lưu. Bạn có muốn rời vị trí hiện tại?',
        action,
      })
    } else action()
  }

  function quickSave() {
    const action = () => dispatch({ type: 'QUICK_SAVE' })
    if (quick && quick.state !== 'empty') {
      const { slot, revision } = quick
      setConfirmation({
        title: 'Ghi đè bản lưu nhanh?',
        description: 'Bản lưu nhanh hiện tại sẽ được thay thế.',
        label: 'Ghi đè',
        action: () => dispatch({ type: 'SAVE', slot, expectedRevision: revision }),
      })
    } else action()
  }

  return (
    <main className="stage" data-testid="screen" data-screen={vm.screen} data-key={vm.key}
      data-node-id={'at' in vm ? vm.at.nodeId : undefined}
      data-save-state={shell.saveState} data-save-seq={shell.savedSeq ?? undefined}>
      <h1 className="visually-hidden">ECCEHOMO</h1>
      <Screen vm={vm} primaryRef={primaryRef} lastActivationRef={lastActivationRef} session={session}
        shell={shell} recover={() => toggleSlots(true)}
        returnTitle={(epoch) => leaveProgress({ type: 'RETURN_TITLE', epoch }, 'Về màn hình đầu?', 'Về màn hình đầu')} />
      <nav className="quick-actions" aria-label="Menu nhanh">
        <ActionButton label="Lưu nhanh" isDisabled={!inRun || !shell.ready || shell.readOnly || shell.saveState === 'saving'}
          onActivate={quickSave} />
        <ActionButton label="Tải nhanh" isDisabled={quick?.state !== 'valid'}
          onActivate={() => leaveProgress({ type: 'QUICK_LOAD' }, 'Tải nhanh?', 'Tải nhanh')} />
        <ActionButton label="Lưu/Tải" onActivate={() => toggleSlots(true)} />
      </nav>
      {'at' in vm && (
        <div className="save-feedback">
          <ActionButton label="Về màn hình đầu"
            onActivate={() => leaveProgress({ type: 'RETURN_TITLE', epoch: vm.at.epoch }, 'Về màn hình đầu?', 'Về màn hình đầu')} />
        </div>
      )}
      {shell.durability === 'volatile' && (
        <div className="save-feedback">
          <VolatileBanner canExport={inRun} onExport={() => {
            void downloadSave('eccehomo.json', session.files.exportCurrent).then(setDownloadProblem)
          }} />
        </div>
      )}
      {!showSlots && status}
      {(downloadProblem || shell.problem) && <p className="save-feedback">{downloadProblem || shell.problem}</p>}
      {showSlots && (
        <SaveLoadDialog shell={shell} session={session} inRun={inRun} close={() => toggleSlots(false)} confirm={setConfirmation} status={status}
          load={(slot) => leaveProgress({ type: 'LOAD', slot }, 'Tải bản lưu?', 'Tải bản lưu')} />
      )}
      {confirmation && <Confirm request={confirmation} close={() => setConfirmation(null)} />}
    </main>
  )
}

type ScreenProps = {
  vm: ViewModel
  session: SessionView
  primaryRef: React.RefObject<HTMLButtonElement | null>
  lastActivationRef: React.RefObject<Activation>
}

function Screen({ vm, session, primaryRef, lastActivationRef, shell, recover, returnTitle }: ScreenProps & {
  shell: ShellView
  recover: () => void
  returnTitle: (epoch: number) => void
}) {
  const { dispatch } = session
  switch (vm.screen) {
    case 'title':
      return (
        <section className="panel" aria-label="Màn hình đầu">
          <ActionButton ref={primaryRef} label="Bắt đầu" variant="primary" onActivate={() => dispatch({ type: 'START' })} />
          {shell.ready && shell.canContinue && (
            <ActionButton label="Tiếp tục" onActivate={() => dispatch({ type: 'CONTINUE' })} />
          )}
          {shell.recovery && <ActionButton label="Phục hồi" onActivate={recover} />}
        </section>
      )
    case 'dialogue':
      return <Dialogue key={vm.key} vm={vm} primaryRef={primaryRef} lastActivationRef={lastActivationRef} session={session} />
    case 'choice':
      return <Choices key={vm.key} vm={vm} primaryRef={primaryRef} lastActivationRef={lastActivationRef} session={session} />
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

function Dialogue({ vm, session, primaryRef, lastActivationRef }: ScreenProps & { vm: Extract<ViewModel, { screen: 'dialogue' }> }) {
  // A click only counts if its pointerdown also started here, which drops
  // click-through from the choice that was just removed.
  const armed = useRef(false)
  const advance = () => {
    lastActivationRef.current = 'advance'
    session.dispatch({ type: 'ADVANCE', at: vm.at })
  }
  const onClick = (e: MouseEvent) => {
    if ((e.target as Element).closest('button')) return
    if (!armed.current) return
    armed.current = false
    // Second click of a double click that chose an option: ignore. Fast reading clicks still count.
    if (e.detail >= 2 && lastActivationRef.current === 'choose') return
    advance()
  }
  return (
    <section className="panel reading" aria-label="Lời thoại" onPointerDown={() => { armed.current = true }} onClick={onClick}>
      <p aria-live="polite" data-testid="line">
        <strong data-testid="speaker">{vm.speaker}</strong>{' '}
        <span data-testid="line-text">{vm.text}</span>
      </p>
      <ActionButton ref={primaryRef} label="Tiếp" onActivate={advance} />
    </section>
  )
}

function Choices({ vm, session, primaryRef, lastActivationRef }: ScreenProps & { vm: Extract<ViewModel, { screen: 'choice' }> }) {
  const [chosen, setChosen] = useState(false)
  const locked = useRef(false)
  const choose = (optionId: string) => {
    if (locked.current) return
    locked.current = true
    setChosen(true)
    lastActivationRef.current = 'choose'
    session.dispatch({ type: 'CHOOSE', at: vm.at, optionId })
  }
  return (
    <section className="panel" role="group" aria-label="Lựa chọn">
      {vm.options.map((o, i) => (
        <ActionButton key={o.id} ref={i === 0 ? primaryRef : undefined} label={o.label}
          isDisabled={chosen} onActivate={() => choose(o.id)} />
      ))}
    </section>
  )
}
