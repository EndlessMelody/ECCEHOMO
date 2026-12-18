// Settings → CSS custom properties and data attributes (Phase III). The stylesheet reads these;
// components never hard-code a player's choice.
import type { CSSProperties } from 'react'
import type { Settings } from '../contracts/settings'

const nameColors: Record<Settings['text']['nameColor'], string> = {
  rose: 'var(--dusty-rose)', gold: 'var(--antique-gold)', ivory: 'var(--sacred-ivory)', lavender: 'var(--lavender-mist)',
}
const measures: Record<Settings['text']['width'], string> = { narrow: '56rem', standard: '76rem', wide: '96rem' }

const previewMeasures: Record<Settings['text']['width'], string> = { narrow: '72%', standard: '86%', wide: '100%' }

export function textStyle(text: Settings['text']): CSSProperties {
  return {
    '--dlg-scale': String(text.fontScale / 100),
    '--dlg-family': text.family === 'sans' ? 'var(--font-ui)' : 'var(--font-read)',
    '--dlg-weight': text.weight === 'bold' ? '600' : '400',
    '--dlg-leading': String(text.lineHeight),
    '--dlg-veil': String(Math.min(1, text.boxOpacity / 60)),
    '--dlg-solid': String(Math.max(0, (text.boxOpacity - 60) / 40) * 0.9),
    '--dlg-shadow': text.shadow ? '0 1px 2px rgb(var(--deep-rgb) / 70%)' : 'none',
    '--dlg-name': nameColors[text.nameColor],
    '--dlg-measure': measures[text.width],
    '--dlg-preview-measure': previewMeasures[text.width],
  } as CSSProperties
}

export function stageStyle(settings: Settings): CSSProperties {
  return { ...textStyle(settings.text), '--ui-scale': String(settings.accessibility.uiScale / 100), fontSize: settings.accessibility.uiScale + '%' } as CSSProperties
}
