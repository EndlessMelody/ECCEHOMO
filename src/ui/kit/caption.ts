// One click caption per cluster (Glass UI §3): a new caption replaces the old; each lasts CAPTION_MS.
import { useCallback, useEffect, useRef, useState } from 'react'

export const CAPTION_MS = 1500

export type CaptionState = { id: number; text: string } | null

export function useCaption() {
  const [caption, setCaption] = useState<CaptionState>(null)
  const counter = useRef(0)
  useEffect(() => {
    if (!caption) return
    const timer = window.setTimeout(() => setCaption((now) => (now?.id === caption.id ? null : now)), CAPTION_MS)
    return () => window.clearTimeout(timer)
  }, [caption])
  const show = useCallback((text: string) => setCaption({ id: ++counter.current, text }), [])
  const clear = useCallback(() => setCaption(null), [])
  return { caption, show, clear }
}

