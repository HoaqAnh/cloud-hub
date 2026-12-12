import { Check, ChevronDown, Cloud, Languages, LogOut, Monitor, Moon, Sun } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { Alert, AlertDescription, Avatar, AvatarFallback, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Separator } from '@cloudhub/ui'
import type { AuthUser } from '@cloudhub/contracts'
import type { Locale, Translate } from '@cloudhub/i18n'
import type { ReactNode } from 'react'
import { useTheme } from '@/shared/hooks/use-theme'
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

export function AppLayout({ user, locale, t, onChangeLocale, onLogout, isLoggingOut, logoutError, children }: AppLayoutProps) {
  const { username, initials } = useAppLayout(user)

  const { theme, changeTheme } = useTheme()
  const themeOptions = [
    { value: 'system', label: t('themeSystem'), icon: Monitor },
    { value: 'light', label: t('themeLight'), icon: Sun },
    { value: 'dark', label: t('themeDark'), icon: Moon },
  ] as const

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 rounded-md bg-card px-4 py-2 text-sm font-medium text-foreground focus-visible:not-sr-only focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t('skipToContent')}
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-[calc(80rem+5rem)] flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6 lg:px-10">
          <Link to="/dashboard" className="flex h-16 items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Cloud className="size-5" />
            </span>
            <span className="text-xl font-semibold tracking-tight">CloudHub</span>
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" aria-label={`${t('accountMenu')} · ${username}`}
                className="h-10 gap-2 rounded-full pl-1 pr-2.5 data-[state=open]:bg-muted">
                <Avatar className="size-8">
                  <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">{initials}</AvatarFallback>
                </Avatar>
                <span className="hidden max-w-36 truncate sm:block">{username}</span>
                <ChevronDown className="size-3.5 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-60 rounded-xl p-2">
              <div className="px-2 py-2">
                <p className="break-all text-sm font-semibold">{username}</p>
                <p className="text-xs text-muted-foreground">{t('personalWorkspace')}</p>
              </div>
              <Separator className="my-1" />
              <div role="group" aria-label={t('appearance')}>
                <p className="px-2 py-1.5 text-xs text-muted-foreground">{t('appearance')}</p>
                {themeOptions.map(({ value, label, icon: Icon }) => (
                  <DropdownMenuItem key={value} role="menuitemradio" aria-checked={theme === value} onSelect={() => changeTheme(value)}>
                    <Icon /> {label}
                    {theme === value && <Check className="ml-auto text-primary" />}
                  </DropdownMenuItem>
                ))}
              </div>
              <Separator className="my-1" />
              <div role="group" aria-label={t('language')}>
                <p className="px-2 py-1.5 text-xs text-muted-foreground">{t('language')}</p>
                {(['vi', 'en'] as const).map((value) => (
                  <DropdownMenuItem key={value} role="menuitemradio" aria-checked={locale === value} onSelect={() => onChangeLocale(value)}>
                    <Languages />
                    <span lang={value}>{value === 'vi' ? 'Tiếng Việt' : 'English'}</span>
                    {locale === value && <Check className="ml-auto text-primary" />}
                  </DropdownMenuItem>
                ))}
              </div>
              <Separator className="my-1" />
              <DropdownMenuItem variant="destructive" disabled={isLoggingOut} onSelect={onLogout}>
                <LogOut /> {t('signOut')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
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
