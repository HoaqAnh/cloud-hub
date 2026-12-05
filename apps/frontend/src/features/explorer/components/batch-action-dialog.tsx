import type { Account } from '@cloudhub/contracts'
import type { Translate } from '@cloudhub/i18n'
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@cloudhub/ui'
import { explorerApi } from '../api/explorer-api'
import { useFileBatch } from '../hooks/use-file-batch'
import type { FileEntry } from '../utils/file-entry'
import { BatchResults } from './batch-results'

export interface BatchRequest {
  action: 'trash'
  files: FileEntry[]
}

export function BatchActionDialog({request,close,refresh,t}:{
  request: BatchRequest; accounts: Account[]; close:()=>void; refresh:()=>Promise<void>; t:Translate
}) {
  const batch = useFileBatch<FileEntry>()
  const {files,action} = request
  const started = Object.keys(batch.rows).length > 0
  const finished = started && files.every(file => batch.rows[file.key]?.status === 'done')
  async function execute(file:FileEntry) {
    await explorerApi.trash(file.accountId!, file.id)
  }
  return <Dialog open onOpenChange={open => {if (!open && !batch.running) close()}}>
    <DialogContent><DialogHeader><DialogTitle>{t(action)} · {files.length}</DialogTitle></DialogHeader>
      <BatchResults items={files} rows={batch.rows} t={t}/>
      <DialogFooter><Button variant="outline" disabled={batch.running} onClick={close}>{t(started ? 'close' : 'cancel')}</Button>
        {!finished && <Button disabled={batch.running} onClick={() => void batch.run(files,execute,refresh)}>{t(started ? 'tryAgain' : action)}</Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
