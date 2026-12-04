import { StrictMode } from 'react'
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TooltipProvider } from '@cloudhub/ui'
import App from '../App'

export function Application({ queryClient }: { queryClient: QueryClient }) {
  return (
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <App />
        </TooltipProvider>
      </QueryClientProvider>
    </StrictMode>
  )
}
