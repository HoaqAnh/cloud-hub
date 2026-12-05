import type { Translate } from '@cloudhub/i18n'
import type { BatchItem, BatchProgress } from '../hooks/use-file-batch'

export function BatchResults({items,rows,t}:{items:BatchItem[];rows:Record<string,BatchProgress>;t:Translate}) {
  return <ul aria-live="polite" className="max-h-64 overflow-y-auto divide-y">
    {items.map(item => {
      const row = rows[item.key]
      return <li key={item.key} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
        <span className="break-all">{item.name}</span>
        {row && <span className={row.error ? 'text-destructive' : 'text-muted-foreground'}>{row.error || t(row.status)} {row.progress != null && row.progress+'%'}</span>}
      </li>
    })}
  </ul>
}
