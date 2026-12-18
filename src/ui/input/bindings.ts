// Keyboard chords and rebindable actions (Phase III). Pure functions: no DOM state is kept here.
import { BINDABLE_ACTIONS, type BindableAction, type KeyChord, type Settings } from '../../contracts/settings'

type KeyLike = Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>

const named: Record<string, string> = {
  ' ': 'Space', Enter: 'Enter', Backspace: 'Backspace', Control: 'Control',
  ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight',
  PageUp: 'PageUp', PageDown: 'PageDown', Home: 'Home', End: 'End',
}

/** The key part of a chord. Letters come from `code` so Shift or a keyboard layout never changes them. */
function keyName(e: KeyLike): string | null {
  if (named[e.key]) return named[e.key]
  if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3)
  if (/^Digit[0-9]$/.test(e.code)) return e.code.slice(5)
  if (/^F([1-9]|1[0-2])$/.test(e.key)) return e.key
  return null
}

/** Normalises a key event into a chord, or null for keys that cannot be bound (Esc, Meta, Ctrl+letter…). */
export function chordOf(e: KeyLike): KeyChord | null {
  const key = keyName(e)
  if (!key || e.metaKey) return null
  if (key === 'Control') return 'Control'
  if (e.ctrlKey) return null
  return `${e.shiftKey ? 'Shift+' : ''}${e.altKey ? 'Alt+' : ''}${key}`
}

export function actionFor(bindings: Settings['controls']['bindings'], chord: KeyChord | null): BindableAction | null {
  if (!chord) return null
  return BINDABLE_ACTIONS.find((action) => bindings[action].includes(chord)) ?? null
}

/** The action already using a chord, other than `except`. */
export function conflictFor(bindings: Settings['controls']['bindings'], chord: KeyChord, except: BindableAction) {
  return BINDABLE_ACTIONS.find((action) => action !== except && bindings[action].includes(chord)) ?? null
}

/** Places that own their keys: text entry, sliders, radio groups, open menus and modal dialogs. */
export function ownsKeys(target: EventTarget | null) {
  return target instanceof Element && !!target.closest(
    'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="slider"],[role="radiogroup"],[role="radio"],[role="menu"],[data-rebinding],dialog[open]',
  )
}

export const actionLabels: Record<BindableAction, string> = {
  advance: 'Đọc tiếp',
  backlog: 'Nhật ký',
  hideUi: 'Ẩn giao diện',
  auto: 'Tự động',
  skipHold: 'Bỏ qua (giữ phím)',
  quickSave: 'Lưu nhanh',
  quickLoad: 'Tải nhanh',
  settings: 'Cài đặt',
}

const keyLabels: Record<string, string> = {
  Space: 'Dấu cách', Control: 'Ctrl', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: '⌫',
}

export function chordLabel(chord: KeyChord) {
  return chord.split('+').map((part) => keyLabels[part] ?? part).join(' + ')
}
