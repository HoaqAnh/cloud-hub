import { useEffect, useState } from 'react'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Account } from '@cloudhub/contracts'
import { explorerApi } from '../api/explorer-api'

export function useExplorerListing(
  accounts: Account[],
  activeAccountId: string | null,
  folderId?: string,
) {
  const queryClient = useQueryClient()
  const [searchQuery, setSearchQuery] = useState('')
  const [fileType, setFileType] = useState('all')
  const [sort, setSort] = useState('name')
  const [providerFilter, setProviderFilter] = useState('all')
  const term = searchQuery.trim()
  const [debouncedTerm, setDebouncedTerm] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedTerm(term), 250)
    return () => window.clearTimeout(timer)
  }, [term])

  const folder = useInfiniteQuery({
    queryKey: ['explorer', 'folder', activeAccountId, folderId, fileType, sort],
    enabled: !!activeAccountId && !term,
    initialPageParam: '',
    queryFn: ({ pageParam }) =>
      explorerApi.listFiles(activeAccountId!, folderId, pageParam, fileType, sort),
    getNextPageParam: (page) => page.nextPageToken || undefined,
  })
  const search = useQuery({
    queryKey: [
      'explorer',
      'search',
      accounts.map((account) => account.id).sort(),
      term,
      fileType,
      sort,
      providerFilter,
    ],
    enabled: !!activeAccountId && !!term && term === debouncedTerm,
    queryFn: () => explorerApi.search(term, fileType, sort, providerFilter),
  })
  const searchGroups = term ? (search.data?.groups ?? []) : []
  const files = term
    ? searchGroups.flatMap((group) =>
        group.items.map((item) => ({ ...item, accountId: group.accountId })),
      )
    : (folder.data?.pages.flatMap((page) => page.items) ?? [])
  const currentQuery = term ? search : folder

  function refreshFiles() {
    return queryClient.invalidateQueries({ queryKey: ['explorer'] })
  }

  function clearFilters() {
    setSearchQuery('')
    setFileType('all')
    setProviderFilter('all')
  }

  function loadMore() {
    if (!term && folder.hasNextPage && !folder.isFetching) void folder.fetchNextPage()
  }

  return {
    searchQuery,
    setSearchQuery,
    fileType,
    setFileType,
    sort,
    setSort,
    providerFilter,
    setProviderFilter,
    searchGroups,
    files: activeAccountId ? files : [],
    nextPageToken: term ? '' : folder.data?.pages.at(-1)?.nextPageToken,
    loading: !!activeAccountId && (currentQuery.isFetching || (!!term && search.isPending)),
    error: currentQuery.error?.message || '',
    refreshFiles,
    clearFilters,
    loadMore,
  }
}
