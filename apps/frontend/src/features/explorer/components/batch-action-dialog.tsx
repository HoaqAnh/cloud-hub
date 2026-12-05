import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@cloudhub/ui'
import { FolderPicker } from './folder-picker'
import { useDestinationFolders } from '../hooks/use-destination-folders'
import { transferDestinations } from '../utils/batch-destinations'
import type { Account } from '@cloudhub/contracts'
import type { Translate } from '@cloudhub/i18n'
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@cloudhub/ui'
import { explorerApi } from '../api/explorer-api'
import { useFileBatch } from '../hooks/use-file-batch'
import type { FileEntry } from '../utils/file-entry'
import { BatchResults } from './batch-results'

export interface BatchRequest {
  action: 'trash' | 'move' | 'copy'
  files: FileEntry[]
}

export function BatchActionDialog({request,accounts,close,refresh,t}:{
  request: BatchRequest; accounts: Account[]; close:()=>void; refresh:()=>Promise<void>; t:Translate
}) {
  const batch = useFileBatch<FileEntry>()
  const {files,action} = request
  const destinations = action === 'trash' ? [] : transferDestinations(files,accounts,action)
  const [destination,setDestination] = useState(destinations[0]?.id ?? '')
  const [folderId,setFolderId] = useState<string>()
  const pendingMoves = useRef(new Map<string,string>())
  const queryClient = useQueryClient()
  const started = Object.keys(batch.rows).length > 0
  const finished = started && files.every(file => batch.rows[file.key]?.status === 'done')
  async function execute(file:FileEntry) {
    if (action === 'trash') {
      await explorerApi.trash(file.accountId!, file.id)
      return
    }
    const retryId = pendingMoves.current.get(file.key)
    if (retryId) {
      await explorerApi.retryMove(retryId)
      pendingMoves.current.delete(file.key)
      return
    }
    const result = await explorerApi.transfer({sourceAccountId:file.accountId!, sourceFileId:file.id, destinationAccountId:destination,destinationFolderId:folderId ?? null,mode:action === 'copy' ? 'COPY' : 'MOVE'})
    if (result.retryId) {
      pendingMoves.current.set(file.key,result.retryId)
      throw new Error(t('partialMove'))
    }
  }
  return <Dialog open onOpenChange={open => {if (!open && !batch.running) close()}}>
    <DialogContent><DialogHeader><DialogTitle>{t(action)} · {files.length}</DialogTitle></DialogHeader>
      {action !== 'trash' && <>
        <Select value={destination} disabled={started} onValueChange={id => {setDestination(id);setFolderId(undefined)}}>
          <SelectTrigger aria-label={t('destinationAccount')}><SelectValue /></SelectTrigger>
          <SelectContent>{destinations.map(account => <SelectItem key={account.id} value={account.id}>{account.displayName}</SelectItem>)}</SelectContent>
        </Select>
        <BatchFolderPicker key={destination} accountId={destination} locked={started} onFolder={setFolderId} t={t} />
      </>}
      <BatchResults items={files} rows={batch.rows} t={t}/>
      <DialogFooter><Button variant="outline" disabled={batch.running} onClick={close}>{t(started ? 'close' : 'cancel')}</Button>
        {!finished && <Button disabled={batch.running || (action !== 'trash' && !destination)} onClick={() => void batch.run(files,execute,async () => {await Promise.all([refresh(),queryClient.invalidateQueries({queryKey:['pending-moves']})])})}>{t(started ? 'tryAgain' : action)}</Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>
}

function BatchFolderPicker({accountId,locked,onFolder,t}:{accountId:string;locked:boolean;onFolder:(id?:string)=>void;t:Translate}) {
  const browser = useDestinationFolders(accountId,true,t)
  return <FolderPicker browser={{...browser,up:()=>{browser.up();onFolder(browser.parentId)},items:browser.items.map(item=>({...item,open:()=>{item.open();onFolder(item.id)}}))}} pending={locked} t={t}/>
}
