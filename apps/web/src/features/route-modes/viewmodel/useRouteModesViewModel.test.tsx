import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useRouteModesViewModel } from './useRouteModesViewModel';

const routes = [
  {
    route: '/[locale]',
    kind: 'page',
    mode: 'static',
    revalidate: null,
    prerendered: 2,
    firstLoadJs: 600982,
  },
  {
    route: '/[locale]/calendario',
    kind: 'page',
    mode: 'isr',
    revalidate: 3600,
    prerendered: 2,
    firstLoadJs: 1,
  },
  {
    route: '/[locale]/(.)sitios/[slug]',
    kind: 'intercepted',
    mode: 'static',
    revalidate: null,
    prerendered: 60,
    firstLoadJs: 1,
  },
  {
    route: '/api/rum',
    kind: 'handler',
    mode: 'dynamic',
    revalidate: null,
    prerendered: 0,
    firstLoadJs: null,
  },
];

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useRouteModesViewModel', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('agrupa las rutas por tipo y cuenta los modos', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ version: 'abc1234', routes }))),
    );
    const { result } = renderHook(() => useRouteModesViewModel({ enabled: true }), { wrapper });
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(fetch).toHaveBeenCalledWith('/ViajaCol/api/rutas', expect.anything());
    expect(result.current.version).toBe('abc1234');
    expect(result.current.groups.map((group) => [group.kind, group.routes.length])).toEqual([
      ['page', 2],
      ['intercepted', 1],
      ['handler', 1],
    ]);
    expect(result.current.counts).toEqual({ static: 2, isr: 1, dynamic: 1 });
  });

  it('no pide nada mientras la tabla está lejos de la pantalla', () => {
    vi.stubGlobal('fetch', vi.fn());
    const { result } = renderHook(() => useRouteModesViewModel({ enabled: false }), { wrapper });
    expect(result.current.status).toBe('idle');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('si la API falla, informa el error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(null, { status: 503 }))),
    );
    const { result } = renderHook(() => useRouteModesViewModel({ enabled: true }), { wrapper });
    // La consulta reintenta una vez antes de dar el error.
    await waitFor(() => expect(result.current.status).toBe('error'), { timeout: 4000 });
    expect(result.current.groups).toEqual([]);
  });
});
