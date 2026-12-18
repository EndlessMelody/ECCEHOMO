// Procedural interface scenery: a twilight nave with a rose window (P-004).
// It is UI decoration drawn in code, not game media, so it never stands in for a background asset.
import { memo } from 'react'
import styles from './scene.module.css'

export type SceneTheme = 'daylight' | 'twilight' | 'midnight' | 'fracture'

type Palette = { wallTop: string; wallBot: string; glassA: string; glassB: string; glassC: string; glassD: string; stone: string; stoneDark: string; shaft: string; shaftOp: number; floor: string }

const palettes: Record<SceneTheme, Palette> = {
  daylight: { wallTop: '#5b4a6e', wallBot: '#2c2440', glassA: '#fde7ee', glassB: '#f3bed1', glassC: '#e9cd99', glassD: '#b9c4ec', stone: '#4a3d5c', stoneDark: '#1d1729', shaft: '#fff4dc', shaftOp: .32, floor: '#3a2f4b' },
  twilight: { wallTop: '#3a2e52', wallBot: '#1b1629', glassA: '#f8cfdc', glassB: '#c58fa8', glassC: '#e9cd99', glassD: '#9295bc', stone: '#3b3050', stoneDark: '#120f1c', shaft: '#f6d7c4', shaftOp: .22, floor: '#261f35' },
  midnight: { wallTop: '#1f2040', wallBot: '#0b0b1a', glassA: '#c8ccef', glassB: '#7f84b8', glassC: '#dcdff3', glassD: '#4b5290', stone: '#2a2a4a', stoneDark: '#08081a', shaft: '#cfd6ff', shaftOp: .16, floor: '#16162c' },
  fracture: { wallTop: '#2e2433', wallBot: '#120d14', glassA: '#d9b6bb', glassB: '#a34a5e', glassC: '#b99b72', glassD: '#5a4560', stone: '#2f2632', stoneDark: '#0c090d', shaft: '#e8b7a8', shaftOp: .18, floor: '#1d161f' },
}

const CX = 960
const CY = 330
const petals = Array.from({ length: 16 }, (_, i) => i * 22.5)
const spokes = Array.from({ length: 8 }, (_, i) => i * 45 + 11.25)
const lancets: readonly [number, number][] = [[330, 170], [560, 210], [1360, 210], [1590, 170]]
const rays = Array.from({ length: 25 }, (_, i) => i - 12)

function Lancet({ x, top, p }: { x: number; top: number; p: Palette }) {
  const w = 120
  const bot = top === 170 ? 760 : 740
  return (
    <g>
      <path d={`M${x - w / 2} ${bot} V${top + 80} Q${x - w / 2} ${top + 18} ${x} ${top} Q${x + w / 2} ${top + 18} ${x + w / 2} ${top + 80} V${bot} Z`}
        fill="url(#eh-lancet)" stroke={p.stone} strokeWidth="9" />
      <line x1={x} y1={top + 30} x2={x} y2={bot} stroke={p.stone} strokeWidth="5" />
      <circle cx={x} cy={top + 70} r="14" fill="url(#eh-jewel)" stroke={p.stone} strokeWidth="4" />
      {[.35, .55, .75].map((f) => (
        <line key={f} x1={x - w / 2} y1={top + (bot - top) * f} x2={x + w / 2} y2={top + (bot - top) * f} stroke={p.stone} strokeWidth="3" opacity=".7" />
      ))}
    </g>
  )
}

export const SceneBackdrop = memo(function SceneBackdrop({ theme = 'twilight' }: { theme?: SceneTheme }) {
  const p = palettes[theme]
  return (
    <div className={styles.backdrop} aria-hidden="true" data-scene={theme}>
      <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <linearGradient id="eh-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.wallTop} /><stop offset="1" stopColor={p.wallBot} /></linearGradient>
          <radialGradient id="eh-glass"><stop offset="0" stopColor={p.glassA} /><stop offset=".55" stopColor={p.glassB} /><stop offset="1" stopColor={p.glassD} /></radialGradient>
          <linearGradient id="eh-petal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.glassD} /><stop offset=".5" stopColor={p.glassB} /><stop offset="1" stopColor={p.glassA} /></linearGradient>
          <radialGradient id="eh-jewel"><stop offset="0" stopColor={p.glassA} /><stop offset="1" stopColor={p.glassC} /></radialGradient>
          <linearGradient id="eh-lancet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.glassA} /><stop offset=".4" stopColor={p.glassB} stopOpacity=".9" /><stop offset="1" stopColor={p.glassD} stopOpacity=".7" /></linearGradient>
          <linearGradient id="eh-shaft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.shaft} stopOpacity={p.shaftOp * 1.6} /><stop offset="1" stopColor={p.shaft} stopOpacity="0" /></linearGradient>
          <linearGradient id="eh-pillar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={p.stoneDark} /><stop offset=".45" stopColor={p.stone} /><stop offset="1" stopColor={p.stoneDark} /></linearGradient>
          <linearGradient id="eh-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.floor} /><stop offset="1" stopColor={p.stoneDark} /></linearGradient>
          <radialGradient id="eh-pool"><stop offset="0" stopColor={p.shaft} stopOpacity={p.shaftOp * 1.4} /><stop offset="1" stopColor={p.shaft} stopOpacity="0" /></radialGradient>
          <radialGradient id="eh-halo"><stop offset="0" stopColor={p.glassA} stopOpacity=".55" /><stop offset=".5" stopColor={p.glassB} stopOpacity=".18" /><stop offset="1" stopColor={p.glassB} stopOpacity="0" /></radialGradient>
          <radialGradient id="eh-candle"><stop offset="0" stopColor="#ffe2b0" stopOpacity=".9" /><stop offset=".2" stopColor="#f3bed1" stopOpacity=".35" /><stop offset="1" stopColor="#f3bed1" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="1920" height="1080" fill="url(#eh-wall)" />
        <circle cx={CX} cy={CY} r="420" fill="url(#eh-halo)" />
        {lancets.map(([x, top]) => <Lancet key={x} x={x} top={top} p={p} />)}
        <circle cx={CX} cy={CY} r="236" fill={p.stone} />
        <circle cx={CX} cy={CY} r="222" fill="url(#eh-glass)" />
        {spokes.map((a) => <line key={a} x1={CX} y1={CY} x2={CX} y2={CY - 190} transform={`rotate(${a} ${CX} ${CY})`} stroke={p.stone} strokeWidth="5" />)}
        {petals.map((a) => <ellipse key={a} cx={CX} cy={CY - 128} rx="30" ry="80" transform={`rotate(${a} ${CX} ${CY})`} fill="url(#eh-petal)" stroke={p.stone} strokeWidth="6" />)}
        {petals.map((a) => {
          const r = a * Math.PI / 180
          return <circle key={a} cx={CX + Math.sin(r) * 208} cy={CY - Math.cos(r) * 208} r="17" fill="url(#eh-jewel)" stroke={p.stone} strokeWidth="5" />
        })}
        <circle cx={CX} cy={CY} r="58" fill="url(#eh-jewel)" stroke={p.stone} strokeWidth="8" />
        <circle cx={CX} cy={CY} r="22" fill={p.glassA} stroke={p.stone} strokeWidth="4" />
        <circle cx={CX} cy={CY} r="236" fill="none" stroke={p.stoneDark} strokeWidth="10" opacity=".7" />
        {theme === 'fracture' && (
          <g stroke={p.glassB} strokeWidth="2" fill="none" opacity=".6">
            <path d="M960 120 L930 210 L975 260 L940 330 L990 420 L955 520" />
            <path d="M975 260 L1050 285 L1100 270" /><path d="M940 330 L870 360" />
          </g>
        )}
        <rect y="760" width="1920" height="320" fill="url(#eh-floor)" />
        {rays.map((i) => <line key={i} x1="960" y1="600" x2={960 + i * 170} y2="1080" stroke={p.glassD} strokeOpacity=".08" />)}
        {[820, 860, 915, 985, 1070].map((y) => <line key={y} x1="0" y1={y} x2="1920" y2={y} stroke={p.glassD} strokeOpacity=".07" />)}
        <ellipse cx="960" cy="960" rx="520" ry="110" fill="url(#eh-pool)" />
        <rect x="140" width="96" height="1080" fill="url(#eh-pillar)" />
        <rect x="1684" width="96" height="1080" fill="url(#eh-pillar)" />
        <rect x="770" y="740" width="380" height="26" fill={p.stone} opacity=".9" />
        <rect x="800" y="766" width="320" height="70" fill={p.stoneDark} opacity=".9" />
        {[[700, 700], [1220, 700], [640, 724], [1280, 724]].map(([x, y]) => (
          <g key={x} className={styles.candle}>
            <circle cx={x} cy={y} r="38" fill="url(#eh-candle)" />
            <rect x={x - 3} y={y} width="6" height="34" fill={p.glassA} opacity=".5" />
          </g>
        ))}
        <g className={styles.shafts}>
          <polygon points="880,430 1040,430 1360,1080 560,1080" fill="url(#eh-shaft)" />
          <polygon points="300,420 360,420 760,1080 560,1080" fill="url(#eh-shaft)" opacity=".7" />
          <polygon points="1560,420 1620,420 1360,1080 1160,1080" fill="url(#eh-shaft)" opacity=".7" />
        </g>
        <path d="M0 0 H1920 V1080 H1840 V430 Q1840 70 960 -60 Q80 70 80 430 V1080 H0 Z" fill={p.stoneDark} opacity=".93" />
        <path d="M80 1080 V430 Q80 70 960 -60 Q1840 70 1840 430 V1080" fill="none" stroke={p.stone} strokeWidth="3" opacity=".6" />
      </svg>
      <div className={styles.motes}>
        {motes.map((m, i) => <i key={i} style={m} />)}
      </div>
      <div className={styles.vignette} />
    </div>
  )
})

// Deterministic placement keeps renders stable and screenshots reproducible.
const motes = Array.from({ length: 22 }, (_, i) => ({
  left: `${16 + ((i * 37) % 68)}%`,
  top: `${30 + ((i * 53) % 60)}%`,
  animationDuration: `${9 + (i * 7) % 9}s`,
  animationDelay: `${-((i * 3.7) % 14)}s`,
}))
