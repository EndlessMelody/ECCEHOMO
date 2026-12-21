// The lazily loaded WebGL layer (P-005). Everything that imports three.js lives behind this module.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { MeshReflectorMaterial, PerformanceMonitor } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { gsap } from 'gsap'
import type { EnvironmentMood, EnvironmentView } from '../../contracts/view'
import { palette } from './palette'
import type { Quality } from './quality'
import { cathedralStates, moods, stateKeys, type CathedralState } from './states'
import { tierSettings, type Tier } from './tiers'
import { buildWorld, type Cues, type Frame, type World } from './world'
import { createPacer, type PaceMode } from './pacer'
import { envFragment, envVertex } from './shaders'
import styles from './cathedral.module.css'

type Props = {
  view: EnvironmentView
  quality: Exclude<Quality, 'off'>
  /** Auto mode: benchmark the first frames and step down when slow. Off for an explicit choice. */
  adaptive: boolean
  onFail: () => void
  onDegrade: () => void
}

const INTRO_KEY = 'eccehomo:cathedral-intro'

/** Dev-only state switcher: `?mood=betrayal` (P-005 §11). Production builds ignore it. */
function devMood(): EnvironmentMood | null {
  if (!import.meta.env.DEV) return null
  const m = new URLSearchParams(window.location.search).get('mood')
  return moods.includes(m as EnvironmentMood) ? (m as EnvironmentMood) : null
}

export default function CathedralCanvas({ view, quality, adaptive, onFail, onDegrade }: Props) {
  const { renderer } = view
  const resolution = renderer?.resolution
  const bloom = renderer?.bloom
  const reflections = renderer?.reflections
  const tier = useMemo<Tier>(() => {
    const base = tierSettings[quality]
    if (resolution === undefined) return base
    const dpr = (window.devicePixelRatio || 1) * resolution / 100
    return { ...base, dpr: [dpr, dpr], bloom: bloom ? base.bloom : 0, reflector: Boolean(reflections) }
  }, [quality, resolution, bloom, reflections])
  const wrapRef = useRef<HTMLDivElement>(null)
  const [hidden, setHidden] = useState(() => document.hidden)
  const [watching, setWatching] = useState(false)
  const envRef = useRef<THREE.WebGLRenderTarget | null>(null)
  useEffect(() => () => { envRef.current?.dispose() }, [])

  useEffect(() => {
    const sync = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', sync)
    // Shader compilation and the intro make the first seconds slow; judge performance after them.
    const timer = window.setTimeout(() => setWatching(true), 5000)
    return () => { document.removeEventListener('visibilitychange', sync); window.clearTimeout(timer) }
  }, [])

  // Shaders compile in parallel first (compileAsync); rendering waits so the menu stays responsive.
  const [compiled, setCompiled] = useState(false)
  const markCompiled = useCallback(() => setCompiled(true), [])
  // One loop mode for the canvas' whole life: r3f restarts its clock whenever `frameloop` changes, so
  // pacing (full, idle ~24/s, held behind overlays) is done by invalidating, never by switching modes.
  const frameloop = hidden || !compiled ? 'never' : 'demand'
  const [pace, setPace] = useState<PaceMode>('full')

  return (
    <div ref={wrapRef} className={styles.layer} data-scene={view.scene} data-quality={quality} data-pace={view.reducedMotion ? 'on-demand' : pace}
      data-testid="cathedral" aria-hidden="true">
      <Canvas
        className={styles.canvas}
        dpr={tier.dpr}
        frameloop={frameloop}
        gl={{ antialias: !tier.post, alpha: false, stencil: false, powerPreference: 'high-performance' }}
        camera={{ fov: 36, near: 0.35, far: 90, position: [0, 2.2, 7] }}
        onCreated={(state) => {
          const { gl, scene } = state
          // Dev-only handle for inspection and frame-time measurement; stripped from production builds.
          if (import.meta.env.DEV) Object.assign(window, { __cathedral: state })
          gl.toneMapping = THREE.AgXToneMapping
          gl.toneMappingExposure = 1.15
          envRef.current = bakeEnvironment(gl, scene)
          gl.domElement.addEventListener('webglcontextlost', (event) => { event.preventDefault(); onFail() }, { once: true })
        }}>
        <color attach="background" args={[palette.night]} />
        <Director view={view} tier={tier} wrapRef={wrapRef} adaptive={adaptive} onSlow={onFail} onCompiled={markCompiled} />
        <Pacer occluded={Boolean(view.occluded)} still={view.reducedMotion} onMode={setPace} />
        {watching && frameloop === 'demand' && !view.reducedMotion && pace === 'full' && adaptive && (
          <PerformanceMonitor ms={500} iterations={10} threshold={0.8} bounds={() => [26, 50]} flipflops={2}
            onDecline={onDegrade} onFallback={onFail} />
        )}
        <Effects tier={tier} />
      </Canvas>
    </div>
  )
}

// Measured on ANGLE/D3D11 (P-005): multisampled composer targets rendered black; film grain, SMAA or
// FXAA on top of the reflective floor caused ~500 ms stalls or dark contour artefacts (FXAA read HDR
// light). High supersamples through its minimum DPR instead of running an anti-aliasing pass.
function Effects({ tier }: { tier: Tier }) {
  if (!tier.post) return null
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={tier.bloom} luminanceThreshold={0.78} luminanceSmoothing={0.22} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <Vignette offset={0.3} darkness={0.6} />
    </EffectComposer>
  )
}

/** Drives redraws in `demand` mode. Wakes on input; holds while a modal layer covers the scene. */
function Pacer({ occluded, still, onMode }: { occluded: boolean; still: boolean; onMode: (mode: PaceMode) => void }) {
  const invalidate = useThree((state) => state.invalidate)
  const get = useThree((state) => state.get)
  const frameloop = useThree((state) => state.frameloop)
  useEffect(() => {
    if (frameloop !== 'demand') return
    // Reduced motion and covered scenes draw once now, then only when something they show changes.
    invalidate()
    if (still || occluded) { onMode(occluded ? 'held' : 'full'); return }
    const pacer = createPacer(performance.now())
    let mode: PaceMode = 'full'
    onMode(mode)
    const wake = () => pacer.input(performance.now())
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    for (const type of events) window.addEventListener(type, wake, { passive: true })
    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick)
      const next = pacer.mode(now, false)
      // r3f draws an invalidated frame on the *next* animation frame; asking for two keeps full rate
      // continuous instead of every other frame. Idle asks for exactly one.
      // Top up rather than add: r3f queues up to 60 frames, which would delay the idle drop by ~1 s.
      if (pacer.tick(now, false) && get().internal.frames < 2) invalidate(next === 'full' ? 2 : 1)
      if (next !== mode) onMode(mode = next)
    })
    return () => {
      cancelAnimationFrame(frame)
      for (const type of events) window.removeEventListener(type, wake)
    }
  }, [frameloop, occluded, still, invalidate, get, onMode])
  return null
}

/** Gradient sky baked once into a PMREM so brass and polished stone have something to reflect. */
function bakeEnvironment(gl: THREE.WebGLRenderer, scene: THREE.Scene) {
  const envScene = new THREE.Scene()
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: envVertex, fragmentShader: envFragment,
    uniforms: { uTop: { value: new THREE.Color(palette.plum) }, uBottom: { value: new THREE.Color(palette.night) }, uWarm: { value: new THREE.Color(palette.gold) } },
  }))
  envScene.add(sky)
  const pmrem = new THREE.PMREMGenerator(gl)
  const target = pmrem.fromScene(envScene, 0.02)
  pmrem.dispose()
  sky.geometry.dispose()
  sky.material.dispose()
  scene.environment = target.texture
  scene.environmentIntensity = 0.45
  scene.fog = new THREE.FogExp2(palette.night, 0.02)
  return target
}

type Pose = { px: number; py: number; pz: number; tx: number; ty: number; tz: number; fov: number }
// Title: window upper right, altar below, menu over the darker left aisle. Reading: centred, calmer.
const TITLE_WIDE: Pose = { px: -1.0, py: 2.3, pz: 7.5, tx: -6.6, ty: 7.4, tz: -30, fov: 36 }
const TITLE_TALL: Pose = { px: 0, py: 2.2, pz: 8.5, tx: 0, ty: 9.4, tz: -30, fov: 58 }
const READ_WIDE: Pose = { px: 0, py: 2.1, pz: 6.5, tx: 0, ty: 7.6, tz: -30, fov: 35 }
const READ_TALL: Pose = { px: 0, py: 2.1, pz: 8.5, tx: 0, ty: 9.6, tz: -30, fov: 58 }
const poseKeys = Object.keys(TITLE_WIDE) as (keyof Pose)[]

/** Values the render loop mutates in place; they never pass through React state. */
function createLive(scene: number) {
  const mood: CathedralState = { ...cathedralStates.innocence }
  const cue: Cues = { window: 0, glow: 0, manuscript: 0, aisle: 0, candles: 0 }
  return {
    t: 0,
    /** Animation clock for GSAP: only ever moves forward, whatever the canvas loop does. */
    clock: 0,
    mood,
    cue,
    rig: { scene, intro: 0, wash: 0 },
    pointer: { x: 0, y: 0, tx: 0, ty: 0 },
    pose: { ...TITLE_WIDE } as Pose,
    target: new THREE.Vector3(),
    frame: { t: 0, dt: 0, mood, cue, wash: 0, camera: null as unknown as THREE.PerspectiveCamera, bufferHeight: 1, still: false as boolean } satisfies Frame,
    bench: { frames: 0, time: 0, done: false },
  }
}
type Live = ReturnType<typeof createLive>

/** Startup benchmark: skip warm-up frames (shader compile), then count frames over a short window. */
const WARMUP_FRAMES = 3
const SAMPLE_SECONDS = 0.75
const MIN_FPS = 22

function Director({ view, tier, wrapRef, adaptive, onSlow, onCompiled }: {
  view: EnvironmentView
  tier: Tier
  wrapRef: RefObject<HTMLDivElement | null>
  adaptive: boolean
  /** Called once if the device cannot hold MIN_FPS; the SVG backdrop takes over. */
  onSlow: () => void
  onCompiled: () => void
}) {
  const invalidate = useThree((state) => state.invalidate)
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)
  useEffect(() => {
    let alive = true
    // Programs depend on the render target: through the composer the scene is drawn into a linear
    // half-float target, so compile for that one, or every program recompiles on the first frame.
    const target = tier.post ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }) : null
    const previous = gl.getRenderTarget()
    gl.setRenderTarget(target)
    const done = () => { target?.dispose(); if (alive) onCompiled() }
    gl.compileAsync(scene, camera).then(done, done)
    gl.setRenderTarget(previous)
    return () => { alive = false }
  }, [gl, scene, camera, onCompiled, tier.post])
  const [world] = useState(() => buildWorld(tier))
  useEffect(() => () => world.dispose(), [world])

  const sceneValue = view.scene === 'title' ? 0 : 1
  const liveRef = useRef<Live | null>(null)
  const still = view.reducedMotion
  const mood = devMood() ?? view.mood
  const focus = view.focus

  // GSAP runs from this render loop, so there is only ever one animation loop (P-005 §15).
  useEffect(() => {
    gsap.ticker.remove(gsap.updateRoot)
    return () => { gsap.ticker.add(gsap.updateRoot) }
  }, [])

  // Scene change: never blocks the story; the UI has already moved on when this starts.
  useEffect(() => {
    const live = liveRef.current
    if (!live) { liveRef.current = createLive(sceneValue); return }
    if (still) { live.rig.scene = sceneValue; invalidate(); return }
    const tl = gsap.timeline()
    tl.to(live.rig, { scene: sceneValue, duration: 2.4, ease: 'power3.inOut' }, 0)
    if (sceneValue === 1) tl.fromTo(live.rig, { wash: 0 }, { wash: 1, duration: 0.9, ease: 'sine.out', yoyo: true, repeat: 1 }, 0)
    return () => { tl.kill() }
  }, [sceneValue, still, invalidate])

  // Intro: first visit only, skippable with any key or click, skipped for reduced motion.
  useEffect(() => {
    const wrap = wrapRef.current
    const live = liveRef.current
    if (!wrap || !live) return
    let seen = false
    try { seen = sessionStorage.getItem(INTRO_KEY) === '1'; sessionStorage.setItem(INTRO_KEY, '1') } catch { seen = true }
    if (still) {
      live.rig.intro = 0
      wrap.style.opacity = '1'
      invalidate()
      return
    }
    live.rig.intro = seen ? 0 : 1
    const tl = gsap.timeline()
    tl.to(wrap, { opacity: 1, duration: seen ? 0.6 : 1.8, ease: 'power1.out' }, 0)
    if (!seen) tl.to(live.rig, { intro: 0, duration: 4.2, ease: 'power2.inOut' }, 0)
    const skip = () => tl.progress(1)
    window.addEventListener('keydown', skip, { once: true })
    window.addEventListener('pointerdown', skip, { once: true })
    return () => {
      tl.progress(1).kill()
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
    }
  }, [still, wrapRef, invalidate])

  useEffect(() => {
    if (still) return
    const move = (event: PointerEvent) => {
      const live = liveRef.current
      if (!live) return
      live.pointer.tx = (event.clientX / window.innerWidth) * 2 - 1
      live.pointer.ty = -((event.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [still])

  // Reduced motion renders on demand: redraw whenever something the frame depends on changes.
  useEffect(() => { if (still) invalidate() }, [still, focus, mood, invalidate])

  useFrame((state, delta) => {
    const live = liveRef.current
    if (!live) return
    // Software renderers (and some phones) report a real-looking GPU name; measure instead of trusting it.
    const bench = live.bench
    if (!bench.done && !still && adaptive) {
      bench.frames++
      // A held gap (overlay opened during the benchmark) is not slowness: skip it.
      if (bench.frames > WARMUP_FRAMES && delta < 0.5) bench.time += delta
      if (bench.time >= SAMPLE_SECONDS) {
        bench.done = true
        if ((bench.frames - WARMUP_FRAMES) / bench.time < MIN_FPS) { onSlow(); return }
      }
    }
    const dt = Math.min(delta, 0.1)
    live.t = still ? 12 : live.t + dt
    // Real time for tweens, except across a long gap (hidden tab, a held overlay): then step gently.
    live.clock += delta > 0.5 ? dt : delta
    gsap.updateRoot(live.clock)

    const damp = THREE.MathUtils.damp
    const rate = still ? 1e3 : 1
    const step = dt || 1
    const goal = cathedralStates[mood]
    for (const k of stateKeys) live.mood[k] = damp(live.mood[k], goal[k], 1.1 * rate, step)
    const cueGoal: Cues = {
      window: focus === 'start' ? 1 : 0,
      glow: focus === 'continue' ? 1 : 0,
      manuscript: focus === 'load' ? 1 : 0,
      aisle: focus === 'library' ? 1 : 0,
      candles: focus === 'settings' ? 1 : 0,
    }
    for (const k of Object.keys(cueGoal) as (keyof Cues)[]) live.cue[k] = damp(live.cue[k], cueGoal[k], 2.4 * rate, step)

    // Camera: blend title and reading poses, then portrait and landscape, then intro, cues, drift.
    const aspect = state.size.width / Math.max(state.size.height, 1)
    const wide = THREE.MathUtils.smoothstep(aspect, 0.65, 1.35)
    const s = live.rig.scene
    const p = live.pose
    for (const k of poseKeys) {
      const title = THREE.MathUtils.lerp(TITLE_TALL[k], TITLE_WIDE[k], wide)
      const read = THREE.MathUtils.lerp(READ_TALL[k], READ_WIDE[k], wide)
      p[k] = THREE.MathUtils.lerp(title, read, s)
    }
    const titleWeight = 1 - s
    p.pz += live.rig.intro * 7 - live.cue.window * 1.4 * titleWeight
    p.py += live.rig.intro * -0.6 + live.cue.window * 0.15 * titleWeight
    p.ty += live.rig.intro * 1.6 - live.cue.manuscript * 1.1 * titleWeight
    p.tx += -live.cue.aisle * 2.6 * titleWeight
    p.px += -live.cue.aisle * 0.5 * titleWeight

    if (!still) {
      live.pointer.x = damp(live.pointer.x, live.pointer.tx, 2, dt)
      live.pointer.y = damp(live.pointer.y, live.pointer.ty, 2, dt)
      const calm = THREE.MathUtils.lerp(1, 0.4, s)
      const t = live.t
      p.px += (Math.sin(t * 0.071) * 0.22 + live.pointer.x * 0.18) * calm
      p.py += (Math.sin(t * 0.053 + 1) * 0.1 + live.pointer.y * 0.08) * calm
      p.tx += live.pointer.x * 0.7 * calm
      p.ty += live.pointer.y * 0.45 * calm
    }
    const cam = state.camera as THREE.PerspectiveCamera
    cam.position.set(p.px, p.py, p.pz)
    live.target.set(p.tx, p.ty, p.tz)
    cam.lookAt(live.target)
    if (Math.abs(cam.fov - p.fov) > 0.01) { cam.fov = p.fov; cam.updateProjectionMatrix() }

    const fog = state.scene.fog
    if (fog instanceof THREE.FogExp2) fog.density = live.mood.fog * (1 - live.rig.wash * 0.3)
    const f = live.frame
    f.t = live.t
    f.dt = dt
    f.wash = live.rig.wash
    f.camera = cam
    f.bufferHeight = state.gl.domElement.height
    f.still = still
    world.update(f)
  }, -1)

  return (
    <>
      <primitive object={world.group} />
      <Floor tier={tier} world={world} />
    </>
  )
}

function Floor({ tier, world }: { tier: Tier; world: World }) {
  const { map, roughMap } = world.floor
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, -10]}>
      <planeGeometry args={[20, 42]} />
      {tier.reflector ? (
        <MeshReflectorMaterial map={map} roughnessMap={roughMap} roughness={0.9} metalness={0.05}
          blur={[420, 140]} resolution={512} mixBlur={1} mixStrength={1.6} mixContrast={1.05}
          depthScale={0.5} minDepthThreshold={0.4} maxDepthThreshold={1.3} mirror={0.55} envMapIntensity={0.5} />
      ) : (
        <meshStandardMaterial map={map} roughnessMap={roughMap} roughness={0.85} metalness={0.05} envMapIntensity={0.7} />
      )}
    </mesh>
  )
}
