import { Button } from '@cloudhub/ui'
import type { Translate } from '@cloudhub/i18n'
import type { useDestinationFolders } from '../hooks/use-destination-folders'

export function FolderPicker({browser,pending,t}:{browser:ReturnType<typeof useDestinationFolders>; pending:boolean; t:Translate}) {
  const {folder,folderPath,folders,items,up,more,retry} = browser
  return (        <div className="space-y-2 text-sm" aria-busy={folders.isFetching}>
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
        </div>)
}
