import { Cloud, LockKeyhole } from 'lucide-react'
import { Alert, AlertDescription, Button } from '@cloudhub/ui'
import heroImage from '@/assets/hero.png'
import type { LoginPageProps } from '@/features/auth'
import { ThemeSelect } from '@/shared/components/theme-select'

export function LoginPage({ t, error }: LoginPageProps) {
  return (
    <main className="grid min-h-screen bg-background text-foreground lg:grid-cols-[1.05fr_0.95fr]">
      <section className="hidden overflow-hidden border-r border-border bg-sidebar lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="relative flex items-center gap-3">
          <img src={heroImage} alt="" className="size-10 object-contain" />
          <span className="text-lg font-semibold tracking-tight">CloudHub</span>
        </div>
        <div className="relative mx-auto flex max-w-lg flex-col items-center text-center">
          <img src={heroImage} alt="" className="mb-12 w-64 object-contain" />
          <p className="text-sm font-medium text-brand-surface-foreground">
            One space. Every cloud.
          </p>
          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight">
            Your files, beautifully in sync.
          </h1>
          <p className="mt-4 max-w-sm text-base leading-7 text-muted-foreground">
            Bring your cloud storage together and keep your digital workspace in order.
          </p>
        </div>
        <p className="relative text-xs text-muted-foreground">
          Secure access to your connected storage.
        </p>
      </section>

      <section className="relative flex items-center justify-center px-6 py-20">
        <div className="absolute top-6 right-6">
          <ThemeSelect t={t} />
        </div>
        <div className="w-full max-w-sm">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <img src={heroImage} alt="" className="size-10 object-contain" />
            <span className="text-lg font-semibold">CloudHub</span>
          </div>
          <div className="mb-8">
            <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-brand-surface text-brand-surface-foreground">
              <LockKeyhole className="size-5" />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight">{t('welcomeBack')}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t('signInDescription')}</p>
          </div>

          {error && (
            <Alert variant="destructive" className="mb-5">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button asChild className="h-11 w-full">
            <a href="/api/auth/oidc/google">
              <Cloud className="size-4" />
              {t('signInWithGoogle')}
            </a>
          </Button>
        </div>
      </section>
    </main>
  )
}
