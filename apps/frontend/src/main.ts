import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient } from '@tanstack/react-query'
import { Application } from './app/application'
import { initializeI18n } from '@/shared/lib/i18n'
import { applyThemePreference, readThemePreference } from '@/shared/lib/theme'
import './index.css'

applyThemePreference(readThemePreference())
await initializeI18n()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

createRoot(document.getElementById('root')!).render(createElement(Application, { queryClient }))
