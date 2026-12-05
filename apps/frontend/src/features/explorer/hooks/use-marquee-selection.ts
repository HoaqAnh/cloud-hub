import { useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent } from 'react'

type SelectionEvent = ReactPointerEvent<HTMLDivElement>
export function useMarqueeSelection(keys: string[], setKeys: (keys: string[]) => void) {
  const gesture = useRef<{
    id: number
    x: number
    y: number
    previous: string[]
    add: boolean
    active: boolean
  } | null>(null)
  const [box, setBox] = useState<{
    left: number
    top: number
    width: number
    height: number
  } | null>(null)
  function finish(cancel = false) {
    const current = gesture.current
    if (!current) return
    if (cancel) setKeys(current.previous)
    gesture.current = null
    setBox(null)
  }
  function move(event: SelectionEvent) {
    const current = gesture.current
    if (!current || current.id !== event.pointerId) return
    const surface = event.currentTarget
    const bounds = surface.getBoundingClientRect()
    const x = event.clientX - bounds.left,
      y = event.clientY - bounds.top
    if (!current.active && Math.hypot(x - current.x, y - current.y) < 4) return
    current.active = true
    const left = Math.min(current.x, x),
      top = Math.min(current.y, y)
    const right = Math.max(current.x, x),
      bottom = Math.max(current.y, y)
    setBox({ left, top, width: right - left, height: bottom - top })
    const hits = new Set(current.add ? current.previous : [])
    for (const el of surface.querySelectorAll<HTMLElement>('[data-selectable-file]')) {
      const rect = el.getBoundingClientRect()
      if (
        rect.left < bounds.left + right &&
        rect.right > bounds.left + left &&
        rect.top < bounds.top + bottom &&
        rect.bottom > bounds.top + top
      )
        hits.add(el.dataset.selectableFile!)
    }
    setKeys([...hits])
  }
  return {
    box,
    handlers: {
      onPointerDown(event: SelectionEvent) {
        if (
          event.button !== 0 ||
          event.pointerType === 'touch' ||
          gesture.current ||
          (event.target as Element).closest('button,input,[data-file-drop]')
        )
          return
        const bounds = event.currentTarget.getBoundingClientRect()
        const add = event.ctrlKey || event.metaKey
        gesture.current = {
          id: event.pointerId,
          x: event.clientX - bounds.left,
          y: event.clientY - bounds.top,
          previous: keys,
          add,
          active: false,
        }
        event.currentTarget.focus({ preventScroll: true })
        event.currentTarget.setPointerCapture(event.pointerId)
        if (!add) setKeys([])
      },
      onPointerMove: move,
      onPointerUp(event: SelectionEvent) {
        if (gesture.current?.id === event.pointerId) {
          move(event)
          finish()
        }
      },
      onPointerCancel: () => finish(true),
      onLostPointerCapture: () => finish(true),
      onKeyDown(event: KeyboardEvent) {
        if (event.key === 'Escape' && gesture.current) {
          event.preventDefault()
          finish(true)
        }
      },
    },
  }
}
