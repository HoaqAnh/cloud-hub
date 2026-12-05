import { ArrowRightLeft, Copy } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@cloudhub/ui'
import type { TransferDialogProps, DestinationFolderProps } from '../types'
import { useTransferDialog } from '../hooks/use-transfer-dialog'
import { useDestinationFolders } from '../hooks/use-destination-folders'

import { FolderPicker } from './folder-picker'

export function TransferDialog(props: TransferDialogProps) {
  const {
    target,
    destinationAccount,
    transferring,
    partialMove,
    error,
    t,
    onOpenChange,
    onDestinationAccountChange,
    onTransfer,
  } = props
  const { destinations, cancel, filesLabel } = useTransferDialog(props)
  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 grid size-11 place-items-center rounded-2xl bg-accent text-accent-foreground">
            {target?.mode === 'COPY' ? (
              <Copy className="size-5" />
            ) : (
              <ArrowRightLeft className="size-5" />
            )}
          </div>
          <DialogTitle>
            {target?.mode === 'COPY' ? t('copy') : t('move')} {filesLabel}
          </DialogTitle>
          <DialogDescription className="truncate text-muted-foreground">
            {target?.file.name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <label className="block space-y-2 text-sm font-medium">
            {t('destinationAccount')}
            <Select
              disabled={transferring || !!partialMove}
              value={destinationAccount}
              onValueChange={onDestinationAccountChange}
            >
              <SelectTrigger className="h-10 w-full border-border bg-card text-foreground focus-visible:border-ring focus-visible:ring-ring">
                <SelectValue placeholder={t('destinationAccount')} />
              </SelectTrigger>
              <SelectContent>
                {destinations.map((account) => (
                  <SelectItem
                    key={account.id}
                    value={account.id}
                    className="focus:bg-accent focus:text-accent-foreground"
                  >
                    {account.displayName} · {account.providerLabel}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        </div>

        {target && (
          <DestinationFolders
            key={destinationAccount}
            accountId={destinationAccount}
            mode={target.mode}
            pending={transferring}
            partialMove={partialMove}
            error={error}
            onCancel={cancel}
            onTransfer={onTransfer}
            t={t}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function DestinationFolders(props: DestinationFolderProps) {
  const { accountId, mode, pending, partialMove, error, onCancel, t } = props
  const browser = useDestinationFolders(accountId, !partialMove, t)
  const { folderPath } = browser
  return (
    <>
      {accountId && !partialMove && (
        <FolderPicker browser={browser} pending={pending} t={t} />
      )}
      {partialMove && (
        <div role="status" className="break-words text-sm">
          <p>{t('partialMove')}</p>
          <p>
            {folderPath} / {partialMove.fileName}
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
          {partialMove ? t('close') : t('cancel')}
        </Button>
        <Button type="button" disabled={pending || !accountId} onClick={() => props.onTransfer(browser.folder?.id)}>
          {pending
            ? t('loading')
            : partialMove
              ? t('retrySourceTrash')
              : mode === 'COPY'
                ? t('copy')
                : t('move')}
        </Button>
      </DialogFooter>
    </>
  )
}
