import { useRef, useState, type DragEvent } from 'react'

export function useUploadDrop(reason: string, upload: (files: File[]) => void) {
  const depth = useRef(0)
  const [over, setOver] = useState(false)
  const [error, setError] = useState('')
  const external = (event: DragEvent) => event.dataTransfer.types.includes('Files')
  return {
    over,
    error,
    handlers: {
      onDragEnter(event: DragEvent) {
        if (!external(event)) return
        event.preventDefault()
        depth.current++
        setOver(true)
        setError('')
      },
      onDragLeave(event: DragEvent) {
        if (!external(event)) return
        if (--depth.current <= 0) setOver(false)
      },
      onDragOver(event: DragEvent) {
        if (!external(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = reason ? 'none' : 'copy'
      },
      onDrop(event: DragEvent) {
        if (!external(event)) return
        event.preventDefault()
        depth.current = 0
        setOver(false)
        setError(reason)
        if (!reason) upload(Array.from(event.dataTransfer.files))
      },
    },
  }
}
