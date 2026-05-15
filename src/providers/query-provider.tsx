import { PropsWithChildren } from 'react';

import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';

import { queryClient, queryPersister } from '@/src/lib/query-client';

export function QueryProvider({ children }: PropsWithChildren) {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: queryPersister,
        maxAge: 1000 * 60 * 60 * 24,
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
