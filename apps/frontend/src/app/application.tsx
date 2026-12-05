import { StrictMode } from 'react'
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TooltipProvider } from '@cloudhub/ui'
import { RouterProvider } from '@tanstack/react-router'
import { router } from './router/routes'

export function Application({ queryClient }: { queryClient: QueryClient }) {
  return (
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <RouterProvider router={router} />
        </TooltipProvider>
      </QueryClientProvider>
    </StrictMode>
  )
}
