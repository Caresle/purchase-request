import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { RouterProvider } from 'react-router'
import { isApiError } from '@/api'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useThemeSync } from '@/hooks/useThemeSync'
import { router } from '@/router'
import { useSessionStore } from '@/stores/session'

/** An expired or revoked session anywhere sends the user back to the login page. */
const onError = (e: unknown) => {
  if (isApiError(e) && e.status === 401 && useSessionStore.getState().token) {
    useSessionStore.getState().signOut()
    queryClient.clear()
  }
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: {
      retry: (count, e) => !(isApiError(e) && e.status < 500) && count < 2,
      refetchOnWindowFocus: false,
    },
  },
})

export default function App() {
  useThemeSync()
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <RouterProvider router={router} />
        <Toaster position="bottom-center" />
      </TooltipProvider>
      {/* Dev only: the package renders nothing in production builds. */}
      <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />
    </QueryClientProvider>
  )
}
