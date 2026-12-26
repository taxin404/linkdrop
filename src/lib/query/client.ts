import { QueryClient } from '@tanstack/react-query';
import { isApiError, isAbortError } from '@/lib/api/errors';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 10 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (isAbortError(error)) return false;
          if (isApiError(error)) {
            if (
              error.kind === 'unauthorized' ||
              error.kind === 'forbidden' ||
              error.kind === 'not_found' ||
              error.kind === 'validation' ||
              error.kind === 'conflict' ||
              error.kind === 'invalid_response' ||
              error.kind === 'rate_limited'
            ) {
              return false;
            }
          }
          return failureCount < 1;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}
