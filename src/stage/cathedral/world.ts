// The cathedral, built once from code (P-005): architecture, glass, props, lights and particles.
// `update` runs every frame and allocates nothing.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ParametricGeometry } from 'three/examples/jsm/geometries/ParametricGeometry.js'
import { palette } from './palette'
import type { CathedralState } from './states'
import type { Tier } from './tiers'
import { archCurve, floorTextures, lancet, petalShape, pointedArch, rng, stoneTexture } from './geometry'
import {
  decalFragment, decalVertex, dustFragment, dustVertex, flameFragment, flameVertex, glassVertex, lancetFragment,
  mistFragment, planeVertex, roseFragment, shaftFragment, shaftVertex,
} from './shaders'

export const D = {
  colX: 4.2,
  colR: 0.45,
  cap: 7.5,
  archTop: 11.6,
  spring: 17,
  apex: 22.2,
  apseZ: -30,
  roseY: 12,
  roseR: 3.95,
  navEnd: 10,
  aisleX: 8.6,
  aisleTop: 10,
} as const
const COLUMN_Z = [4, -1, -6, -11, -16, -21]
const WINDOW = new THREE.Vector3(0, D.roseY, D.apseZ + 0.6)
const LIGHT_POOL = new THREE.Vector3(0, 0, -14)

export type Cues = { window: number; glow: number; manuscript: number; aisle: number; candles: number }
export type Frame = {
  t: number
  dt: number
  mood: CathedralState
  cue: Cues
  /** 0…1 soft ivory flare during the start transition. */
  wash: number
  camera: THREE.PerspectiveCamera
  /** Drawing-buffer height, for point sprites. */
  bufferHeight: number
  still: boolean
}

const glassColors = () => [palette.rose, palette.lavender, palette.gold, palette.ivory, '#c9b8e8', palette.mauve].map((c) => new THREE.Color(c))

const at = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s))

function lathe(profile: [number, number][], segments = 24) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments)
}

export function buildWorld(tier: Tier) {
  // Additive light is blended in linear space through the composer but in sRGB on screen (Low),
  // so the composer path needs more gain for the same look.
  const additiveGain = tier.post ? 2.4 : 1
  const trash: { dispose(): void }[] = []
  const keep = <T extends { dispose(): void }>(x: T): T => { trash.push(x); return x }
  const group = new THREE.Group()
  const rand = rng(42017)

  // ---------- textures and materials ----------
  const stoneMap = keep(stoneTexture(rand))
  const floor = floorTextures(rand)
  keep(floor.map); keep(floor.roughMap)

  const stone = keep(new THREE.MeshStandardMaterial({ map: stoneMap, color: '#b4a7c2', roughness: 0.9 }))
  // Cylinders map UV 0…1 around and along, so piers need their own repeat to keep blocks to scale.
  const pierMap = keep(stoneMap.clone())
  pierMap.repeat.set(1, 1.6)
  const pierStone = keep(new THREE.MeshStandardMaterial({ map: pierMap, color: '#b9adc7', roughness: 0.82 }))
  const stoneDark = keep(new THREE.MeshStandardMaterial({ map: stoneMap, color: '#6d6180', roughness: 0.95, side: THREE.DoubleSide }))
  const tracery = keep(new THREE.MeshStandardMaterial({ map: stoneMap, color: '#8a7d99', roughness: 0.85 }))
  const brass = keep(new THREE.MeshStandardMaterial({ color: '#c79f62', metalness: 0.9, roughness: 0.32 }))
  const gilt = keep(new THREE.MeshStandardMaterial({ color: '#dcbd80', metalness: 0.85, roughness: 0.38 }))
  const wax = keep(new THREE.MeshStandardMaterial({ color: palette.ivory, roughness: 0.5, emissive: new THREE.Color(palette.gold), emissiveIntensity: 0.12 }))
  const cloth = keep(new THREE.MeshStandardMaterial({ color: palette.wine, roughness: 0.95 }))
  const paper = keep(new THREE.MeshStandardMaterial({ color: '#efe3cc', roughness: 0.85, emissive: new THREE.Color(palette.gold), emissiveIntensity: 0, side: THREE.DoubleSide }))
  const flower = keep(new THREE.MeshStandardMaterial({ color: '#b08996', roughness: 0.95 }))
  const stem = keep(new THREE.MeshStandardMaterial({ color: '#5d5846', roughness: 1 }))
  const petalMat = keep(new THREE.MeshStandardMaterial({ color: palette.rose, roughness: 0.7, side: THREE.DoubleSide, emissive: new THREE.Color(palette.mauve), emissiveIntensity: 0.08 }))
  const fallenMat = keep(new THREE.MeshStandardMaterial({ color: '#9e7480', roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))

  const glassUniforms = () => ({ uGlass: { value: glassColors() }, uTime: { value: 0 }, uEmission: { value: 1 }, uDamage: { value: 0 } })
  const roseMat = keep(new THREE.ShaderMaterial({
    vertexShader: glassVertex, fragmentShader: roseFragment,
    uniforms: { ...glassUniforms(), uFlare: { value: 0 } },
  }))
  const lancetMat = (w: number, h: number, seed: number) => keep(new THREE.ShaderMaterial({
    vertexShader: glassVertex, fragmentShader: lancetFragment, side: THREE.DoubleSide,
    uniforms: { ...glassUniforms(), uSize: { value: new THREE.Vector2(w, h) }, uSeed: { value: seed } },
  }))

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, placements: THREE.Matrix4[]) => {
    keep(geometry)
    const mesh = new THREE.InstancedMesh(geometry, material, placements.length)
    placements.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    group.add(mesh)
    return mesh
  }

  // ---------- columns: clustered piers with bases, capitals and vaulting shafts ----------
  const piers = COLUMN_Z.flatMap((z) => [[-D.colX, z], [D.colX, z]] as const)
  const shaftH = D.cap - 1.3
  add(new THREE.CylinderGeometry(D.colR, D.colR, shaftH, 20, 1, true).translate(0, 0.6 + shaftH / 2, 0), pierStone, piers.map(([x, z]) => at(x, 0, z)))
  const minor: THREE.Matrix4[] = []
  for (const [x, z] of piers) for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2
    minor.push(at(x + Math.cos(a) * 0.5, 0, z + Math.sin(a) * 0.5))
  }
  add(new THREE.CylinderGeometry(0.17, 0.17, shaftH, 12, 1, true).translate(0, 0.6 + shaftH / 2, 0), pierStone, minor)
  add(lathe([[0, 0], [0.82, 0], [0.82, 0.3], [0.7, 0.36], [0.66, 0.46], [0.56, 0.54], [0.5, 0.6], [0, 0.6]]), stone, piers.map(([x, z]) => at(x, 0, z)))
  // Bell capital with ring and octagonal abacus.
  add(lathe([[0, 0], [0.66, 0], [0.68, 0.06], [0.64, 0.1], [0.66, 0.3], [0.74, 0.46], [0.8, 0.52], [0, 0.52]]), stone, piers.map(([x, z]) => at(x, D.cap - 0.66, z)))
  add(new THREE.CylinderGeometry(0.92, 0.92, 0.14, 8).translate(0, 0.07, 0), stone, piers.map(([x, z]) => at(x, D.cap - 0.14, z, Math.PI / 8)))
  add(new THREE.TorusGeometry(0.67, 0.045, 6, 24).rotateX(Math.PI / 2), stone, piers.map(([x, z]) => at(x, 0.62, z)))
  // Vaulting shafts rise from the capitals on the nave side up to the springing.
  const vaultShaftH = D.spring - D.cap
  add(new THREE.CylinderGeometry(0.12, 0.12, vaultShaftH, 8, 1, true).translate(0, vaultShaftH / 2, 0), stone,
    piers.map(([x, z]) => at(x - Math.sign(x) * 0.55, D.cap, z)))

  // ---------- arcade, clerestory and aisles, one bay at a time ----------
  const bays = COLUMN_Z.slice(1).map((z, i) => (COLUMN_Z[i] + z) / 2)
  const half = 2.5
  const archHw = half - 0.5
  const arcade = new THREE.Shape()
  arcade.moveTo(-half, 0)
  arcade.lineTo(-archHw, 0)
  pointedArch(arcade, archHw, 0)
  arcade.lineTo(half, 0)
  arcade.lineTo(half, D.archTop - D.cap)
  arcade.lineTo(-half, D.archTop - D.cap)
  arcade.closePath()
  const arcadeGeo = new THREE.ExtrudeGeometry(arcade, { depth: 0.8, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1, curveSegments: 18 }).translate(0, 0, -0.4)
  const sides = [-1, 1] as const
  add(arcadeGeo, stone, sides.flatMap((s) => bays.map((z) => at(s * D.colX, D.cap, z, Math.PI / 2))))
  // Roll moulding on both faces of every arch.
  add(new THREE.TubeGeometry(archCurve(archHw, 0), 40, 0.09, 6, false), stone,
    sides.flatMap((s) => bays.flatMap((z) => [at(s * D.colX - 0.42, D.cap, z, Math.PI / 2), at(s * D.colX + 0.42, D.cap, z, Math.PI / 2)])))
  // String course above the arcade.
  add(new THREE.BoxGeometry(0.22, 0.22, COLUMN_Z[0] - COLUMN_Z[COLUMN_Z.length - 1]), stone,
    sides.map((s) => at(s * (D.colX - 0.45), D.archTop + 0.05, (COLUMN_Z[0] + COLUMN_Z[COLUMN_Z.length - 1]) / 2)))

  const clerH = D.spring - D.archTop
  const clerestory = new THREE.Shape()
  clerestory.moveTo(-half, 0)
  clerestory.lineTo(half, 0)
  clerestory.lineTo(half, clerH)
  clerestory.lineTo(-half, clerH)
  clerestory.closePath()
  clerestory.holes.push(lancet(new THREE.Path(), 1.0, 0.9, 3.5))
  add(new THREE.ExtrudeGeometry(clerestory, { depth: 0.6, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -0.3), stone,
    sides.flatMap((s) => bays.map((z) => at(s * D.colX, D.archTop, z, Math.PI / 2))))
  const clerGlass = new THREE.ShapeGeometry(lancet(new THREE.Shape(), 1.0, 0.9, 3.5), 12)
  const clerMat = lancetMat(1.0, 4.4, 3)
  add(clerGlass, clerMat, sides.flatMap((s) => bays.map((z) => at(s * (D.colX + 0.32), D.archTop, z, Math.PI / 2))))

  // Aisle walls with tall lancets. Left and right glass are separate so a cue can light one aisle.
  const aisle = new THREE.Shape()
  aisle.moveTo(-half, 0)
  aisle.lineTo(half, 0)
  aisle.lineTo(half, D.aisleTop)
  aisle.lineTo(-half, D.aisleTop)
  aisle.closePath()
  aisle.holes.push(lancet(new THREE.Path(), 1.3, 2.2, 6.4))
  add(new THREE.ExtrudeGeometry(aisle, { depth: 0.7, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -0.35), stone,
    sides.flatMap((s) => bays.map((z) => at(s * D.aisleX, 0, z, Math.PI / 2))))
  const aisleGlassGeo = new THREE.ShapeGeometry(lancet(new THREE.Shape(), 1.3, 2.2, 6.4), 12)
  const aisleLeftMat = lancetMat(1.3, 7.6, 5)
  const aisleRightMat = lancetMat(1.3, 7.6, 8)
  add(aisleGlassGeo, aisleLeftMat, bays.map((z) => at(-(D.aisleX + 0.2), 0, z, Math.PI / 2)))
  add(aisleGlassGeo.clone(), aisleRightMat, bays.map((z) => at(D.aisleX + 0.2, 0, z, Math.PI / 2)))
  const aisleLen = COLUMN_Z[0] - D.apseZ
  add(new THREE.BoxGeometry(D.aisleX - D.colX + 0.8, 0.35, aisleLen), stoneDark,
    sides.map((s) => at(s * (D.colX + D.aisleX) / 2, D.aisleTop, (COLUMN_Z[0] + D.apseZ) / 2)))

  // Chancel walls close the sanctuary between the last pier and the apse.
  const chancelLen = COLUMN_Z[COLUMN_Z.length - 1] - D.apseZ
  add(new THREE.BoxGeometry(0.8, D.spring, chancelLen), stone,
    sides.map((s) => at(s * (D.colX + 0.2), D.spring / 2, D.apseZ + chancelLen / 2)))

  // ---------- apse wall: rose window and two lancets ----------
  const apse = new THREE.Shape()
  apse.moveTo(-10, 0)
  apse.lineTo(10, 0)
  apse.lineTo(10, 25)
  apse.lineTo(-10, 25)
  apse.closePath()
  const roseHole = new THREE.Path()
  roseHole.absarc(0, D.roseY, D.roseR + 0.05, 0, Math.PI * 2, false)
  apse.holes.push(roseHole)
  apse.holes.push(lancet(new THREE.Path(), 1.2, 2.8, 6.7, -2.9))
  apse.holes.push(lancet(new THREE.Path(), 1.2, 2.8, 6.7, 2.9))
  add(new THREE.ExtrudeGeometry(apse, { depth: 1.2, bevelEnabled: false, curveSegments: 96 }).translate(0, 0, -0.6), stone, [at(0, 0, D.apseZ)])

  const roseGlass = new THREE.Mesh(keep(new THREE.CircleGeometry(D.roseR + 0.05, 160)), roseMat)
  roseGlass.position.set(0, D.roseY, D.apseZ)
  group.add(roseGlass)
  const apseLancetMat = lancetMat(1.2, 4.9, 1)
  add(new THREE.ShapeGeometry(lancet(new THREE.Shape(), 1.2, 0, 3.9), 12), apseLancetMat, [at(-2.9, 2.8, D.apseZ), at(2.9, 2.8, D.apseZ)])

  // Rose frame and three-dimensional tracery that matches the shader's lead lines.
  const R = D.roseR
  const ring = (radius: number, tube: number, z: number) => new THREE.TorusGeometry(radius, tube, 10, 160).translate(0, 0, z)
  add(mergeGeometries([
    ring(R + 0.12, 0.26, 0.62), ring(R + 0.58, 0.13, 0.62), ring(R + 0.9, 0.08, 0.6),
    ring(R * 0.17, 0.05, 0.2), ring(R * 0.21, 0.05, 0.2), ring(R * 0.63, 0.06, 0.2), ring(R * 0.68, 0.06, 0.2),
  ]), tracery, [at(0, D.roseY, D.apseZ)])
  const N = 16
  const spokes: THREE.Matrix4[] = []
  const outerSpokes: THREE.Matrix4[] = []
  const roundels: THREE.Matrix4[] = []
  for (let k = 0; k < N; k++) {
    const a = (k * Math.PI * 2) / N
    const mid = R * 0.42
    spokes.push(at(Math.cos(a) * mid, D.roseY + Math.sin(a) * mid, D.apseZ + 0.2, 0, 0, a - Math.PI / 2))
    const outer = R * 0.8225
    outerSpokes.push(at(Math.cos(a) * outer, D.roseY + Math.sin(a) * outer, D.apseZ + 0.2, 0, 0, a - Math.PI / 2))
    const b = a + Math.PI / N
    roundels.push(at(Math.cos(b) * R * 0.822, D.roseY + Math.sin(b) * R * 0.822, D.apseZ + 0.2))
  }
  add(new THREE.BoxGeometry(0.09, R * 0.42, 0.28), tracery, spokes)
  add(new THREE.BoxGeometry(0.08, R * 0.285, 0.24), tracery, outerSpokes)
  add(new THREE.TorusGeometry(R * 0.118, 0.04, 8, 40), tracery, roundels)

  // ---------- vault: pointed barrel with transverse, diagonal and ridge ribs ----------
  const vaultY = (u: number) => D.spring + (D.apex - D.spring) * Math.pow(Math.sin(Math.PI * u), 0.75)
  const vault = new ParametricGeometry((u, v, target) => {
    target.set(THREE.MathUtils.lerp(-D.colX, D.colX, u), vaultY(u), THREE.MathUtils.lerp(D.navEnd, D.apseZ + 0.6, v))
  }, 28, 48)
  const vaultMesh = new THREE.Mesh(keep(vault), stoneDark)
  group.add(vaultMesh)
  const ribs: THREE.BufferGeometry[] = []
  const rib = (from: [number, number], to: [number, number]) => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 12; i++) {
      const s = i / 12
      pts.push(new THREE.Vector3(THREE.MathUtils.lerp(from[0], to[0], s), vaultY(s) - 0.12, THREE.MathUtils.lerp(from[1], to[1], s)))
    }
    ribs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.13, 6, false))
  }
  for (const z of [...COLUMN_Z, D.apseZ + 0.7]) rib([-D.colX, z], [D.colX, z])
  const allZ = [...COLUMN_Z, D.apseZ + 0.7]
  for (let i = 0; i < allZ.length - 1; i++) {
    rib([-D.colX, allZ[i]], [D.colX, allZ[i + 1]])
    rib([D.colX, allZ[i]], [-D.colX, allZ[i + 1]])
  }
  ribs.push(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, D.apex - 0.12, D.navEnd), new THREE.Vector3(0, D.apex - 0.12, D.apseZ + 0.6)), 4, 0.11, 6, false))
  const ribGeo = keep(mergeGeometries(ribs))
  ribs.forEach((g) => g.dispose())
  group.add(new THREE.Mesh(ribGeo, stone))
  // Bosses where diagonal ribs cross.
  add(new THREE.IcosahedronGeometry(0.32, 1), gilt, allZ.slice(0, -1).map((z, i) => at(0, D.apex - 0.2, (z + allZ[i + 1]) / 2)))

  // ---------- sanctuary: steps, altar, retable, manuscript ----------
  add(new THREE.BoxGeometry(7, 0.22, 6), stone, [at(0, 0.11, -26.6)])
  add(new THREE.BoxGeometry(6, 0.22, 5), stone, [at(0, 0.33, -27.1)])
  add(new THREE.BoxGeometry(5, 0.22, 4), stone, [at(0, 0.55, -27.6)])
  const altarZ = -28.1
  add(new THREE.BoxGeometry(3.2, 1.05, 1.2), stone, [at(0, 1.185, altarZ)])
  add(new THREE.BoxGeometry(3.5, 0.1, 1.4), stone, [at(0, 1.76, altarZ)])
  add(new THREE.BoxGeometry(2.7, 0.86, 0.02), cloth, [at(0, 1.2, altarZ + 0.62)])
  add(new THREE.BoxGeometry(2.7, 0.05, 0.03), gilt, [at(0, 1.6, altarZ + 0.635), at(0, 0.8, altarZ + 0.635)])
  // Retable with three niches; a wine-dark ground shows through them.
  const retable = new THREE.Shape()
  retable.moveTo(-2, 0)
  retable.lineTo(2, 0)
  retable.lineTo(2, 3.2)
  retable.lineTo(-2, 3.2)
  retable.closePath()
  for (const x of [-1.15, 0, 1.15]) retable.holes.push(lancet(new THREE.Path(), 0.72, 0.5, 1.9, x))
  add(new THREE.ExtrudeGeometry(retable, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 12 }), stone, [at(0, 1.81, -29.15)])
  add(new THREE.BoxGeometry(4, 3.2, 0.02), cloth, [at(0, 1.81 + 1.6, -29.18)])
  add(new THREE.BoxGeometry(4.1, 0.08, 0.34), gilt, [at(0, 1.81 + 3.2, -29.0)])

  // Open manuscript, tilted towards the nave.
  const book = new THREE.Group()
  book.position.set(0, 1.9, altarZ + 0.1)
  book.rotation.x = 0.32
  book.scale.setScalar(1.35)
  const cover = new THREE.Mesh(keep(new THREE.BoxGeometry(0.66, 0.025, 0.46)), cloth)
  book.add(cover)
  const pageGeo = keep(new THREE.PlaneGeometry(0.3, 0.42, 10, 1))
  const pos = pageGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    pos.setZ(i, 0.035 * Math.sin((Math.PI * (x + 0.15)) / 0.3) * (x < 0 ? 1 : 0.6))
  }
  pageGeo.computeVertexNormals()
  for (const side of [-1, 1]) {
    const page = new THREE.Mesh(pageGeo, paper)
    page.rotation.x = -Math.PI / 2
    page.rotation.z = side < 0 ? 0 : Math.PI
    page.position.set(side * 0.16, 0.02, 0)
    book.add(page)
  }
  group.add(book)

  // ---------- candles ----------
  const candleTips: number[] = []
  const candles: THREE.Matrix4[] = []
  const candle = (x: number, y: number, z: number, h: number, r = 0.03) => {
    candles.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(r / 0.03, h, r / 0.03)))
    candleTips.push(x, y + h + 0.05, z)
  }
  // Altar candlesticks.
  const stick = lathe([[0, 0], [0.16, 0], [0.16, 0.04], [0.06, 0.1], [0.04, 0.3], [0.09, 0.34], [0.03, 0.4], [0.05, 0.5], [0.07, 0.52], [0, 0.52]], 16)
  add(stick, brass, [at(-1.35, 1.81, altarZ), at(1.35, 1.81, altarZ)])
  candle(-1.35, 2.33, altarZ, 0.34, 0.035)
  candle(1.35, 2.33, altarZ, 0.34, 0.035)
  // Tall candles flanking the steps.
  const tall = lathe([[0, 0], [0.3, 0], [0.3, 0.06], [0.1, 0.16], [0.06, 0.7], [0.12, 0.78], [0.05, 0.9], [0.1, 1.05], [0.13, 1.08], [0, 1.08]], 18)
  add(tall, brass, [at(-2.4, 0, -23.2), at(2.4, 0, -23.2)])
  candle(-2.4, 1.08, -23.2, 0.62, 0.05)
  candle(2.4, 1.08, -23.2, 0.62, 0.05)
  // Votive racks: three tiers on each side.
  const racks: THREE.Matrix4[] = []
  const legs: THREE.Matrix4[] = []
  for (const s of sides) {
    const x0 = s * 3.25
    for (let tierIndex = 0; tierIndex < 3; tierIndex++) {
      const y = 0.78 + tierIndex * 0.18
      const z = -22.3 - tierIndex * 0.22
      racks.push(at(x0, y, z))
      for (let i = 0; i < 6; i++) candle(x0 - 0.6 + i * 0.24 + (rand() - 0.5) * 0.05, y + 0.02, z + (rand() - 0.5) * 0.05, 0.08 + rand() * 0.14, 0.024)
    }
    for (const dx of [-0.72, 0.72]) for (const dz of [-0.05, -0.75]) legs.push(at(x0 + dx, 0, -22.3 + dz))
  }
  add(new THREE.BoxGeometry(1.5, 0.03, 0.24), brass, racks)
  add(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 6).translate(0, 0.6, 0), brass, legs)
  const unitCandle = new THREE.CylinderGeometry(0.03, 0.03, 1, 10).translate(0, 0.5, 0)
  add(unitCandle, wax, candles)

  const flameGeo = keep(new THREE.BufferGeometry())
  flameGeo.setAttribute('position', new THREE.Float32BufferAttribute(candleTips, 3))
  flameGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(candleTips.filter((_, i) => i % 3 === 0).map(() => rand()), 1))
  const flameMat = keep(new THREE.ShaderMaterial({
    vertexShader: flameVertex, fragmentShader: flameFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uScale: { value: 800 }, uSize: { value: 0.26 }, uIntensity: { value: 1 },
      uCore: { value: new THREE.Color(palette.ivory) }, uMid: { value: new THREE.Color('#f6c27a') }, uEdge: { value: new THREE.Color(palette.mauve) },
    },
  }))
  const flames = new THREE.Points(flameGeo, flameMat)
  flames.frustumCulled = false
  group.add(flames)

  // ---------- faded flowers, incense brazier, fallen petals ----------
  const vase = lathe([[0, 0], [0.09, 0], [0.12, 0.08], [0.14, 0.2], [0.08, 0.32], [0.06, 0.36], [0.09, 0.4], [0, 0.4]], 18)
  add(vase, gilt, [at(-1.95, 0.66, -25.3), at(1.95, 0.66, -25.3)])
  const heads: THREE.Matrix4[] = []
  const stems: THREE.Matrix4[] = []
  for (const s of sides) for (let i = 0; i < 9; i++) {
    const x = s * 1.95 + (rand() - 0.5) * 0.5
    const z = -25.3 + (rand() - 0.5) * 0.4
    const h = 0.3 + rand() * 0.35
    const base = new THREE.Vector3(s * 1.95, 1.04, -25.3)
    const top = new THREE.Vector3(x, 1.04 + h, z)
    const dir = top.clone().sub(base)
    const len = dir.length()
    stems.push(new THREE.Matrix4().compose(base, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), new THREE.Vector3(1, len, 1)))
    heads.push(new THREE.Matrix4().compose(top, new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, 0)), new THREE.Vector3(1, 0.75 + rand() * 0.3, 1).multiplyScalar(0.8 + rand() * 0.5)))
  }
  add(new THREE.CylinderGeometry(0.006, 0.008, 1, 4).translate(0, 0.5, 0), stem, stems)
  add(new THREE.IcosahedronGeometry(0.06, 1), flower, heads)
  const brazier = lathe([[0, 0], [0.04, 0], [0.04, 0.7], [0.2, 0.74], [0.26, 0.86], [0.24, 0.9], [0, 0.82]], 16)
  add(brazier, brass, [at(1.15, 0, -22.6)])

  const petalGeo = keep(new THREE.ShapeGeometry(petalShape(), 8))
  const fallen: THREE.Matrix4[] = []
  for (let i = 0; i < 46; i++) {
    const onStep = rand() < 0.45
    const x = (rand() - 0.5) * (onStep ? 4.6 : 6)
    const z = onStep ? -25.2 - rand() * 0.6 : -23 + rand() * 4
    const y = onStep ? 0.67 : 0.015
    fallen.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, rand() * 6.28)), new THREE.Vector3(1, 1, 1).multiplyScalar(0.7 + rand() * 0.5)))
  }
  const fallenMesh = new THREE.InstancedMesh(petalGeo, fallenMat, fallen.length)
  fallen.forEach((m, i) => fallenMesh.setMatrixAt(i, m))
  fallenMesh.computeBoundingSphere()
  group.add(fallenMesh)

  // ---------- light: shafts, projected pattern, dust ----------
  const shaftMats: THREE.ShaderMaterial[] = []
  const shaftGeo = keep(new THREE.PlaneGeometry(1, 1, 1, 12).translate(0, 0.5, 0))
  const shaftDefs: { a: THREE.Vector3; b: THREE.Vector3; top: number; bottom: number }[] = [
    { a: new THREE.Vector3(0, D.roseY, D.apseZ + 0.6), b: LIGHT_POOL.clone(), top: 6.4, bottom: 5.2 },
    { a: new THREE.Vector3(-1.9, D.roseY + 0.8, D.apseZ + 0.6), b: new THREE.Vector3(-2.6, 0, -17.5), top: 2.6, bottom: 2.2 },
    { a: new THREE.Vector3(1.7, D.roseY - 0.9, D.apseZ + 0.6), b: new THREE.Vector3(2.3, 0, -11.5), top: 2.4, bottom: 2.4 },
  ]
  const view = new THREE.Vector3(0, 2.2, 7)
  shaftDefs.forEach((def, si) => {
    for (let card = 0; card < 3; card++) {
      const mat = keep(new THREE.ShaderMaterial({
        vertexShader: shaftVertex, fragmentShader: shaftFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 }, uIntensity: { value: 0.15 }, uSeed: { value: si * 3.1 + card * 1.7 },
          uColA: { value: new THREE.Color(palette.gold) }, uColB: { value: new THREE.Color(si === 1 ? palette.lavender : palette.rose) },
          uLen: { value: def.a.distanceTo(def.b) }, uWTop: { value: def.top * (1 - card * 0.18) }, uWBottom: { value: def.bottom * (1 - card * 0.12) },
        },
      }))
      shaftMats.push(mat)
      const mesh = new THREE.Mesh(shaftGeo, mat)
      const y = def.a.clone().sub(def.b).normalize()
      const toView = view.clone().sub(def.b)
      const z = toView.sub(y.clone().multiplyScalar(toView.dot(y))).normalize()
      const x = new THREE.Vector3().crossVectors(y, z).normalize()
      const roll = new THREE.Quaternion().setFromAxisAngle(y, (card - 1) * 0.45)
      mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).premultiply(roll)
      mesh.position.copy(def.b)
      mesh.renderOrder = 3
      group.add(mesh)
    }
  })

  const decalMat = keep(new THREE.ShaderMaterial({
    vertexShader: decalVertex, fragmentShader: decalFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    // The composer's depth buffer is coarser than the screen's; keep floor overlays off the floor.
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { uGlass: { value: glassColors() }, uIntensity: { value: 0.3 }, uTime: { value: 0 } },
  }))
  const decal = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), decalMat)
  decal.rotation.x = -Math.PI / 2
  decal.scale.set(6.4, 9.5, 1)
  decal.position.set(LIGHT_POOL.x, 0.02, LIGHT_POOL.z)
  decal.renderOrder = 2
  group.add(decal)

  const dustCount = tier.dust
  const dustPos = new Float32Array(dustCount * 3)
  const dustSeed = new Float32Array(dustCount)
  const height = 15
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rand() - 0.5) * 11
    dustPos[i * 3 + 1] = rand() * height
    dustPos[i * 3 + 2] = -28 + rand() * 33
    dustSeed[i] = rand()
  }
  const dustGeo = keep(new THREE.BufferGeometry())
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1))
  const dustMat = keep(new THREE.ShaderMaterial({
    vertexShader: dustVertex, fragmentShader: dustFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uSize: { value: 0.028 }, uScale: { value: 800 }, uAmount: { value: 0.7 }, uHeight: { value: height },
      uShaftA: { value: WINDOW.clone() }, uShaftB: { value: LIGHT_POOL.clone() }, uColor: { value: new THREE.Color(palette.gold) },
    },
  }))
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  dust.renderOrder = 4
  group.add(dust)

  // ---------- incense ----------
  const mists: THREE.Mesh[] = []
  const mistMats: THREE.ShaderMaterial[] = []
  if (tier.mist) {
    const mistGeo = keep(new THREE.PlaneGeometry(1.6, 2.6))
    for (let i = 0; i < 4; i++) {
      const mat = keep(new THREE.ShaderMaterial({
        vertexShader: planeVertex, fragmentShader: mistFragment, transparent: true, depthWrite: false,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.12 }, uSeed: { value: i * 4.3 }, uColor: { value: new THREE.Color(i % 2 ? palette.lavender : palette.ivory) } },
      }))
      const m = new THREE.Mesh(mistGeo, mat)
      m.position.set(1.15 + (i - 1.5) * 0.25, 2.0 + i * 0.9, -22.6 - i * 0.3)
      m.renderOrder = 5
      mists.push(m)
      mistMats.push(mat)
      group.add(m)
    }
  }

  // ---------- falling petals ----------
  const petalCount = tier.petals
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, Math.max(petalCount, 1))
  petals.count = petalCount
  petals.frustumCulled = false
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const petalState = new Float32Array(Math.max(petalCount, 1) * 5)
  for (let i = 0; i < petalCount; i++) {
    petalState[i * 5] = (rand() - 0.5) * 9
    petalState[i * 5 + 1] = rand() * 12
    petalState[i * 5 + 2] = -22 + rand() * 26
    petalState[i * 5 + 3] = rand() * 6.28
    petalState[i * 5 + 4] = rand()
  }
  group.add(petals)
  const dummy = new THREE.Object3D()

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(palette.dusk, palette.plum, 0.5)
  const key = new THREE.SpotLight(palette.gold, 0, 0, 0.62, 0.9, 1.5)
  key.position.copy(WINDOW)
  key.target.position.copy(LIGHT_POOL)
  const roseFill = new THREE.PointLight(palette.mauve, 0, 30, 1.6)
  roseFill.position.set(0, D.roseY - 1, D.apseZ + 2.5)
  const violet = new THREE.DirectionalLight(palette.lavender, 0.3)
  violet.position.set(-6, 10, 12)
  const candleL = new THREE.PointLight('#f3b97c', 0, 10, 2)
  candleL.position.set(-3.1, 1.5, -22.6)
  const candleR = new THREE.PointLight('#f3b97c', 0, 10, 2)
  candleR.position.set(3.1, 1.5, -22.6)
  const altarGlow = new THREE.PointLight('#f6c98a', 0, 7, 2)
  altarGlow.position.set(0, 2.9, altarZ + 0.9)
  const bounce = new THREE.PointLight(palette.gold, 0, 16, 1.6)
  bounce.position.set(LIGHT_POOL.x, 1.2, LIGHT_POOL.z)
  const aisleL = new THREE.PointLight(palette.lavender, 0, 20, 1.4)
  aisleL.position.set(-6.6, 5, -9)
  const aisleR = new THREE.PointLight(palette.lavender, 0, 20, 1.4)
  aisleR.position.set(6.6, 5, -9)
  group.add(hemi, key, key.target, roseFill, violet, candleL, candleR, altarGlow, aisleL, aisleR, bounce)

  const warm = new THREE.Color(palette.gold)
  const cool = new THREE.Color(palette.lavender)
  const glassMats = [roseMat, clerMat, apseLancetMat, aisleLeftMat, aisleRightMat]

  function update(f: Frame) {
    const { mood, cue, t } = f
    const tan = Math.tan(THREE.MathUtils.degToRad(f.camera.fov) / 2)
    const pxScale = f.bufferHeight / (2 * tan)
    for (const m of glassMats) { m.uniforms.uTime.value = t; m.uniforms.uDamage.value = mood.glassDamage }
    roseMat.uniforms.uEmission.value = 2.6 * mood.windowEmission * (1 + cue.window * 0.4)
    roseMat.uniforms.uFlare.value = f.wash * 0.9
    apseLancetMat.uniforms.uEmission.value = 1.25 * mood.windowEmission
    clerMat.uniforms.uEmission.value = 0.75 * mood.windowEmission
    aisleLeftMat.uniforms.uEmission.value = (0.6 + cue.aisle * 1.4) * mood.windowEmission
    aisleRightMat.uniforms.uEmission.value = 0.55 * mood.windowEmission

    const beam = mood.windowEmission * (1 + cue.window * 0.5 + f.wash * 0.8)
    for (const m of shaftMats) { m.uniforms.uTime.value = t; m.uniforms.uIntensity.value = 0.11 * beam * Math.sqrt(additiveGain) }
    decalMat.uniforms.uIntensity.value = 0.42 * beam * additiveGain
    bounce.intensity = 26 * beam
    decalMat.uniforms.uTime.value = t

    dustMat.uniforms.uTime.value = t
    dustMat.uniforms.uScale.value = pxScale
    dustMat.uniforms.uAmount.value = Math.min(1, mood.dust / 1.4)

    const flick = f.still ? 1 : 0.86 + 0.08 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 13.1 + 1.7)
    const flick2 = f.still ? 1 : 0.86 + 0.08 * Math.sin(t * 6.1 + 2) + 0.06 * Math.sin(t * 11.7 + 0.4)
    const candlePower = mood.candles * (1 + cue.candles * 0.7)
    flameMat.uniforms.uTime.value = t
    flameMat.uniforms.uScale.value = pxScale
    flameMat.uniforms.uIntensity.value = candlePower
    candleL.intensity = 16 * candlePower * flick
    candleR.intensity = 16 * candlePower * flick2
    altarGlow.intensity = 7 * mood.candles + cue.glow * 12 + cue.manuscript * 8
    paper.emissiveIntensity = 0.08 + cue.manuscript * 0.8 + cue.glow * 0.2
    wax.emissiveIntensity = 0.1 + cue.candles * 0.15

    hemi.intensity = 0.8 * mood.ambient
    key.intensity = 520 * beam
    key.color.copy(cool).lerp(warm, mood.temperature)
    roseFill.intensity = 45 * mood.windowEmission * (1 + cue.window * 0.4)
    violet.intensity = 0.5 * mood.ambient
    aisleL.intensity = 10 * mood.ambient + cue.aisle * 70
    aisleR.intensity = 10 * mood.ambient

    for (let i = 0; i < mists.length; i++) {
      mists[i].quaternion.copy(f.camera.quaternion)
      mistMats[i].uniforms.uTime.value = t
      mistMats[i].uniforms.uOpacity.value = 0.11 * mood.ambient
    }

    petals.visible = !f.still && petalCount > 0
    if (petals.visible) {
      petals.count = Math.round(petalCount * Math.min(1, mood.petals / 1.4))
      const dt = Math.min(f.dt, 0.1)
      for (let i = 0; i < petals.count; i++) {
        const o = i * 5
        const phase = petalState[o + 3]
        const speed = petalState[o + 4]
        petalState[o + 1] -= dt * (0.16 + 0.12 * speed)
        petalState[o] += Math.sin(t * 0.9 + phase) * dt * 0.28
        petalState[o + 2] += Math.cos(t * 0.6 + phase) * dt * 0.12
        if (petalState[o + 1] < 0) {
          petalState[o + 1] = 11 + speed * 2
          petalState[o] = Math.sin(phase * 13.7 + t) * 4.5
        }
        dummy.position.set(petalState[o], petalState[o + 1], petalState[o + 2])
        dummy.rotation.set(t * (0.8 + speed) + phase, Math.sin(t * 0.7 + phase) * 1.4, Math.cos(t * 0.5 + phase))
        dummy.updateMatrix()
        petals.setMatrixAt(i, dummy.matrix)
      }
      petals.instanceMatrix.needsUpdate = true
    }
  }

  function dispose() {
    for (const x of trash) x.dispose()
    group.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose() })
  }

  return { group, update, dispose, floor, stoneMaterial: stone }
}

export type World = ReturnType<typeof buildWorld>
