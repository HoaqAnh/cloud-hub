import { useInfiniteQuery } from '@tanstack/react-query'
import type { Account } from '@cloudhub/contracts'
import { explorerApi } from '../api/explorer-api'

export function useCombinedFiles(
  accounts: Account[],
  enabled: boolean,
  type: string,
  sort: string,
) {
  const query = useInfiniteQuery({
    queryKey: [
      'explorer',
      'combined',
      accounts.map((account) => account.id),
      type,
      type === 'all' ? sort : null,
    ],
    enabled,
    staleTime: 60_000,
    initialPageParam: accounts.map((account) => ({ id: account.id, token: '' })),
    queryFn: ({ pageParam, signal }) =>
      Promise.all(
        pageParam.map(async ({ id, token }) => {
          try {
            const page =
              type === 'all'
                ? await explorerApi.listFiles(id, undefined, token, type, sort, signal)
                : await explorerApi.catalog(id, type, token, signal)
            return {
              id,
              token: page.nextPageToken || '',
              items: page.items.map((file) => ({ ...file, accountId: id })),
            }
          } catch (error) {
            signal.throwIfAborted()
            return {
              id,
              token: '',
              items: [],
              error: error instanceof Error ? error.message : String(error),
            }
          }
        }),
      ),
    getNextPageParam: (page) => {
      const next = page.filter((source) => source.token).map(({ id, token }) => ({ id, token }))
      return next.length ? next : undefined
    },
  })
  const sources = query.data?.pages.flat() ?? []
  const errors = sources
    .filter((source) => source.error)
    .map((source) => ({
      id: source.id,
      message:
        (accounts.find((account) => account.id === source.id)?.displayName ?? source.id) +
        ' · ' +
        source.error,
    }))
  const entries = sources.flatMap((source) => source.items)
  const files = [
    ...new Map(entries.map((file) => [file.accountId + ':' + file.id, file])).values(),
  ].sort((a, b) => {
    const order = sort.startsWith('size')
      ? (a.size ?? 0) - (b.size ?? 0)
      : sort.startsWith('modified')
        ? (Date.parse(a.modifiedAt ?? '') || 0) - (Date.parse(b.modifiedAt ?? '') || 0)
        : a.name.localeCompare(b.name)
    return sort.endsWith('-desc') ? -order : order
  })
  return { files, errors, query }
}
