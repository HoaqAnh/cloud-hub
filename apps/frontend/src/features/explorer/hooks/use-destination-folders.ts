import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { explorerApi } from '../api/explorer-api'
import type { Translate } from '@cloudhub/i18n'

export function useDestinationFolders(
  accountId: string,
  enabled: boolean,
  t: Translate,
  onFolder?: (id?: string) => void,
  onTransfer?: (id?: string) => void,
) {
  const [path, setPath] = useState<{ id: string; name: string }[]>([])
  const folder = path.at(-1)
  const folderPath = [t('root'), ...path.map((item) => item.name)].join(' / ')
  const folders = useInfiniteQuery({
    queryKey: ['transfer-folders', accountId, folder?.id],
    enabled: Boolean(accountId) && enabled,
    initialPageParam: '',
    queryFn: ({ pageParam }) =>
      explorerApi.listFiles(accountId, folder?.id, pageParam, 'folder', 'name'),
    getNextPageParam: (page) => page.nextPageToken || undefined,
  })
  const items =
    folders.data?.pages.flatMap((page) => page.items.filter((item) => item.type === 'FOLDER')) ?? []

  return {
    folder,
    folderPath,
    transfer: () => onTransfer?.(folder?.id),
    folders,
    items: items.map((item) => ({
      ...item,
      open: () => {
        setPath([...path, { id: item.id, name: item.name }])
        onFolder?.(item.id)
      },
    })),
    up: () => {
      setPath(path.slice(0, -1))
      onFolder?.(path.at(-2)?.id)
    },
    more: () => void folders.fetchNextPage(),
    retry: () => void (folders.isFetchNextPageError ? folders.fetchNextPage() : folders.refetch()),
  }
}
