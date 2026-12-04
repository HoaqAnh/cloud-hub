import type { ReactNode } from 'react'
import {
  ArrowDownAZ,
  ArrowUpDown,
  Check,
  ChevronRight,
  Cloud,
  Folder,
  Grid2X2,
  HardDrive,
  List,
  Plus,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react'
import type { Account } from '@cloudhub/contracts'
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@cloudhub/ui'
import type { Translate } from '@cloudhub/i18n'
import { useExplorerContent } from '../hooks/use-explorer-content'
import { useThumbnail } from '../hooks/use-thumbnail'
import type { FileEntry } from '../utils/file-entry'
import { FileActions } from './file-actions'
import { TransferDialog } from './transfer-dialog'

interface ExplorerContentProps {
  accounts: Account[]
  accountsLoading: boolean
  t: Translate
}

function FileName({ file }: { file: FileEntry }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-sm font-medium text-slate-800">{file.displayName}</span>
      <span className="mt-1 block text-xs text-slate-400">
        {file.detail} · {file.updated}
      </span>
    </span>
  )
}

function FileRow({ file }: { file: FileEntry }) {
  return (
    <div className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-0 hover:bg-slate-50/80 md:grid-cols-[minmax(0,1fr)_150px_100px_170px]">
      <button onClick={file.open} className="flex min-w-0 items-center gap-3 text-left">
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${
            file.isFolder ? 'bg-violet-50 text-violet-600' : 'bg-slate-100 text-slate-500'
          }`}
        >
          <file.Icon className="size-4.5" />
        </span>
        <FileName file={file} />
      </button>
      <span className="hidden text-xs text-slate-500 md:block">{file.updated}</span>
      <span className="hidden text-xs text-slate-500 md:block">{file.size}</span>
      <span className="flex justify-end">
        <FileActions file={file} />
      </span>
    </div>
  )
}

function FileThumbnail({
  accountId,
  fileId,
  fallback,
}: {
  accountId: string
  fileId: string
  fallback: ReactNode
}) {
  const { element, url, onError } = useThumbnail(accountId, fileId)
  return (
    <span ref={element} className="grid size-full place-items-center">
      {url ? (
        <img src={url} alt="" className="size-full object-cover" onError={onError} />
      ) : (
        fallback
      )}
    </span>
  )
}

function FileCard({ file }: { file: FileEntry }) {
  const icon = (
    <file.Icon className={`size-9 ${file.isFolder ? 'text-violet-500' : 'text-slate-400'}`} />
  )

  return (
    <Card className="group overflow-hidden border-slate-200/80 bg-white shadow-sm shadow-slate-900/2 transition-all hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md">
      <button onClick={file.open} className="block w-full p-3 text-left">
        <span className="grid aspect-[1.65] place-items-center overflow-hidden rounded-xl bg-slate-50">
          {file.thumbnailUrl && file.accountId ? (
            <FileThumbnail
              key={file.key}
              accountId={file.accountId}
              fileId={file.id}
              fallback={icon}
            />
          ) : (
            icon
          )}
        </span>
        <span className="mt-3 block">
          <FileName file={file} />
        </span>
      </button>
      <div className="flex justify-end px-2 pb-2">
        <FileActions file={file} />
      </div>
    </Card>
  )
}

function EmptyState({
  hasAccount,
  message,
  onClearFilters,
  t,
}: {
  hasAccount: boolean
  message: string
  onClearFilters?: () => void
  t: Translate
}) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-violet-50 text-violet-600">
        {hasAccount ? <Folder className="size-7" /> : <Cloud className="size-7" />}
      </span>
      <p className="mt-4 text-sm font-medium text-slate-800">{message}</p>
      {onClearFilters && (
        <Button
          variant="outline"
          size="sm"
          onClick={onClearFilters}
          className="mt-4 border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        >
          {t('clearFilters')}
        </Button>
      )}
    </div>
  )
}

export function ExplorerContent({ accounts, accountsLoading, t }: ExplorerContentProps) {
  const state = useExplorerContent(accounts, t)
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-violet-700">
            <span className="size-1.5 rounded-full bg-violet-500" />
            {t('workspaceLabel')}
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-[2rem]">
            {t('allFiles')}
          </h1>
          <p className="mt-2 text-sm text-slate-500">{t('browseAndOrganize')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={state.fileInput}
            type="file"
            className="hidden"
            onChange={state.uploadChanged}
          />
          <Button
            variant="outline"
            onClick={state.confirmCreateFolder}
            disabled={!state.activeAccountId || state.selectedCapabilities?.createFolder === false}
            className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Plus className="size-4" />
            {t('newFolder')}
          </Button>
          <Button
            variant="outline"
            onClick={state.chooseFile}
            disabled={
              !state.activeAccountId ||
              state.uploading ||
              state.selectedCapabilities?.upload === false
            }
            className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Upload className="size-4" />
            {t('upload')}
          </Button>
          <Button
            onClick={state.refresh}
            disabled={!state.activeAccountId || state.loading}
            className="bg-violet-600 text-white hover:bg-violet-700"
          >
            <RefreshCw className={`size-4 ${state.loading ? 'animate-spin' : ''}`} />
            {t('refresh')}
          </Button>
        </div>
      </div>

      <div
        role="group"
        aria-label={t('selectAccount')}
        aria-busy={accountsLoading}
        className="flex flex-wrap gap-2"
      >
        {!accountsLoading &&
          state.accountChoices.map((account) => (
            <button
              key={account.id}
              onClick={account.select}
              aria-pressed={account.selected}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                account.selected
                  ? 'border-violet-200 bg-violet-50 text-violet-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50/40'
              }`}
            >
              <HardDrive className="size-4" />
              <span>{account.displayName}</span>
              <Badge
                variant="secondary"
                className="rounded-full bg-white px-2 py-0 text-[10px] text-slate-500"
              >
                {account.providerLabel}
              </Badge>
              {account.selected && <Check className="size-3.5 text-violet-600" />}
            </button>
          ))}
        {!accountsLoading && accounts.length === 0 && (
          <p className="text-sm text-slate-500">{t('noProviderHint')}</p>
        )}
      </div>

      {state.pendingMovesError && (
        <Alert variant="destructive">
          <AlertDescription>{t('pendingMovesLoadFailed')}</AlertDescription>
        </Alert>
      )}
      {state.pendingMoves.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t('pendingMoves')}</CardTitle>
            <CardDescription>{t('pendingMovesDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {state.pendingMoves.map((move) => (
                <li
                  key={move.retryId}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="break-all font-medium">{move.name}</p>
                    <p className="text-sm text-muted-foreground">{move.source}</p>
                    {move.error && (
                      <p role="alert" className="text-sm text-destructive">
                        {move.error}
                      </p>
                    )}
                  </div>
                  <Button variant="outline" size="sm" disabled={move.disabled} onClick={move.retry}>
                    {move.pending ? t('loading') : t('retrySourceTrash')}
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card className="border-slate-200/80 bg-white shadow-sm shadow-slate-900/2">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 xl:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={state.searchQuery}
              onChange={state.searchChanged}
              onKeyDown={state.handleSearchKeyDown}
              aria-label={t('search')}
              placeholder={t('search')}
              className="h-10 border-slate-200 bg-slate-50/70 pl-9 focus-visible:border-violet-400 focus-visible:ring-violet-400"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:flex">
            <Select value={state.fileType} onValueChange={state.setFileType}>
              <SelectTrigger
                aria-label={t('filterByType')}
                className="h-10 w-full min-w-32 border-slate-200 bg-white text-slate-700 focus-visible:border-violet-400 focus-visible:ring-violet-400"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-700">
                <SelectItem value="all">{t('allTypes')}</SelectItem>
                <SelectItem value="folder">{t('folders')}</SelectItem>
                <SelectItem value="image">{t('images')}</SelectItem>
                <SelectItem value="pdf">{t('pdf')}</SelectItem>
                <SelectItem value="file">{t('files')}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={state.sort} onValueChange={state.setSort}>
              <SelectTrigger
                aria-label={t('sortBy')}
                className="h-10 w-full min-w-36 border-slate-200 bg-white text-slate-700 focus-visible:border-violet-400 focus-visible:ring-violet-400"
              >
                <ArrowUpDown className="mr-1 size-4 text-slate-400" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-700">
                <SelectItem value="name">
                  <ArrowDownAZ className="mr-2 size-4" />
                  {t('sortNameAsc')}
                </SelectItem>
                <SelectItem value="name-desc">{t('sortNameDesc')}</SelectItem>
                <SelectItem value="size">{t('sortSizeAsc')}</SelectItem>
                <SelectItem value="size-desc">{t('sortSizeDesc')}</SelectItem>
                <SelectItem value="modified">{t('sortModifiedAsc')}</SelectItem>
                <SelectItem value="modified-desc">{t('sortModifiedDesc')}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={state.providerFilter} onValueChange={state.setProviderFilter}>
              <SelectTrigger
                aria-label={t('filterByProvider')}
                className="col-span-2 h-10 w-full min-w-36 border-slate-200 bg-white text-slate-700 focus-visible:border-violet-400 focus-visible:ring-violet-400 sm:col-span-1"
              >
                <SelectValue placeholder={t('allProviders')} />
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-700">
                <SelectItem value="all">{t('allProviders')}</SelectItem>
                <SelectItem value="GOOGLE">Google Drive</SelectItem>
                <SelectItem value="DROPBOX">Dropbox</SelectItem>
                <SelectItem value="ONEDRIVE">OneDrive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {state.searchGroups.length > 0 && (
          <div className="grid gap-2 border-b border-slate-100 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {state.searchGroups.map((group) => (
              <button
                key={group.accountId}
                onClick={group.select}
                className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2.5 text-left hover:border-violet-200 hover:bg-violet-50/40"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-800">
                    {group.accountName}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">{group.providerLabel}</span>
                </span>
                <span
                  className={
                    group.status === 'error' ? 'text-xs text-rose-600' : 'text-xs text-violet-700'
                  }
                >
                  {group.summary}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-1 overflow-x-auto text-sm"
          >
            {state.breadcrumbs.map((crumb) => (
              <span key={crumb.key} className="flex shrink-0 items-center">
                {!crumb.first && <ChevronRight className="mx-1 size-4 text-slate-300" />}
                <button
                  onClick={crumb.open}
                  className={`max-w-40 truncate rounded px-1 py-0.5 ${
                    crumb.last
                      ? 'font-medium text-slate-800'
                      : 'text-slate-500 hover:text-violet-700'
                  }`}
                >
                  {crumb.name}
                </button>
              </span>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-slate-400 sm:inline">
              {state.files.length} {state.filesLabel}
            </span>
            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={state.listView}
                aria-label={t('listView')}
                className={
                  state.view === 'list' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-400'
                }
              >
                <List className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={state.gridView}
                aria-label={t('gridView')}
                className={
                  state.view === 'grid' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-400'
                }
              >
                <Grid2X2 className="size-4" />
              </Button>
            </div>
          </div>
        </div>

        {state.uploading && (
          <div className="border-b border-violet-100 bg-violet-50/50 px-4 py-3">
            <div className="mb-2 flex justify-between text-xs font-medium text-violet-800">
              <span>{t('uploading')}</span>
              <span>{state.uploadProgress}%</span>
            </div>
            <Progress
              value={state.uploadProgress}
              className="h-1.5 bg-violet-100 **:data-[slot=progress-indicator]:bg-violet-600"
            />
          </div>
        )}

        {state.error ? (
          <div className="flex flex-col items-start gap-3 p-4">
            <Alert variant="destructive" className="border-rose-200 bg-rose-50 text-rose-800">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
            <Button
              variant="outline"
              onClick={state.refresh}
              className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              {t('tryAgain')}
            </Button>
          </div>
        ) : accountsLoading && accounts.length === 0 ? (
          <div
            role="status"
            className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-slate-500"
          >
            <RefreshCw className="size-4 animate-spin text-violet-600" />
            {t('loadingAccounts')}
          </div>
        ) : state.loading && state.files.length === 0 ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-slate-500">
            <RefreshCw className="size-4 animate-spin text-violet-600" />
            {t('loading')}...
          </div>
        ) : state.files.length === 0 ? (
          <EmptyState
            hasAccount={state.hasAccount}
            message={state.emptyMessage}
            onClearFilters={state.hasAppliedFilters ? state.clearFilters : undefined}
            t={t}
          />
        ) : state.view === 'list' ? (
          <div>
            <div className="hidden grid-cols-[minmax(0,1fr)_150px_100px_170px] border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 md:grid">
              <span>{t('name')}</span>
              <span>{t('modified')}</span>
              <span>{t('size')}</span>
              <span />
            </div>
            {state.files.map((file) => (
              <FileRow key={file.key} file={file} />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {state.files.map((file) => (
              <FileCard key={file.key} file={file} />
            ))}
          </div>
        )}

        {state.nextPageToken && (
          <div className="border-t border-slate-100 p-4">
            <Button
              variant="outline"
              onClick={state.loadMore}
              disabled={state.loading}
              className="w-full border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              {state.loading ? <RefreshCw className="size-4 animate-spin" /> : null}
              {t('loadMore')}
            </Button>
          </div>
        )}
      </Card>

      <TransferDialog
        target={state.transferTarget}
        accounts={accounts}
        destinationAccount={state.transferDestinationAccount}
        transferring={state.transferring}
        partialMove={state.partialMove}
        error={state.transferError}
        t={t}
        onOpenChange={state.transferOpenChanged}
        onDestinationAccountChange={state.setTransferDestinationAccount}
        onTransfer={state.transferFile}
      />
    </div>
  )
}
