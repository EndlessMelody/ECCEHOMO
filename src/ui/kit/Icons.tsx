// Original line icons for ECCEHOMO (Glass UI). 24-unit grid, 1.5 stroke, round joins, drawn for this
// project only. Decorative: the button around an icon always carries the Vietnamese name.
import type { ReactNode } from 'react'

export type IconName =
  | 'backlog' | 'auto' | 'skip' | 'quickSave' | 'quickLoad' | 'hide' | 'show' | 'settings' | 'menu'
  | 'library' | 'info' | 'exit' | 'profile' | 'bag' | 'key' | 'memory' | 'more'

const paths: Record<IconName, ReactNode> = {
  // An open psalter with two ruled lines.
  backlog: <>
    <path d="M12 6.5c-2.2-1.4-5-1.9-8-1.5v13c3-.4 5.8.1 8 1.5 2.2-1.4 5-1.9 8-1.5V5c-3-.4-5.8.1-8 1.5Z" />
    <path d="M12 6.5v13M6.5 9.5c1.3-.1 2.5.1 3.5.6M6.5 13c1.3-.1 2.5.1 3.5.6M14 10.1c1-.5 2.2-.7 3.5-.6" />
  </>,
  // A play wedge inside a turning arc.
  auto: <>
    <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
    <path d="M17.6 3.6v3.3h-3.3" />
    <path d="M10 9v6l5-3-5-3Z" fill="currentColor" stroke="none" />
  </>,
  // Two pointed arches leaning forward.
  skip: <>
    <path d="m5 6 6 6-6 6" />
    <path d="m12 6 6 6-6 6" />
    <path d="M20.5 6v12" />
  </>,
  // A bookmark ribbon with a falling stroke: keep this place.
  quickSave: <>
    <path d="M7 3.5h10v17l-5-3.6-5 3.6Z" />
    <path d="M12 7.5v5.5M9.6 10.8 12 13.2l2.4-2.4" />
  </>,
  // The same ribbon with a rising stroke: return to it.
  quickLoad: <>
    <path d="M7 3.5h10v17l-5-3.6-5 3.6Z" />
    <path d="M12 13.5V8M9.6 10.2 12 7.8l2.4 2.4" />
  </>,
  // An almond eye, its pupil a diamond, crossed out.
  hide: <>
    <path d="M2.8 12c2.5-3.5 5.6-5.3 9.2-5.3s6.7 1.8 9.2 5.3c-2.5 3.5-5.6 5.3-9.2 5.3S5.3 15.5 2.8 12Z" />
    <path d="m12 9.6 2.4 2.4-2.4 2.4-2.4-2.4Z" />
    <path d="M4.5 19.5 19.5 4.5" />
  </>,
  show: <>
    <path d="M2.8 12c2.5-3.5 5.6-5.3 9.2-5.3s6.7 1.8 9.2 5.3c-2.5 3.5-5.6 5.3-9.2 5.3S5.3 15.5 2.8 12Z" />
    <path d="m12 9.6 2.4 2.4-2.4 2.4-2.4-2.4Z" fill="currentColor" />
  </>,
  // A six-lobed rosette around a hub: the cathedral's own gear.
  settings: <>
    <circle cx="12" cy="12" r="2.6" />
    <path d="M12 3.2c1.2 1.4 1.2 3.4 0 4.6-1.2-1.2-1.2-3.2 0-4.6ZM12 16.2c1.2 1.2 1.2 3.2 0 4.6-1.2-1.4-1.2-3.4 0-4.6ZM4.4 7.6c1.8-.4 3.6.6 4 2.3-1.7.4-3.4-.5-4-2.3ZM15.6 14.1c1.7-.4 3.4.5 4 2.3-1.8.4-3.6-.6-4-2.3ZM4.4 16.4c.6-1.8 2.3-2.7 4-2.3-.4 1.7-2.2 2.7-4 2.3ZM15.6 9.9c.4-1.7 2.2-2.7 4-2.3-.6 1.8-2.3 2.7-4 2.3Z" />
  </>,
  // Three rules with a diamond key: the system menu.
  menu: <>
    <path d="M8 7h12M4 12h16M8 17h12" />
    <path d="m4.5 5.6 1.4 1.4-1.4 1.4L3.1 7Z" fill="currentColor" stroke="none" />
    <path d="m4.5 15.6 1.4 1.4-1.4 1.4L3.1 17Z" fill="currentColor" stroke="none" />
  </>,
  // A lancet arch over three bound spines.
  library: <>
    <path d="M4 20.5V10a8 8 0 0 1 16 0v10.5Z" />
    <path d="M8.5 20.5v-7M12 20.5v-9M15.5 20.5v-7" />
  </>,
  // A small "i" standing in a pointed niche.
  info: <>
    <path d="M5 20.5V11a7 7 0 0 1 14 0v9.5Z" />
    <path d="M12 11v6" />
    <circle cx="12" cy="8" r=".9" fill="currentColor" stroke="none" />
  </>,
  // A church door, half open, and the way out.
  exit: <>
    <path d="M13 20.5H5V9a4 4 0 0 1 8 0" />
    <path d="M13 9v11.5" />
    <path d="M15 12.5h6M18.5 10l2.5 2.5-2.5 2.5" />
  </>,
  // A bust inside a roundel, like a reliquary portrait.
  profile: <>
    <circle cx="12" cy="12" r="8.75" />
    <circle cx="12" cy="10" r="2.9" />
    <path d="M6.6 18.6c1.2-2.4 3.1-3.6 5.4-3.6s4.2 1.2 5.4 3.6" />
  </>,
  // A pilgrim's satchel with a clasp.
  bag: <>
    <path d="M5 9h14l-1.2 10.5H6.2Z" />
    <path d="M8.5 9V7.5a3.5 3.5 0 0 1 7 0V9" />
    <path d="M5 9c2 2.4 4.4 3.4 7 3.4S17 11.4 19 9" />
    <path d="m12 12.4 1.1 1.1-1.1 1.1-1.1-1.1Z" fill="currentColor" />
  </>,
  // A brass key with a quatrefoil bow.
  key: <>
    <path d="M7.5 4.5a2.3 2.3 0 0 1 0 4.6 2.3 2.3 0 0 1 0-4.6ZM5.2 6.8a2.3 2.3 0 0 1 4.6 0" />
    <circle cx="7.5" cy="7.5" r="3.6" />
    <path d="m10.1 10.1 9.4 9.4M15.2 15.2l1.8-1.8M17.6 17.6l1.8-1.8" />
  </>,
  // A candle flame inside a frame: a remembered moment.
  memory: <>
    <rect x="4.5" y="3.5" width="15" height="17" rx="7.5" />
    <path d="M12 7.5c1.6 1.8 2.2 3.1 2.2 4.2a2.2 2.2 0 0 1-4.4 0c0-1.1.6-2.4 2.2-4.2Z" />
    <path d="M12 14v3.5" />
  </>,
  more: <>
    <circle cx="6" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="18" cy="12" r="1.2" fill="currentColor" stroke="none" />
  </>,
}

export function Icon({ name, size = 24, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={className} aria-hidden="true" focusable="false" viewBox="0 0 24 24" width={size} height={size}
      fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" data-icon={name}>
      {paths[name]}
    </svg>
  )
}
