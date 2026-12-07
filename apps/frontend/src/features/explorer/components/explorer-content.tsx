import type { ReactNode } from 'react'
import {
  ArrowUpDown,
  ChevronRight,
  Cloud,
  Folder,
  Grid2X2,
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
  Skeleton,
} from '@cloudhub/ui'
import type { Translate } from '@cloudhub/i18n'
import { useExplorerContent } from '../hooks/use-explorer-content'
import { useThumbnail } from '../hooks/use-thumbnail'
import type { FileEntry } from '../utils/file-entry'
import { FilePreviewDialog } from './file-preview-dialog'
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
      <span className="block truncate text-sm font-medium text-foreground">{file.displayName}</span>
      <span className="mt-1 block text-xs text-muted-foreground">
        {file.detail} · {file.updated}
      </span>
    </span>
  )
}

function FileRow({ file }: { file: FileEntry }) {
  return (
    <div className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3 last:border-0 hover:bg-muted md:grid-cols-[minmax(0,1fr)_150px_100px_170px]">
      <button onClick={file.open} className="flex min-w-0 items-center gap-3 text-left">
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${
            file.isFolder
              ? 'bg-peach-surface text-peach-foreground'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          <file.Icon className="size-4.5" />
        </span>
        <FileName file={file} />
      </button>
      <span className="hidden text-xs text-muted-foreground md:block">{file.updated}</span>
      <span className="hidden text-xs text-muted-foreground tabular-nums md:block">
        {file.size}
      </span>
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
  const { element, url, onError, onLoad } = useThumbnail(accountId, fileId)
  return (
    <span ref={element} className="grid size-full place-items-center">
      {url ? (
        <img
          src={url}
          alt=""
          className="size-full object-cover"
          onLoad={onLoad}
          onError={onError}
        />
      ) : (
        fallback
      )}
    </span>
  )
}

function FileCard({ file }: { file: FileEntry }) {
  const icon = <file.Icon className="size-9" />

  return (
    <Card className="group min-w-0 gap-0 overflow-hidden py-0 transition-colors hover:border-primary/50">
      <button onClick={file.open} className="block w-full p-2 text-left">
        <span
          className={`grid h-24 place-items-center overflow-hidden rounded-xl ${
            file.isFolder
              ? 'bg-peach-surface text-peach-foreground'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {file.hasThumbnail && file.accountId ? (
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
        <span className="mt-2 block">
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
      <span className="grid size-14 place-items-center text-muted-foreground">
        {hasAccount ? <Folder className="size-7" /> : <Cloud className="size-7" />}
      </span>
      <p className="mt-4 text-sm font-medium text-foreground">{message}</p>
      {onClearFilters && (
        <Button
          variant="outline"
          size="sm"
          onClick={onClearFilters}
          className="mt-4 border-border bg-card text-foreground hover:bg-muted"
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
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-[2rem]">
            {t('allFiles')}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{t('browseAndOrganize')}</p>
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
            disabled={
              state.overview ||
              !state.activeAccountId ||
              state.selectedCapabilities?.createFolder === false
            }
          >
            <Plus className="size-4" />
            {t('newFolder')}
          </Button>
          <Button
            onClick={state.chooseFile}
            disabled={
              state.overview ||
              !state.activeAccountId ||
              state.uploading ||
              state.selectedCapabilities?.upload === false
            }
          >
            <Upload className="size-4" />
            {t('upload')}
          </Button>
          <Button
            variant="outline"
            onClick={state.refresh}
            disabled={state.showDrives || !state.activeAccountId || state.loading}
          >
            <RefreshCw className={`size-4 ${state.loading ? 'animate-spin' : ''}`} />
            {t('refresh')}
          </Button>
        </div>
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

      <section className="min-w-0 border-y border-border">
        <div className="flex flex-col gap-3 border-b border-border py-3 lg:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={state.searchQuery}
              onChange={state.searchChanged}
              onKeyDown={state.handleSearchKeyDown}
              aria-label={t('search')}
              placeholder={t('search')}
              className="h-10 border-border bg-muted pl-9 focus-visible:border-ring focus-visible:ring-ring"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex">
            <Select value={state.fileType} onValueChange={state.setFileType}>
              <SelectTrigger
                aria-label={t('filterByType')}
                className="h-10 w-full min-w-0 border-transparent bg-muted shadow-none text-foreground focus-visible:border-ring focus-visible:ring-ring"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('allTypes')}</SelectItem>
                <SelectItem value="folder">{t('folders')}</SelectItem>
                <SelectItem value="image">{t('images')}</SelectItem>
                <SelectItem value="doc">{t('word')}</SelectItem>
                <SelectItem value="excel">{t('excel')}</SelectItem>
                <SelectItem value="pdf">{t('pdf')}</SelectItem>
                <SelectItem value="file">{t('files')}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={state.sort} onValueChange={state.setSort}>
              <SelectTrigger
                aria-label={t('sortBy')}
                className="h-10 w-full min-w-0 border-transparent bg-muted shadow-none text-foreground focus-visible:border-ring focus-visible:ring-ring"
              >
                <ArrowUpDown className="mr-1 size-4 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name">{t('sortNameAsc')}</SelectItem>
                <SelectItem value="name-desc">{t('sortNameDesc')}</SelectItem>
                <SelectItem value="size">{t('sortSizeAsc')}</SelectItem>
                <SelectItem value="size-desc">{t('sortSizeDesc')}</SelectItem>
                <SelectItem value="modified">{t('sortModifiedAsc')}</SelectItem>
                <SelectItem value="modified-desc">{t('sortModifiedDesc')}</SelectItem>
              </SelectContent>
            </Select>
            {state.searching ? (
              <Select value={state.providerFilter} onValueChange={state.setProviderFilter}>
                <SelectTrigger
                  aria-label={t('filterByProvider')}
                  className="col-span-2 h-10 w-full min-w-0 border-transparent bg-muted shadow-none text-foreground focus-visible:border-ring focus-visible:ring-ring sm:col-span-1"
                >
                  <SelectValue placeholder={t('allProviders')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('allProviders')}</SelectItem>
                  <SelectItem value="GOOGLE">Google Drive</SelectItem>
                  <SelectItem value="DROPBOX">Dropbox</SelectItem>
                  <SelectItem value="ONEDRIVE">OneDrive</SelectItem>
                </SelectContent>
              </Select>
            ) : (
              <Select
                value={state.browseProvider}
                onValueChange={state.chooseProvider}
                disabled={!accounts.length}
              >
                <SelectTrigger
                  aria-label={t('selectAccount')}
                  className="col-span-2 h-10 w-full min-w-0 border-transparent bg-muted shadow-none text-foreground focus-visible:border-ring focus-visible:ring-ring sm:col-span-1"
                >
                  <SelectValue placeholder={t('selectAccount')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('all')}</SelectItem>
                  {state.providers.map(([provider, label]) => (
                    <SelectItem key={provider} value={provider}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        {state.catalogErrors.map((error) => (
          <Alert key={error.id} variant="destructive">
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        ))}
        {state.showDrives ? (
          <ul className="divide-y divide-border">
            {state.drives.map((account) => (
              <li key={account.id}>
                <button
                  className="flex w-full items-center gap-3 py-4 text-left hover:bg-muted"
                  onClick={account.select}
                >
                  <Folder className="size-5" />
                  {account.providerLabel}
                  <span className="text-sm text-muted-foreground">{account.displayName}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <>
            {state.searchGroups.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-b border-border py-2">
                {state.searchGroups.map((group) => (
                  <button
                    key={group.accountId}
                    onClick={group.select}
                    className="flex min-w-0 max-w-full items-center gap-2 rounded-md border border-border px-2 py-1.5 text-left hover:border-primary/50 hover:bg-accent"
                  >
                    <span className="flex min-w-0 items-baseline gap-1.5">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {group.accountName}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {group.providerLabel}
                      </span>
                    </span>
                    <span
                      className={
                        group.status === 'error'
                          ? 'text-xs text-destructive'
                          : 'text-xs text-accent-foreground'
                      }
                    >
                      {group.summary}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 border-b border-border py-1">
              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-1 overflow-x-auto text-sm"
              >
                {state.breadcrumbs.map((crumb) => (
                  <span key={crumb.key} className="flex shrink-0 items-center">
                    {!crumb.first && <ChevronRight className="mx-1 size-4 text-muted-foreground" />}
                    <button
                      onClick={crumb.open}
                      className={`max-w-40 truncate rounded px-1 py-0.5 ${
                        crumb.last
                          ? 'font-medium text-foreground'
                          : 'text-muted-foreground hover:text-accent-foreground'
                      }`}
                    >
                      {crumb.name}
                    </button>
                  </span>
                ))}
              </nav>
              <div className="flex items-center gap-2">
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  {state.files.length} {state.filesLabel}
                </span>
                <div className="flex shrink-0 items-center">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={state.listView}
                    aria-label={t('listView')}
                    aria-pressed={state.view === 'list'}
                    className="size-7 rounded-none border-b-2 border-transparent text-muted-foreground aria-pressed:border-primary aria-pressed:text-primary"
                  >
                    <List className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={state.gridView}
                    aria-label={t('gridView')}
                    aria-pressed={state.view === 'grid'}
                    className="size-7 rounded-none border-b-2 border-transparent text-muted-foreground aria-pressed:border-primary aria-pressed:text-primary"
                  >
                    <Grid2X2 className="size-4" />
                  </Button>
                </div>
              </div>
            </div>

            {state.uploading && (
              <div className="border-b border-border bg-accent px-4 py-3">
                <div className="mb-2 flex justify-between text-xs font-medium text-accent-foreground">
                  <span>{t('uploading')}</span>
                  <span>{state.uploadProgress}%</span>
                </div>
                <Progress
                  value={state.uploadProgress}
                  className="h-1.5 bg-accent **:data-[slot=progress-indicator]:bg-primary"
                />
              </div>
            )}

            {state.error ? (
              <div className="flex flex-col items-start gap-3 p-4">
                <Alert variant="destructive">
                  <AlertDescription>{state.error}</AlertDescription>
                </Alert>
                <Button variant="outline" onClick={state.refresh}>
                  {t('tryAgain')}
                </Button>
              </div>
            ) : accountsLoading && accounts.length === 0 ? (
              <div
                role="status"
                className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-muted-foreground"
              >
                <RefreshCw className="size-4 animate-spin text-accent-foreground" />
                {t('loadingAccounts')}
              </div>
            ) : (state.loading || state.nextPageToken) && state.files.length === 0 ? (
              <Skeleton role="status" aria-label={t('loading')} className="my-2 h-16 w-full" />
            ) : state.files.length === 0 ? (
              <EmptyState
                hasAccount={state.hasAccount}
                message={state.emptyMessage}
                onClearFilters={state.hasAppliedFilters ? state.clearFilters : undefined}
                t={t}
              />
            ) : state.view === 'list' ? (
              <div>
                <div className="hidden grid-cols-[minmax(0,1fr)_150px_100px_170px] border-b border-border bg-muted px-4 py-2.5 text-xs font-semibold text-muted-foreground md:grid">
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
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-2 py-3">
                {state.files.map((file) => (
                  <FileCard key={file.key} file={file} />
                ))}
              </div>
            )}

            {state.nextPageToken && (
              <div ref={state.sentinel} className="border-t border-border p-4">
                <Button
                  variant="outline"
                  onClick={state.loadMore}
                  disabled={state.loading}
                  className="w-full border-border bg-card text-foreground hover:bg-muted"
                >
                  {state.loading && <Skeleton className="h-3 w-12" />}
                  {t('loadMore')}
                </Button>
              </div>
            )}
          </>
        )}
      </section>

      {state.preview.target && (
        <FilePreviewDialog
          key={`${state.preview.target.accountId}:${state.preview.target.file.id}`}
          target={state.preview.target}
          t={t}
          onOpenChange={state.preview.onOpenChange}
        />
      )}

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
