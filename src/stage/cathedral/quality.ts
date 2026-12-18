// Quality tier detection for the cathedral layer (P-005). Imported eagerly: keep it free of three.js.
import type { GraphicsQuality } from '../../contracts/view'
export type Quality = 'high' | 'medium' | 'low' | 'off'

export const tiers: readonly Quality[] = ['high', 'medium', 'low', 'off']

/** One step down; `off` hands the screen back to the SVG backdrop. */
export function lower(quality: Quality): Quality {
  return tiers[Math.min(tiers.indexOf(quality) + 1, tiers.length - 1)]
}

/** Renderers that run on the CPU: the SVG backdrop serves those players better than a slideshow. */
const softwareRenderer = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i

export function rendererName(gl: WebGL2RenderingContext): string {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '')
}

/** A tier pinned with `?env=high|medium|low` (developer request): no auto-detection, no auto-degrade. */
export function pinnedTier(): Exclude<Quality, 'off'> | null {
  if (typeof window === 'undefined') return null
  const forced = new URLSearchParams(window.location.search).get('env')
  return forced === 'high' || forced === 'medium' || forced === 'low' ? forced : null
}

const benchVertex = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`
const benchFragment = `#version 300 es
precision highp float; out vec4 o; uniform float k;
void main() {
  vec2 q = gl_FragCoord.xy * 0.01 + k; float s = 0.0;
  for (int i = 0; i < 48; i++) { q = vec2(sin(q.y * 1.7 + s), cos(q.x * 1.3 - s)); s += q.x * q.y; }
  o = vec4(fract(s), q, 1.0);
}`

/**
 * Times a small, fragment-heavy draw before any three.js code is loaded. A GPU finishes it in a
 * millisecond or two; CPU renderers take tens of milliseconds and would stall the UI for seconds
 * compiling the cathedral, whatever renderer name they report.
 */
export function benchmark(gl: WebGL2RenderingContext): { compile: number; draw: number } {
  const shader = (type: number, src: string) => {
    const sh = gl.createShader(type)!
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    return sh
  }
  const c0 = performance.now()
  const prog = gl.createProgram()!
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, benchVertex))
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, benchFragment))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return { compile: Infinity, draw: Infinity }
  gl.useProgram(prog)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const pixel = new Uint8Array(4)
  const k = gl.getUniformLocation(prog, 'k')
  // Warm-up draw absorbs driver compile; then time four draws synchronised by readPixels.
  gl.uniform1f(k, 0)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  const compile = performance.now() - c0
  const t0 = performance.now()
  for (let i = 1; i <= 4; i++) {
    gl.uniform1f(k, i)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  return { compile, draw: performance.now() - t0 }
}

/** Above this many milliseconds for the benchmark, the SVG backdrop serves the player better. */
export const BENCH_LIMIT_MS = 12

/** An explicit tier: the developer's `?env=` pin first, then the player's choice in Cài đặt. */
export function explicitTier(choice: GraphicsQuality): Exclude<Quality, 'off'> | null {
  return pinnedTier() ?? (choice === 'high' || choice === 'medium' || choice === 'low' ? choice : null)
}

/** Only `auto` without a pin measures the device and steps down on its own. */
export function isAdaptive(choice: GraphicsQuality) {
  return explicitTier(choice) === null
}

export function detectQuality(choice: GraphicsQuality = 'auto'): Quality {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 'off'
  const forced = new URLSearchParams(window.location.search).get('env')
  if (forced === 'off' || import.meta.env.VITE_ENVIRONMENT_3D === 'false') return 'off'
  if (choice === 'off' && !pinnedTier()) return 'off'

  const pinned = explicitTier(choice)
  // Automated browsers (WebDriver, Playwright) rarely have a dependable GPU: headless WebKit reports
  // "Apple GPU" yet presents frames in software. They get the SVG unless a tier is pinned, which the
  // environment e2e spec does on purpose. Players' browsers never set navigator.webdriver.
  if (!pinned && navigator.webdriver) return 'off'
  const canvas = document.createElement('canvas')
  let gl: WebGL2RenderingContext | null = null
  try {
    // An explicit tier (a pin or the player's choice) is honoured even on a slow or software renderer.
    gl = canvas.getContext('webgl2', pinned ? undefined : { failIfMajorPerformanceCaveat: true })
  } catch {
    gl = null
  }
  if (!gl) return 'off'
  const name = rendererName(gl)
  if (pinned) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return pinned }
  if (softwareRenderer.test(name)) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return 'off' }
  canvas.width = canvas.height = 256
  gl.viewport(0, 0, 256, 256)
  const ms = benchmark(gl)
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  if (import.meta.env.DEV) console.info(`[cathedral] renderer "${name}", compile ${ms.compile.toFixed(1)} ms, draw ${ms.draw.toFixed(1)} ms`)
  if (ms.draw > BENCH_LIMIT_MS) return 'off'
  const coarse = window.matchMedia('(pointer: coarse)').matches
  if (coarse) return 'low'
  const cores = navigator.hardwareConcurrency ?? 4
  return cores >= 8 ? 'high' : 'medium'
}
