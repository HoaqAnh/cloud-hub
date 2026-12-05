import { useDashboardContent } from '../hooks/use-dashboard-content'
import {
  ArrowUpRight,
  Database,
  Cloud,
  HardDrive,
  Plus,
  RefreshCw,
  ShieldCheck,
  Unplug,
} from 'lucide-react'
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Progress,
} from '@cloudhub/ui'
import type { DashboardContentProps } from '../types'

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tint,
}: {
  label: string
  value: string
  detail: string
  icon: typeof Cloud
  tint: string
}) {
  return (
    <Card className={`min-w-0 rounded-2xl border-0 py-0 ${tint}`}>
      <CardContent className="flex flex-1 items-start justify-between gap-2 p-5">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-card/70">
          <Icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  )
}

export function DashboardContent(props: DashboardContentProps) {
  const { t, isLoading, connecting, error, onRefresh } = props
  const {
    accounts,
    providers,
    openExplorer,
    showProviders,
    accountCount,
    usedStorage,
    providerCount,
  } = useDashboardContent(props)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-[2rem]">
            {t('dashboard')}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{t('workspaceDescription')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onRefresh} disabled={isLoading}>
            <RefreshCw className={`size-4 ${isLoading ? 'animate-spin' : ''}`} />
            {t('refresh')}
          </Button>
          <Button onClick={openExplorer}>
            <HardDrive className="size-4" />
            {t('allFiles')}
            <ArrowUpRight className="size-4" />
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}

      <section className="grid gap-3 sm:grid-cols-[3fr_2fr] lg:grid-cols-[2fr_1fr_1fr]">
        <Card className="relative isolate min-h-44 overflow-hidden rounded-2xl border-0 bg-brand-surface py-0 text-brand-surface-foreground sm:row-span-2 lg:row-span-1">
          <CardContent className="flex flex-1 flex-col items-start justify-between gap-5 p-6">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Cloud className="size-4" />
              {t('usedStorage')}
            </p>
            <div>
              <p className="text-5xl font-semibold tracking-tighter tabular-nums">{usedStorage}</p>
              <p className="mt-2 text-sm">{t('quotaSummary')}</p>
            </div>
            <Database
              aria-hidden="true"
              strokeWidth={0.8}
              className="absolute -right-4 -bottom-8 -z-10 size-44 -rotate-12 opacity-15"
            />
          </CardContent>
        </Card>
        <StatCard
          label={t('accounts')}
          value={accountCount}
          detail={t('cloudAccountsConnected')}
          icon={HardDrive}
          tint="bg-mint-surface text-mint-foreground"
        />
        <StatCard
          label={t('activeProviders')}
          value={providerCount}
          detail={t('providerSummary')}
          icon={ShieldCheck}
          tint="bg-lavender-surface text-lavender-foreground"
        />
      </section>

      <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {t('accounts')}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{t('storageDescription')}</p>
            </div>
            <Badge variant="secondary">
              {accounts.length} {t('connected')}
            </Badge>
          </div>
          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[0, 1].map((item) => (
                <Card key={item} className="h-52 animate-pulse border-border bg-card">
                  <CardContent className="p-5">
                    <div className="h-10 w-10 rounded-xl bg-muted" />
                    <div className="mt-6 h-4 w-36 rounded bg-muted" />
                    <div className="mt-3 h-3 w-48 rounded bg-muted" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : accounts.length ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {accounts.map((account) => (
                <Card key={account.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <span className="grid size-11 place-items-center rounded-2xl bg-accent text-accent-foreground">
                        <Cloud className="size-5" />
                      </span>
                      <Badge variant={account.statusVariant}>{account.status}</Badge>
                    </div>
                    <div className="pt-1">
                      <CardTitle className="text-base">{account.displayName}</CardTitle>
                      <p className="mt-1 truncate text-sm text-muted-foreground">{account.email}</p>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                      <span>{t('driveStorage')}</span>
                      <span>{account.usage}</span>
                    </div>
                    <Progress
                      value={account.percentage}
                      className="h-1.5 bg-accent **:data-[slot=progress-indicator]:bg-primary"
                    />
                    {account.quotaError && (
                      <p className="mt-2 truncate text-xs text-warning" title={account.quotaError}>
                        {account.quotaError}
                      </p>
                    )}
                    <div className="mt-4 flex items-center gap-2">
                      <Button onClick={account.browse} className="h-9 flex-1">
                        {t('explorer')}
                        <ArrowUpRight className="size-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={account.disconnect}
                        aria-label={`${t('disconnect')} ${account.displayName}`}
                        className="size-9 border-border text-muted-foreground hover:border-destructive/35 hover:bg-destructive-surface hover:text-destructive"
                      >
                        <Unplug className="size-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="border-dashed border-border bg-card">
              <CardContent className="flex flex-col items-center px-6 py-12 text-center">
                <span className="grid size-14 place-items-center rounded-2xl bg-accent text-accent-foreground">
                  <Cloud className="size-7" />
                </span>
                <h3 className="mt-5 text-base font-semibold text-foreground">{t('noAccounts')}</h3>
                <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                  {t('connectFirst')}
                </p>
                <Button onClick={showProviders} className="mt-5">
                  <Plus className="size-4" />
                  {t('connectStorage')}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        <Card id="providers" className="scroll-mt-32 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">{t('connectStorage')}</CardTitle>
            <p className="text-sm leading-5 text-muted-foreground">
              {t('connectProviderDescription')}
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {providers.map(({ id, label, icon: Icon, tint, connect }) => (
              <button
                key={id}
                type="button"
                disabled={connecting}
                onClick={connect}
                className="group flex w-full items-center justify-between rounded-xl disabled:opacity-60 border border-border p-3 transition-colors hover:border-primary/50 hover:bg-accent"
              >
                <span className="flex items-center gap-3">
                  <span className={`grid size-10 place-items-center rounded-xl ${tint}`}>
                    <Icon className="size-5" />
                  </span>
                  <span className="text-sm font-medium text-foreground">{t(label)}</span>
                </span>
                <Plus className="size-4 text-muted-foreground transition-colors group-hover:text-accent-foreground" />
              </button>
            ))}
            <p className="pt-3 text-xs leading-5 text-muted-foreground">
              {t('authorizationNotice')}
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
