import { DashboardContent, useDashboard } from '@/features/accounts'

export default function DashboardPage() {
  const dashboard = useDashboard()
  return <DashboardContent {...dashboard} />
}
