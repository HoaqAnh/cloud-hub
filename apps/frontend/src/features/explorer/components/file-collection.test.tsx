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
    const dataTransfer = {
      types: ['application/x-cloudhub-files'],
      setData: vi.fn(),
      setDragImage: vi.fn(),
    }
    for (const [index, expected] of [
      [0, files.slice(0, 2)],
      [2, files.slice(2)],
    ] as const) {
      fireEvent.dragStart(boxes[index].closest('[draggable]')!, { dataTransfer })
      const target = screen.getByRole('button', { name: 'trash' })
      expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'fileInfo' }))
      expect(fireEvent.dragOver(target, { dataTransfer })).toBe(false)
      expect(dataTransfer).toHaveProperty('dropEffect', 'move')
      fireEvent.drop(target, { dataTransfer })
      expect(action).toHaveBeenLastCalledWith({ action: 'trash', files: expected })
    }
  },
)
