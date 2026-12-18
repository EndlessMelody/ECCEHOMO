import type { MouseEvent } from 'react'

export type ChoiceGesture = { time: number; x: number; y: number }

export function isAdvanceKey(key: string) {
  return key === 'Enter' || key === ' '
}

export function ignoresShortcut(e: KeyboardEvent) {
  return e.defaultPrevented || e.repeat || e.isComposing || e.keyCode === 229 ||
    e.altKey || e.ctrlKey || e.metaKey || e.shiftKey
}

export function isEditable(target: EventTarget | null) {
  return target instanceof Element && !!target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])')
}

export function choiceGesture(e: MouseEvent): ChoiceGesture | null {
  return e.detail > 0 ? { time: e.timeStamp, x: e.clientX, y: e.clientY } : null
}

/** A rapid second click can hit a new control after the choice is removed. */
export function followsChoice(e: MouseEvent, choice: ChoiceGesture | null) {
  if (!choice || e.detail === 0) return false
  const elapsed = e.timeStamp - choice.time
  return elapsed >= 0 && elapsed <= 400 &&
    Math.hypot(e.clientX - choice.x, e.clientY - choice.y) <= 8
}

export function readingShortcut(key: string, dialogue: boolean, hidden: boolean) {
  switch (key.toLowerCase()) {
    case 'a': return dialogue ? 'auto' : null
    case 'h': return dialogue ? 'hud' : null
    case 'l': return hidden ? null : 'backlog'
    case 'escape': return hidden ? 'hud' : 'menu'
    default: return null
  }
}
