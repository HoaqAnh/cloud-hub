import { Bell, ChevronDown, Cloud, Languages, LogOut, Search } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { Alert, AlertDescription, Avatar, AvatarFallback, Button, Separator } from '@cloudhub/ui'
import type { AuthUser } from '@cloudhub/contracts'
import type { Locale, Translate } from '@cloudhub/i18n'
import type { ReactNode } from 'react'
import { ThemeSelect } from '@/shared/components/theme-select'

import { useAppLayout } from './use-app-layout'

interface AppLayoutProps {
  user: AuthUser
  locale: Locale
  t: Translate
  onChangeLocale: (locale: Locale) => void
  onLogout: () => void
  isLoggingOut: boolean
  logoutError: Error | null
  children: ReactNode
}

export function AppLayout({
  user,
  locale,
  t,
  onChangeLocale,
  onLogout,
  isLoggingOut,
  logoutError,
  children,
}: AppLayoutProps) {
  const { username, initials, toggleLocale, links } = useAppLayout(user, locale, onChangeLocale)

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 rounded-md bg-card px-4 py-2 text-sm font-medium text-foreground focus-visible:not-sr-only focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t('skipToContent')}
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar px-4 py-6 text-sidebar-foreground lg:flex">
        <Link to="/dashboard" className="flex items-center gap-3 px-3">
          <span className="grid size-10 place-items-center overflow-hidden rounded-xl bg-brand-surface">
            <Cloud className="size-5 text-brand-surface-foreground" />
          </span>
          <span className="text-lg font-semibold tracking-tight">CloudHub</span>
        </Link>

        <div className="mt-10 px-3 text-xs font-semibold text-muted-foreground">
          {t('workspace')}
        </div>
        <nav className="mt-3 space-y-1">
          {links.map(({ to, label, icon: Icon, active }) => (
            <Link
              key={to}
              to={to}
              aria-current={active ? 'page' : undefined}
              className={`flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-sidebar-ring ${
                active
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
              }`}
            >
              <Icon className="size-4.5" />
              {t(label)}
            </Link>
          ))}
        </nav>

        <div className="mt-auto rounded-2xl bg-brand-surface p-4 text-brand-surface-foreground">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Cloud className="size-4" />
            {t('cloudTogether')}
          </div>
          <p className="mt-2 text-xs leading-5">{t('cloudTogetherDescription')}</p>
        </div>
      </aside>

      <header className="fixed inset-x-0 top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:left-64 lg:px-8">
        <div className="flex items-center gap-3">
          <Link to="/dashboard" className="flex items-center gap-2 lg:hidden">
            <Cloud className="size-5 text-brand-surface-foreground" />
            <span className="font-semibold">CloudHub</span>
          </Link>
          <div className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
            <Search className="size-4" />
            <span>{t('workspaceSearch')}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ThemeSelect t={t} />
          <Button
            variant="ghost"
            size="icon"
            aria-label={locale === 'en' ? t('switchToVietnamese') : t('switchToEnglish')}
            onClick={toggleLocale}
            className="size-9 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            <Languages className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('notifications')}
            className="hidden size-9 text-muted-foreground hover:bg-accent hover:text-accent-foreground sm:inline-flex"
          >
            <Bell className="size-4" />
          </Button>
          <Separator orientation="vertical" className="mx-1 hidden h-7 sm:block" />
          <Avatar className="size-8 border border-border">
            <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="hidden min-w-0 sm:block">
            <p className="max-w-36 truncate text-sm font-medium text-foreground">{username}</p>
            <p className="text-xs text-muted-foreground">{t('personalWorkspace')}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            disabled={isLoggingOut}
            onClick={onLogout}
            aria-label={t('signOut')}
            className="ml-1 size-9 text-muted-foreground hover:bg-destructive-surface hover:text-destructive"
          >
            <LogOut className="size-4" />
          </Button>
          <ChevronDown className="hidden size-4 text-muted-foreground sm:block" />
        </div>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-card px-4 py-2 lg:hidden">
        {links.map(({ to, label, icon: Icon, active }) => (
          <Link
            key={to}
            to={to}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium ${
              active ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-muted-foreground'
            }`}
          >
            <Icon className="size-5" />
            {t(label)}
          </Link>
        ))}
      </nav>

      <main
        id="main-content"
        tabIndex={-1}
        className="min-h-screen px-4 pb-24 pt-20 sm:px-6 lg:ml-64 lg:px-10 lg:pb-10 lg:pt-24"
      >
        <div className="mx-auto max-w-7xl space-y-4">
          {logoutError && (
            <Alert variant="destructive">
              <AlertDescription>{logoutError.message}</AlertDescription>
            </Alert>
          )}
          {children}
        </div>
      </main>
    </div>
  )
}
