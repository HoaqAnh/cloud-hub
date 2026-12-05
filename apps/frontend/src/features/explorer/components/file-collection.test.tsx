// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { File } from 'lucide-react'
import type { FileEntry } from '../utils/file-entry'
import { FileCollection } from './file-collection'

afterEach(cleanup)

function entry(id: string): FileEntry {
  return {
    key: id,
    id,
    name: id,
    accountId: 'one',
    provider: 'GOOGLE',
    item: { id, name: id, type: 'FILE', size: 10 },
    isFolder: false,
    isFile: true,
    displayName: id,
    detail: '10 B',
    size: '10 B',
    updated: '—',
    Icon: File,
    hasThumbnail: false,
    capabilities: undefined,
    open: vi.fn(),
    download: vi.fn(),
    rename: vi.fn(),
    trash: vi.fn(),
    move: vi.fn(),
    copy: vi.fn(),
  }
}

it.each(['grid', 'list'] as const)(
  'shares checked files across keyboard and drag actions in %s view',
  (view) => {
    const files = ['first', 'second', 'third'].map(entry)
    const action = vi.fn()
    render(
      <FileCollection
        view={view}
        files={files}
        accounts={[]}
        onFolderMove={vi.fn()}
        onAction={action}
        t={(key) => key}
      />,
    )
    const boxes = screen.getAllByRole('checkbox')
    fireEvent.click(boxes[0])
    fireEvent.click(boxes[1])
    fireEvent.click(screen.getByRole('button', { name: /fileActions/ }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'fileInfo' }))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('group')).toBeNull()
    const hitTest = vi.fn()
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hitTest })
    for (const [index, expected] of [
      [0, files.slice(0, 2)],
      [2, files.slice(2)],
    ] as const) {
      const handle = screen.getByRole('button', { name: new RegExp('^' + files[index].name) })
      Object.defineProperty(handle, 'setPointerCapture', { configurable: true, value: vi.fn() })
      const pointer = { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1 }
      fireEvent.pointerDown(handle, { ...pointer, clientX: 10, clientY: 10 })
      fireEvent.pointerMove(handle, { ...pointer, clientX: 30, clientY: 20 })
      const target = screen.getByRole('button', { name: 'trash' })
      expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'fileInfo' }))
      hitTest.mockReturnValue(target)
      fireEvent.pointerMove(handle, { ...pointer, clientX: 100, clientY: 200 })
      expect(target.dataset.variant).toBe('default')
      fireEvent.pointerUp(handle, { ...pointer, buttons: 0, clientX: 100, clientY: 200 })
      fireEvent.click(handle, { detail: 1 })
      expect(files[index].open).not.toHaveBeenCalled()
      expect(action).toHaveBeenLastCalledWith({ action: 'trash', files: expected })
    }
  },
)
