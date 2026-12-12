import { Cloud } from 'lucide-react'

export function ProviderLogo({ provider }: { provider: string }) {
  switch (provider.toLowerCase()) {
    case 'google':
      return (
        <svg aria-hidden="true" viewBox="0 0 48 48" className="size-7">
          <path fill="#34A853" d="M16 4h16L9 44 1 30z" />
          <path fill="#4285F4" d="M9 44l8-14h30l-8 14z" />
          <path fill="#FBBC04" d="M16 4h16l15 26H31z" />
          <path fill="#188038" d="M16 4h16l-8 14z" />
          <path fill="#1967D2" d="M1 30h16L9 44z" />
          <path fill="#EA4335" d="M31 30h16l-8 14z" />
        </svg>
      )
    case 'dropbox':
      return (
        <svg aria-hidden="true" viewBox="0 0 40 36" className="size-7" fill="#0061FF">
          <path d="m10 1 10 6.4-10 6.4L0 7.4zm20 0 10 6.4-10 6.4-10-6.4zM10 13.8l10 6.4-10 6.4-10-6.4zm20 0 10 6.4-10 6.4-10-6.4zm-10 9 10 6.4-10 6.4-10-6.4z" />
        </svg>
      )
    case 'onedrive':
      return (
        <svg aria-hidden="true" viewBox="0 0 32 32" className="size-7">
          <path fill="#0364B8" d="M12.2 11.6 17.6 15l8.9-2.6a10 10 0 0 0-18-3z" />
          <path fill="#0078D4" d="M12.2 11.6A8 8 0 0 0 0 18.4c0 2.2.9 4.2 2.3 5.6l15.3-9z" />
          <path fill="#1490DF" d="M26.5 12.4a7.5 7.5 0 0 0-4.1.2L17.6 15l12.8 9a7.2 7.2 0 0 0-3.9-11.6z" />
          <path fill="#28A8EA" d="m2.3 24 15.3-9 12.8 9a7.2 7.2 0 0 1-5.5 2.5H8A8 8 0 0 1 2.3 24z" />
        </svg>
      )
    default:
      return <Cloud aria-hidden="true" className="size-6" />
  }
}
