import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { ApiError } from '@/lib/api';
import { AuthProvider } from '@/lib/auth';
import { ThemeProvider, useTheme } from '@/lib/theme';
import { ConfirmProvider } from '@/components/common/ConfirmDialog';
import { TooltipProvider } from '@/components/ui/tooltip';
import { router } from '@/app/router';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      // Retry network/5xx errors (BUSINESS-RULES #16), never 4xx.
      retry: (count, e) => !(e instanceof ApiError && e.status >= 400 && e.status < 500) && count < 3,
      retryDelay: (n) => Math.min(1000 * 2 ** n, 8000),
    },
    mutations: { retry: false },
  },
  // Any conflict means our cached copy is stale: refetch everything visible.
  mutationCache: new MutationCache({
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'VERSION_CONFLICT') void queryClient.invalidateQueries();
    },
  }),
});

function ThemedToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      theme={theme}
      richColors
      closeButton
      position="top-right"
      offset={16}
      mobileOffset={12}
      toastOptions={{ className: 'font-sans !rounded-xl !text-[12.5px] !shadow-pop' }}
    />
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <ConfirmProvider>
              <RouterProvider router={router} />
              <ThemedToaster />
            </ConfirmProvider>
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
