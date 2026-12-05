import { useRef, useState } from 'react'

export interface BatchItem {
  key: string
  name: string
}
export interface BatchProgress {
  status: 'waiting' | 'running' | 'done' | 'failed'
  progress?: number
  error?: string
}

// Keep the completed rows when retrying a partially successful batch.
export function useFileBatch<T extends BatchItem>() {
  const [rows, setRows] = useState<Record<string, BatchProgress>>({})
  const [running, setRunning] = useState(false)
  const locked = useRef(false)
  async function run(
    items: T[],
    execute: (item: T, progress: (percent: number) => void) => Promise<void>,
    after: () => Promise<void>,
    retry = true,
  ) {
    if (locked.current) return
    locked.current = true
    setRunning(true)
    setRows(
      Object.fromEntries(
        items.map((item) => [item.key, (retry && rows[item.key]) || { status: 'waiting' }]),
      ),
    )
    function update(key: string, value: BatchProgress) {
      setRows((previous) => ({ ...previous, [key]: value }))
    }
    try {
      for (const item of items) {
        if (retry && rows[item.key]?.status === 'done') continue
        const progress = (percent?: number) =>
          update(item.key, { status: 'running', progress: percent })
        progress()
        try {
          await execute(item, progress)
          update(item.key, { status: 'done' })
        } catch (error) {
          update(item.key, {
            status: 'failed',
            error: error instanceof Error ? error.message : String(error),
          })
        }
      }
      await after()
    } finally {
      locked.current = false
      setRunning(false)
    }
  }
  return { rows, running, run }
}
