import { useTranslation } from 'react-i18next'
import { ArrowRightLeft, Copy } from 'lucide-react'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@cloudhub/ui'
import type { TransferDialogProps, DestinationFolderProps } from '../types'
import { useTransferDialog } from '../hooks/use-transfer-dialog'
import { useDestinationFolders } from '../hooks/use-destination-folders'

export function TransferDialog(props: TransferDialogProps) {
  const { t } = useTranslation()
  const { target, destinationAccount, transferring, partialMove, error, onOpenChange, onDestinationAccountChange, onTransfer } = props
  const { destinations, cancel, filesLabel } = useTransferDialog(props)
  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 grid size-11 place-items-center rounded-2xl bg-accent text-accent-foreground">
            {target?.mode === 'COPY' ? <Copy className="size-5" /> : <ArrowRightLeft className="size-5" />}
          </div>
          <DialogTitle>
            {target?.mode === 'COPY' ? t('explorer.copy') : t('explorer.move')} {filesLabel}
          </DialogTitle>
          <DialogDescription className="truncate text-muted-foreground">{target?.file.name}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <label className="block space-y-2 text-sm font-medium">
            {t('transfer.destinationAccount')}
            <Select disabled={transferring || !!partialMove} value={destinationAccount} onValueChange={onDestinationAccountChange}>
              <SelectTrigger className="h-10 w-full border-border bg-card text-foreground focus-visible:border-ring focus-visible:ring-ring">
                <SelectValue placeholder={t('transfer.destinationAccount')} />
              </SelectTrigger>
              <SelectContent>
                {destinations.map((account) => (
                  <SelectItem key={account.id} value={account.id} className="focus:bg-accent focus:text-accent-foreground">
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
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function DestinationFolders(props: DestinationFolderProps) {
  const { t } = useTranslation()
  const { accountId, mode, pending, partialMove, error, onCancel } = props
  const { folder, folderPath, folders, items, up, more, retry, transfer } = useDestinationFolders(props)
  return (
    <>
      {accountId && !partialMove && (
        <div className="space-y-2 text-sm" aria-busy={folders.isFetching}>
          <p className="break-all">
            {t('transfer.destinationFolder')}: {folderPath}
          </p>
          {folder && (
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={up}>
              {t('transfer.parentFolder')}
            </Button>
          )}
          <div className="max-h-48 overflow-y-auto">
            {items.map((item) => (
              <Button key={item.id} type="button" variant="ghost" className="w-full justify-start" disabled={pending} onClick={item.open}>
                {item.name}
              </Button>
            ))}
          </div>
          {folders.isPending && <p role="status">{t('common.loading')}</p>}
          {folders.isError && (
            <div role="alert">
              {t('common.error')}{' '}
              <Button type="button" variant="outline" size="sm" onClick={retry}>
                {t('common.tryAgain')}
              </Button>
            </div>
          )}
          {!folders.isError && folders.hasNextPage && (
            <Button type="button" variant="outline" disabled={folders.isFetching || pending} onClick={more}>
              {folders.isFetching ? t('common.loading') : t('transfer.moreFolders')}
            </Button>
          )}
          {!folders.isPending && !folders.isError && !items.length && !folders.hasNextPage && <p>{t('transfer.noSubfolders')}</p>}
        </div>
      )}
      {partialMove && (
        <div role="status" className="wrap-break-word text-sm">
          <p>{t('transfer.partialMove')}</p>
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
          {partialMove ? t('common.close') : t('common.cancel')}
        </Button>
        <Button type="button" disabled={pending || !accountId} onClick={transfer}>
          {pending ? t('common.loading') : partialMove ? t('transfer.retrySourceTrash') : mode === 'COPY' ? t('explorer.copy') : t('explorer.move')}
        </Button>
      </DialogFooter>
    </>
  )
}
