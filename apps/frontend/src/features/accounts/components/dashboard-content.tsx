import { useTranslation } from 'react-i18next'
import { useDashboardContent } from '../hooks/use-dashboard-content'
import { ArrowUpRight, Database, Cloud, HardDrive, Plus, ShieldCheck, Unplug } from 'lucide-react'
import { Alert, AlertDescription, Badge, Button, Card, CardContent } from '@cloudhub/ui'
import type { DashboardContentProps } from '../types'
import { ProviderLogo } from './provider-logo'

function StatCard({ label, value, detail, icon: Icon, tint }: { label: string; value: string; detail: string; icon: typeof Cloud; tint: string }) {
  return (
    <Card className={`min-w-0 rounded-2xl border-0 py-0 ${tint}`}>
      <CardContent className="flex flex-1 items-start justify-between gap-2 p-5">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-foreground tabular-nums">{value}</p>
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
  const { t } = useTranslation()
  const { isLoading, connecting, error } = props
  const { accountGroups, openExplorer, accountCount, usedStorage, providerCount } = useDashboardContent(props)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-[2rem]">{t('dashboard.title')}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t('dashboard.workspaceDescription')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={openExplorer}>
            <HardDrive className="size-4" />
            {t('explorer.allFiles')}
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
              {t('dashboard.usedStorage')}
            </p>
            <div>
              <p className="text-5xl font-semibold tracking-tighter tabular-nums">{usedStorage}</p>
              <p className="mt-2 text-sm">{t('dashboard.quotaSummary')}</p>
            </div>
            <Database aria-hidden="true" strokeWidth={0.8} className="absolute -right-4 -bottom-8 -z-10 size-44 -rotate-12 opacity-15" />
          </CardContent>
        </Card>
        <StatCard label={t('accounts.title')} value={accountCount} detail={t('dashboard.cloudAccountsConnected')} icon={HardDrive} tint="bg-mint-surface text-mint-foreground" />
        <StatCard label={t('dashboard.activeProviders')} value={providerCount} detail={t('dashboard.providerSummary')} icon={ShieldCheck} tint="bg-lavender-surface text-lavender-foreground" />
      </section>

      <section className="min-w-0">
        <div className="min-w-0">
          <h2 className="mb-4 text-lg font-semibold tracking-tight">{t('accounts.title')}</h2>
          {isLoading ? (
            <p role="status" className="border-t border-border py-4 text-sm text-muted-foreground">
              {t('accounts.loadingAccounts')}
            </p>
          ) : (
            <div className="space-y-5">
              {accountGroups.map((group) => (
                <section key={group.id} aria-label={group.name}>
                  <div className="flex items-center justify-between gap-3 rounded-md bg-muted px-3 py-2">
                    <h3 className="flex items-center gap-3 text-sm font-semibold">
                      <ProviderLogo provider={group.id} />
                      {group.name}
                    </h3>
                    {group.connect && (
                      <Button variant="ghost" size="sm" disabled={connecting} onClick={group.connect} aria-label={`${t('accounts.connect')} ${group.name}`} className="text-primary">
                        <Plus className="size-4" />
                        {t('accounts.connect')}
                      </Button>
                    )}
                  </div>
                  {!!group.accounts.length && (
                    <ul className="divide-y divide-border border-b border-border">
                      {group.accounts.map((account) => (
                        <li key={account.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3">
                          <div className="min-w-0 flex-[1_1_12rem]">
                            <p className="break-all text-sm font-medium">{account.email}</p>
                            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                              <span className="sr-only">{t('accounts.driveStorage')} </span>
                              {account.usage}
                            </p>
                            {account.quotaError && <p className="mt-1 break-words text-xs text-warning">{account.quotaError}</p>}
                          </div>
                          <Badge variant={account.statusVariant}>{account.status}</Badge>
                          <div className="ml-auto flex items-center gap-1">
                            <Button variant="ghost" size="sm" onClick={account.browse}>
                              {t('explorer.title')}
                              <ArrowUpRight className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={account.disconnect}
                              aria-label={`${t('accounts.disconnect')} ${group.name} ${account.email === group.name ? account.id : account.email}`}
                              title={t('accounts.disconnect')}
                              className="size-9 text-muted-foreground hover:text-destructive"
                            >
                              <Unplug className="size-4" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
