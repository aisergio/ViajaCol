'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

let browserClient: QueryClient | undefined;

function makeClient() {
  return new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });
}

/**
 * Un `QueryClient` por pestaña, compartido por todas las islas que lo montan (spec 005, research
 * D-04). En el servidor se crea uno por render para no mezclar datos entre visitantes. Solo lo usan
 * las páginas con estado remoto: las demás no cargan TanStack Query.
 */
function getClient(): QueryClient {
  if (typeof window === 'undefined') return makeClient();
  browserClient ??= makeClient();
  return browserClient;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={getClient()}>{children}</QueryClientProvider>;
}
