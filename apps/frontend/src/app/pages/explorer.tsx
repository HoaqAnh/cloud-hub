import { Alert, AlertDescription } from '@cloudhub/ui'
import { ExplorerContent } from '@/features/explorer'
import { useAccounts } from '@/features/accounts'
import { useLocale } from '@/shared/hooks/use-locale'

export default function ExplorerRouteView() {
  const locale = useLocale()
  const accounts = useAccounts()
  return (
    <div className="space-y-4">
      {accounts.error && (
        <Alert variant="destructive" className="border-rose-200 bg-rose-50 text-rose-800">
          <AlertDescription>{accounts.error.message}</AlertDescription>
        </Alert>
      )}
      <ExplorerContent
        accounts={accounts.accounts}
        accountsLoading={accounts.isLoading}
        t={locale.t}
      />
    </div>
  )
}
