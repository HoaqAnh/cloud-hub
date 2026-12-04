import { Cloud, LockKeyhole } from 'lucide-react'
import { Alert, AlertDescription, Button } from '@cloudhub/ui'
import heroImage from '../../../assets/hero.png'
import type { Translate } from '@cloudhub/i18n'

export function LoginPage({ t, error }: { t: Translate; error?: string }) {
  return (
    <main className="grid min-h-screen bg-[#111019] text-white lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden border-r border-white/10 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_55%_48%,rgba(124,58,237,0.2),transparent_58%)]" />
        <div className="relative flex items-center gap-3">
          <img src={heroImage} alt="" className="size-10 object-contain" />
          <span className="text-lg font-semibold tracking-tight">CloudHub</span>
        </div>
        <div className="relative mx-auto flex max-w-lg flex-col items-center text-center">
          <img
            src={heroImage}
            alt=""
            className="mb-12 w-64 object-contain drop-shadow-[0_24px_70px_rgba(139,92,246,0.18)]"
          />
          <p className="text-sm font-medium uppercase tracking-[0.24em] text-violet-300">
            One space. Every cloud.
          </p>
          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight">
            Your files, beautifully in sync.
          </h1>
          <p className="mt-4 max-w-sm text-base leading-7 text-slate-400">
            Bring your cloud storage together and keep your digital workspace in order.
          </p>
        </div>
        <p className="relative text-xs text-slate-500">Secure access to your connected storage.</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <img src={heroImage} alt="" className="size-10 object-contain" />
            <span className="text-lg font-semibold">CloudHub</span>
          </div>
          <div className="mb-8">
            <div className="mb-5 grid size-12 place-items-center rounded-2xl border border-violet-300/20 bg-violet-500/10 text-violet-300">
              <LockKeyhole className="size-5" />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight">{t('welcomeBack')}</h2>
            <p className="mt-2 text-sm text-slate-400">{t('signInDescription')}</p>
          </div>

          {error && (
            <Alert
              variant="destructive"
              className="mb-5 border-rose-400/20 bg-rose-400/10 text-rose-200"
            >
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button
            asChild
            className="h-11 w-full bg-violet-600 text-white hover:bg-violet-500 focus-visible:ring-violet-400"
          >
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
