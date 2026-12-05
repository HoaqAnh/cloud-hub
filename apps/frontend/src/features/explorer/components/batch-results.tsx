import type { Translate } from '@cloudhub/i18n'
import type { BatchItem, BatchProgress } from '../hooks/use-file-batch'

export function BatchResults({
  items,
  rows,
  t,
}: {
  items: BatchItem[]
  rows: Record<string, BatchProgress>
  t: Translate
}) {
  return (
    <ul aria-live="polite" className="max-h-64 overflow-y-auto divide-y">
      {items.map((item) => (
        <li key={item.key} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
          <span className="break-all">{item.name}</span>
          {rows[item.key] && (
            <span className={rows[item.key].error ? 'text-destructive' : 'text-muted-foreground'}>
              {rows[item.key].error || t(rows[item.key].status)}{' '}
              {rows[item.key].progress !== undefined && <>{rows[item.key].progress}%</>}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}
