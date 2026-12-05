import { useRef, type PointerEvent as ReactPointerEvent, type MouseEvent } from 'react'

const dropTargetAt = (event: ReactPointerEvent) =>
  event.currentTarget.ownerDocument
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest<HTMLElement>('[data-file-drop]')?.dataset.fileDrop ?? ''

export function useFilePointerDrag(
  onHover: (target: string) => void,
  onDrop: (target: string) => void,
  onCancel: () => void,
) {
  const pointer = useRef<{
    id: number
    x: number
    y: number
    dragging: boolean
    start: () => void
  } | null>(null)
  const preview = useRef<HTMLSpanElement>(null)
  const suppressClick = useRef(false)
  function begin(event: ReactPointerEvent, start: () => void) {
    if (event.button !== 0 || event.pointerType === 'touch' || pointer.current) return
    suppressClick.current = false
    const control = (event.target as Element).closest('input,button')
    if (control && !control.hasAttribute('data-file-handle')) return
    pointer.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dragging: false,
      start,
    }
    // Capture on the original control so a normal click still opens the file.
    ;(event.target as Element).setPointerCapture(event.pointerId)
  }
  function cancel() {
    if (pointer.current?.dragging) onCancel()
    pointer.current = null
    if (preview.current) preview.current.hidden = true
  }
  return {
    preview,
    begin,
    cancel,
    handlers: {
      onPointerMove(event: ReactPointerEvent) {
        const gesture = pointer.current
        if (!gesture || gesture.id !== event.pointerId) return
        if (!gesture.dragging) {
          if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 5) return
          gesture.dragging = true
          suppressClick.current = true
          gesture.start()
        }
        if (preview.current) {
          preview.current.hidden = false
          preview.current.style.transform = `translate(${event.clientX + 12}px,${event.clientY + 12}px)`
        }
        onHover(dropTargetAt(event))
      },
      onPointerUp(event: ReactPointerEvent) {
        const gesture = pointer.current
        if (!gesture || gesture.id !== event.pointerId) return
        if (gesture.dragging) onDrop(dropTargetAt(event))
        cancel()
      },
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onClickCapture(event: MouseEvent) {
        if (suppressClick.current && event.detail > 0) {
          event.preventDefault()
          event.stopPropagation()
          suppressClick.current = false
        }
      },
    },
  }
}
