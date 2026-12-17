// Owns keyboard input, focus and click filtering for all screens (P-001).
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react'
import type { SessionView, ViewModel } from '../contracts/view'
import { ActionButton } from './kit/ActionButton'

type Activation = 'advance' | 'choose' | null

export function GameShell({ session }: { session: SessionView }) {
  const vm = useSyncExternalStore(session.subscribe, session.getView)
  const { dispatch } = session
  const latest = useRef(vm)
  const lastActivationRef = useRef<Activation>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const mounted = useRef(false)

  useEffect(() => { latest.current = vm }, [vm])

  // One window listener; Enter/Space on a focused control is left to the native click.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.isComposing || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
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
  }, [dispatch])

  // Move focus to the screen's primary control on every step, but not on first load,
  // so the first Tab still lands on "Bắt đầu".
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return }
    primaryRef.current?.focus()
  }, [vm.key])

  return (
    <main className="stage" data-testid="screen" data-screen={vm.screen} data-key={vm.key}
      data-node-id={'at' in vm ? vm.at.nodeId : undefined}>
      <h1 className="visually-hidden">ECCEHOMO</h1>
      <Screen vm={vm} primaryRef={primaryRef} lastActivationRef={lastActivationRef} session={session} />
    </main>
  )
}

type ScreenProps = {
  vm: ViewModel
  session: SessionView
  primaryRef: React.RefObject<HTMLButtonElement | null>
  lastActivationRef: React.RefObject<Activation>
}

function Screen({ vm, session, primaryRef, lastActivationRef }: ScreenProps) {
  const { dispatch } = session
  switch (vm.screen) {
    case 'title':
      return <ActionButton ref={primaryRef} label="Bắt đầu" variant="primary" onActivate={() => dispatch({ type: 'START' })} />
    case 'dialogue':
      return <Dialogue key={vm.key} vm={vm} primaryRef={primaryRef} lastActivationRef={lastActivationRef} session={session} />
    case 'choice':
      return <Choices key={vm.key} vm={vm} primaryRef={primaryRef} lastActivationRef={lastActivationRef} session={session} />
    case 'end':
      return (
        <section className="panel" aria-label="Kết thúc">
          <p>Hết lượt chơi.</p>
          <ActionButton ref={primaryRef} label="Về màn hình đầu" variant="primary"
            onActivate={() => dispatch({ type: 'RETURN_TITLE', epoch: vm.epoch })} />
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
