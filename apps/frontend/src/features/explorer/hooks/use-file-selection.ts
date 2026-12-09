import { useState, type KeyboardEvent, type MouseEvent } from 'react'
import type { FileEntry } from '../utils/file-entry'

export function focusItem(event: MouseEvent<HTMLButtonElement>) {
  event.currentTarget.focus()
}

export function useFileSelection(files: FileEntry[]) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  return files.map((file) => ({
    file,
    selected: file.key === selectedKey,
    select: () => setSelectedKey(file.key),
    handleKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      // Space uses the button's native click. Enter opens the item instead.
      if (event.key !== 'Enter') return
      event.preventDefault()
      if (!event.repeat) file.open()
    },
  }))
}
