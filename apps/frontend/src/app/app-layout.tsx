import { Cloud, Languages, LogOut } from 'lucide-react'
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
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-x-4 px-4 sm:px-6 lg:px-10">
          <Link to="/dashboard" className="flex h-16 items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Cloud className="size-5" />
            </span>
            <span className="text-xl font-semibold tracking-tight">CloudHub</span>
          </Link>
          <nav
            aria-label={t('workspace')}
            className="order-last flex w-full gap-2 sm:order-none sm:mr-auto sm:w-auto"
          >
            {links.map(({ to, label, icon: Icon, active }) => (
              <Link
                key={to}
                to={to}
                aria-current={active ? 'page' : undefined}
                className={`flex h-11 shrink-0 items-center gap-3 border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline-sidebar-ring ${
                  active
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="size-4.5" />
                {t(label)}
              </Link>
            ))}
          </nav>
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
            <Separator orientation="vertical" className="mx-1 hidden h-7 sm:block" />
            <Avatar className="size-8 border border-border">
              <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="hidden min-w-0 md:block">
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
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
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
