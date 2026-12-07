import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react'

export function usePreviewDisplay(onOpenChange: (open: boolean) => void) {
  const wasFullscreen = useRef(false)
  const returnToPreview = useRef(false)
  const dialog = useRef<HTMLDivElement>(null)
  function focusPreview(event: Event | ReactMouseEvent) {
    event.preventDefault()
    dialog.current?.focus({ preventScroll: true })
  }

  function onToolbarMouseDown(event: ReactMouseEvent<HTMLDivElement>) {
    if (event.button === 0 && event.target instanceof Element && event.target.closest('button')) {
      focusPreview(event)
    }
  }
  const previousBounds = useRef<DOMRect | null>(null)
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const [fullWindow, setFullWindow] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [displayError, setDisplayError] = useState(false)

  useEffect(() => {
    if (!host) return
    function syncFullscreen() {
      const active = !!host && document.fullscreenElement === host
      if (wasFullscreen.current && !active && !returnToPreview.current) onOpenChange(false)
      wasFullscreen.current = active
      returnToPreview.current = false
      setFullscreen(active)
    }
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [host, onOpenChange])

  useLayoutEffect(() => {
    const element = dialog.current
    const from = previousBounds.current
    previousBounds.current = null
    if (!from || !element?.animate) return
    const to = element.getBoundingClientRect()
    if (!to.width || !to.height) return
    const offset = `translate(${from.left - to.left}px, ${from.top - to.top}px)`
    const scale = `scale(${from.width / to.width}, ${from.height / to.height})`
    const animation = element.animate(
      [{ transform: `${offset} ${scale}` }, { transform: 'none' }],
      { duration: 220, easing: 'cubic-bezier(0.25, 0.8, 0.25, 1)' },
    )
    return () => animation.cancel()
  }, [fullWindow, fullscreen])

  function rememberBounds() {
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      previousBounds.current = dialog.current?.getBoundingClientRect() ?? null
    }
  }

  async function toggleFullscreen() {
    const element = host
    if (!element) return
    rememberBounds()
    setDisplayError(false)
    try {
      if (document.fullscreenElement === element) {
        returnToPreview.current = true
        await document.exitFullscreen()
      } else await element.requestFullscreen()
    } catch {
      returnToPreview.current = false
      previousBounds.current = null
      if (element.isConnected) setDisplayError(true)
    }
  }

  function toggleFullWindow() {
    rememberBounds()
    setFullWindow((current) => !current)
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (
      event.defaultPrevented ||
      event.repeat ||
      event.nativeEvent.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey
    )
      return
    const target = event.target
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.closest('input, textarea, select'))
    )
      return

    const key = event.key.toLowerCase()
    if (key === 'w' && !fullscreen) {
      event.preventDefault()
      toggleFullWindow()
    } else if (key === 'f' && document.fullscreenEnabled) {
      event.preventDefault()
      dialog.current?.focus({ preventScroll: true })
      void toggleFullscreen()
    }
  }

  return {
    dialog,
    focusPreview,
    onToolbarMouseDown,
    host,
    setHost,
    fullWindow,
    fullscreen,
    displayError,
    fullscreenAvailable: typeof document !== 'undefined' && !!document.fullscreenEnabled,
    toggleFullWindow,
    toggleFullscreen,
    onKeyDown,
  }
}
