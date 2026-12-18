// Entry point the composition root imports (P-005). Tiny on purpose: three.js lives in the lazy chunk.
import { Component, lazy, Suspense, useState, type ReactNode } from 'react'
import type { EnvironmentView } from '../../contracts/view'
import { detectQuality, lower, type Quality } from './quality'

const CathedralCanvas = lazy(() => import('./CathedralCanvas'))

class Boundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

/**
 * Renders the WebGL cathedral above the SVG backdrop. Any failure — no WebGL, a software
 * renderer, a lost context, a chunk that will not load — unmounts it and the SVG shows again.
 */
export function CathedralEnvironment({ view }: { view: EnvironmentView }) {
  const [quality, setQuality] = useState<Quality>(detectQuality)
  if (quality === 'off') return null
  return (
    <Boundary key={quality} onError={() => setQuality('off')}>
      <Suspense fallback={null}>
        <CathedralCanvas view={view} quality={quality}
          onFail={() => setQuality('off')}
          onDegrade={() => setQuality((current) => lower(current))} />
      </Suspense>
    </Boundary>
  )
}
