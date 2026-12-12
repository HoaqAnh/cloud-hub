import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { explorerApi } from '../api/explorer-api'
import type { DestinationFolderProps } from '../types'

export function useDestinationFolders({ accountId, partialMove, onTransfer }: DestinationFolderProps) {
  const { t } = useTranslation()
  const [path, setPath] = useState<{ id: string; name: string }[]>([])
  const folder = path.at(-1)
  const folderPath = [t('explorer.root'), ...path.map((item) => item.name)].join(' / ')
  const folders = useInfiniteQuery({
    queryKey: ['transfer-folders', accountId, folder?.id],
    enabled: Boolean(accountId) && !partialMove,
    initialPageParam: '',
    queryFn: ({ pageParam }) => explorerApi.listFiles(accountId, folder?.id, pageParam, 'folder', 'name'),
    getNextPageParam: (page) => page.nextPageToken || undefined,
  })
  const items = folders.data?.pages.flatMap((page) => page.items.filter((item) => item.type === 'FOLDER')) ?? []

  return {
    folder,
    folderPath,
    folders,
    items: items.map((item) => ({
      ...item,
      open: () => setPath([...path, { id: item.id, name: item.name }]),
    })),
    up: () => setPath(path.slice(0, -1)),
    more: () => void folders.fetchNextPage(),
    retry: () => void (folders.isFetchNextPageError ? folders.fetchNextPage() : folders.refetch()),
    transfer: () => onTransfer(folder?.id),
  }
}
