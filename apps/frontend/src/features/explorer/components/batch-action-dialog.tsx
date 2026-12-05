import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@cloudhub/ui'
import type { Translate } from '@cloudhub/i18n'
import { FolderPicker } from './folder-picker'
import { useDestinationFolders } from '../hooks/use-destination-folders'
import { useBatchAction, type BatchActionProps } from '../hooks/use-batch-action'
import { BatchResults } from './batch-results'
export function BatchActionDialog(props: BatchActionProps) {
  const { close, t } = props
  const {
    batch,
    files,
    action,
    started,
    finished,
    destinations,
    destination,
    run,
    changeDestination,
    setFolderId,
    changeOpen,
  } = useBatchAction(props)
  return (
    <Dialog open onOpenChange={changeOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t(action)} · {files.length}
          </DialogTitle>
        </DialogHeader>
        {action !== 'trash' && (
          <>
            <Select value={destination} disabled={started} onValueChange={changeDestination}>
              <SelectTrigger aria-label={t('destinationAccount')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {destinations.map((account) => (
                  <SelectItem key={account.id} value={account.id}>
                    {account.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <BatchFolderPicker
              key={destination}
              accountId={destination}
              locked={started}
              onFolder={setFolderId}
              t={t}
            />
          </>
        )}
        <BatchResults items={files} rows={batch.rows} t={t} />
        <DialogFooter>
          <Button variant="outline" disabled={batch.running} onClick={close}>
            {t(started ? 'close' : 'cancel')}
          </Button>
          {!finished && (
            <Button disabled={batch.running || (action !== 'trash' && !destination)} onClick={run}>
              {t(started ? 'tryAgain' : action)}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function BatchFolderPicker({
  accountId,
  locked,
  onFolder,
  t,
}: {
  accountId: string
  locked: boolean
  onFolder: (id?: string) => void
  t: Translate
}) {
  const browser = useDestinationFolders(accountId, true, t, onFolder)
  return <FolderPicker browser={browser} pending={locked} t={t} />
}
