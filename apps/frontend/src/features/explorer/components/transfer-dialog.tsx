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
  const { folder, folderPath, folders, items, up, more, retry, transfer } =
    useDestinationFolders(props)
  return (
    <>
      {accountId && !partialMove && (
        <div className="space-y-2 text-sm" aria-busy={folders.isFetching}>
          <p className="break-all">
            {t('destinationFolder')}: {folderPath}
          </p>
          {folder && (
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={up}>
              {t('parentFolder')}
            </Button>
          )}
          <div className="max-h-48 overflow-y-auto">
            {items.map((item) => (
              <Button
                key={item.id}
                type="button"
                variant="ghost"
                className="w-full justify-start"
                disabled={pending}
                onClick={item.open}
              >
                {item.name}
              </Button>
            ))}
          </div>
          {folders.isPending && <p role="status">{t('loading')}</p>}
          {folders.isError && (
            <div role="alert">
              {t('error')}{' '}
              <Button type="button" variant="outline" size="sm" onClick={retry}>
                {t('tryAgain')}
              </Button>
            </div>
          )}
          {!folders.isError && folders.hasNextPage && (
            <Button
              type="button"
              variant="outline"
              disabled={folders.isFetching || pending}
              onClick={more}
            >
              {folders.isFetching ? t('loading') : t('moreFolders')}
            </Button>
          )}
          {!folders.isPending && !folders.isError && !items.length && !folders.hasNextPage && (
            <p>{t('noSubfolders')}</p>
          )}
        </div>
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
        <Button type="button" disabled={pending || !accountId} onClick={transfer}>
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
