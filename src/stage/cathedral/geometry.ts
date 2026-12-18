// Procedural shapes and textures (P-005): no files, no URLs. Seeded so every run looks the same.
import * as THREE from 'three'

export type Rand = () => number

/** mulberry32: small seeded PRNG. */
export function rng(seed: number): Rand {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Equilateral pointed arch from (-hw, y0) over the apex to (hw, y0), appended to `path`. */
export function pointedArch(path: THREE.Path, hw: number, y0: number) {
  const r = hw * 2
  path.absarc(hw, y0, r, Math.PI, (2 * Math.PI) / 3, true)
  path.absarc(-hw, y0, r, Math.PI / 3, 0, true)
}

/** A lancet outline: straight jambs from y0 to y1, then a pointed head. */
export function lancet<T extends THREE.Path>(path: T, w: number, y0: number, y1: number, x = 0): T {
  const hw = w / 2
  path.moveTo(x - hw, y0)
  path.lineTo(x - hw, y1)
  const r = w
  path.absarc(x + hw, y1, r, Math.PI, (2 * Math.PI) / 3, true)
  path.absarc(x - hw, y1, r, Math.PI / 3, 0, true)
  path.lineTo(x + hw, y0)
  path.closePath()
  return path
}

/** Points along the intrados of a pointed arch, for mouldings. */
export function archCurve(hw: number, y0: number, segments = 24) {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= segments; i++) {
    const s = i / segments
    // Left half turns about the right springing point, right half about the left one.
    const left = s <= 0.5
    const angle = left ? Math.PI - (Math.PI / 3) * s * 2 : Math.PI / 3 - (Math.PI / 3) * (s - 0.5) * 2
    const cx = left ? hw : -hw
    pts.push(new THREE.Vector3(cx + Math.cos(angle) * hw * 2, y0 + Math.sin(angle) * hw * 2, 0))
  }
  return new THREE.CatmullRomCurve3(pts)
}

function canvas(size: number) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  return { c, ctx }
}

function speckle(ctx: CanvasRenderingContext2D, rand: Rand, size: number, count: number, alpha: number) {
  for (let i = 0; i < count; i++) {
    const v = rand() < 0.5 ? 0 : 255
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * rand()})`
    const s = 1 + rand() * 2.5
    ctx.fillRect(rand() * size, rand() * size, s, s)
  }
}

function stains(ctx: CanvasRenderingContext2D, rand: Rand, size: number, count: number, dark: string) {
  for (let i = 0; i < count; i++) {
    const x = rand() * size
    const y = rand() * size
    const r = size * (0.05 + rand() * 0.18)
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, dark)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
}

function crack(ctx: CanvasRenderingContext2D, rand: Rand, x: number, y: number, len: number, style: string) {
  ctx.strokeStyle = style
  ctx.lineWidth = 1 + rand()
  ctx.beginPath()
  ctx.moveTo(x, y)
  let a = rand() * Math.PI * 2
  for (let i = 0; i < len; i++) {
    a += (rand() - 0.5) * 0.9
    x += Math.cos(a) * 6
    y += Math.sin(a) * 6
    ctx.lineTo(x, y)
  }
  ctx.stroke()
}

/** Ashlar blocks with mortar, wear and damp stains. One texture repeat = 4 m. */
export function stoneTexture(rand: Rand) {
  const size = 512
  const { c, ctx } = canvas(size)
  ctx.fillStyle = '#7d7088'
  ctx.fillRect(0, 0, size, size)
  const rows = 8
  const rowH = size / rows
  for (let row = 0; row < rows; row++) {
    const blocks = 3 + Math.floor(rand() * 2)
    const offset = rand() * (size / blocks)
    for (let b = -1; b < blocks; b++) {
      const w = size / blocks
      const x = offset + b * w
      const tone = 108 + Math.floor(rand() * 30)
      ctx.fillStyle = `rgb(${tone - 6},${tone - 14},${tone + 6})`
      ctx.fillRect(x + 2, row * rowH + 2, w - 4, rowH - 4)
    }
  }
  speckle(ctx, rand, size, 9000, 0.14)
  stains(ctx, rand, size, 10, 'rgba(30,22,40,0.35)')
  for (let i = 0; i < 5; i++) crack(ctx, rand, rand() * size, rand() * size, 10 + rand() * 20, 'rgba(25,20,32,0.5)')
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(0.25, 0.25)
  tex.anisotropy = 4
  return tex
}

/** Polished floor: alternating slabs, worn paths, cracks. Colour and roughness maps share a layout. */
export function floorTextures(rand: Rand) {
  const size = 1024
  const tiles = 8
  const t = size / tiles
  const color = canvas(size)
  const rough = canvas(size)
  const layout: number[] = []
  for (let i = 0; i < tiles * tiles; i++) layout.push(rand())
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const dark = (x + y) % 2 === 0
      const v = layout[y * tiles + x]
      const base = dark ? 44 + v * 10 : 86 + v * 16
      color.ctx.fillStyle = `rgb(${base + 4},${base - 4},${base + 14})`
      color.ctx.fillRect(x * t, y * t, t, t)
      const r = dark ? 70 + v * 40 : 100 + v * 50
      rough.ctx.fillStyle = `rgb(${r},${r},${r})`
      rough.ctx.fillRect(x * t, y * t, t, t)
    }
  }
  speckle(color.ctx, rand, size, 26000, 0.1)
  stains(color.ctx, rand, size, 14, 'rgba(18,14,26,0.35)')
  speckle(rough.ctx, rand, size, 12000, 0.25)
  for (let i = 0; i < 9; i++) {
    const x = rand() * size
    const y = rand() * size
    const len = 8 + rand() * 30
    const seed = rand()
    const local = rng(Math.floor(seed * 1e9))
    crack(color.ctx, local, x, y, len, 'rgba(14,10,20,0.7)')
    crack(rough.ctx, rng(Math.floor(seed * 1e9)), x, y, len, 'rgba(255,255,255,0.8)')
  }
  for (const ctx of [color.ctx, rough.ctx]) {
    ctx.strokeStyle = ctx === color.ctx ? 'rgba(12,9,18,0.9)' : 'rgba(255,255,255,1)'
    ctx.lineWidth = 3
    for (let i = 0; i <= tiles; i++) {
      ctx.beginPath(); ctx.moveTo(i * t, 0); ctx.lineTo(i * t, size); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, i * t); ctx.lineTo(size, i * t); ctx.stroke()
    }
  }
  const map = new THREE.CanvasTexture(color.c)
  map.colorSpace = THREE.SRGBColorSpace
  const roughMap = new THREE.CanvasTexture(rough.c)
  for (const tex of [map, roughMap]) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(5, 10.5)
    tex.anisotropy = 8
  }
  return { map, roughMap }
}

export function petalShape() {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(0.05, 0.02, 0.065, 0.1, 0, 0.14)
  s.bezierCurveTo(-0.065, 0.1, -0.05, 0.02, 0, 0)
  return s
}
