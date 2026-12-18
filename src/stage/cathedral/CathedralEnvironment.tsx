// Entry point the composition root imports (P-005). Tiny on purpose: three.js lives in the lazy chunk.
import { Component, lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import type { EnvironmentView, GraphicsQuality } from '../../contracts/view'
import { detectQuality, isAdaptive, lower, type Quality } from './quality'

const CathedralCanvas = lazy(() => import('./CathedralCanvas'))

class Boundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

/**
 * Renders the WebGL cathedral above the SVG backdrop. The player's choice in Cài đặt picks the tier;
 * `auto` measures the device. Any failure — no WebGL, a lost context, a chunk that will not load —
 * unmounts it and the SVG shows again. A failure is remembered until the player changes the choice.
 */
export function CathedralEnvironment({ view }: { view: EnvironmentView }) {
  const choice = view.quality
  const detected = useMemo(() => detectQuality(choice), [choice])
  const [fallback, setFallback] = useState<{ choice: GraphicsQuality; quality: Quality } | null>(null)
  const quality = fallback?.choice === choice ? fallback.quality : detected
  if (quality === 'off') return null
  const settle = (next: Quality) => setFallback({ choice, quality: next })
  return (
    <Boundary key={quality} onError={() => settle('off')}>
      <Suspense fallback={null}>
        <CathedralCanvas view={view} quality={quality} adaptive={isAdaptive(choice)}
          onFail={() => settle('off')}
          onDegrade={() => settle(lower(quality))} />
      </Suspense>
    </Boundary>
  )
}
