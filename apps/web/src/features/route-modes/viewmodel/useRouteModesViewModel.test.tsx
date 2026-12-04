import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useRouteModesViewModel } from './useRouteModesViewModel';

const webRoutes = [
  {
    route: '/[locale]',
    kind: 'page',
    mode: 'static',
    revalidate: null,
    prerendered: 2,
    firstLoadJs: 600982,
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
const eventosRoutes = [
  {
    route: '/[locale]/calendario',
    kind: 'page',
    mode: 'isr',
    revalidate: 3600,
    prerendered: 2,
    firstLoadJs: 1,
  },
];

/** Cada zona publica las rutas de su build en su propia ruta (spec 014, contracts/api-eventos.md). */
function zonesFetch({ eventos = 200 }: { eventos?: number } = {}) {
  return vi.fn((url: string) => {
    if (url === '/ViajaCol/api/rutas')
      return Promise.resolve(Response.json({ version: 'abc1234', zone: 'web', routes: webRoutes }));
    if (url === '/ViajaCol/api/eventos/rutas')
      return Promise.resolve(
        eventos === 200
          ? Response.json({ version: 'def5678', zone: 'eventos', routes: eventosRoutes })
          : new Response(null, { status: eventos }),
      );
    return Promise.resolve(new Response(null, { status: 404 }));
  });
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useRouteModesViewModel', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('combina las rutas de todas las zonas, con su zona, agrupadas por tipo', async () => {
    vi.stubGlobal('fetch', zonesFetch());
    const { result } = renderHook(() => useRouteModesViewModel({ enabled: true }), { wrapper });
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(fetch).toHaveBeenCalledWith('/ViajaCol/api/rutas', expect.anything());
    expect(fetch).toHaveBeenCalledWith('/ViajaCol/api/eventos/rutas', expect.anything());
    expect(result.current.versions).toEqual([
      { zone: 'web', version: 'abc1234' },
      { zone: 'eventos', version: 'def5678' },
    ]);
    expect(result.current.groups.map((group) => [group.kind, group.routes.length])).toEqual([
      ['page', 2],
      ['intercepted', 1],
      ['handler', 1],
    ]);
    const calendar = result.current.groups[0]?.routes.find(
      (row) => row.route === '/[locale]/calendario',
    );
    expect(calendar?.zone).toBe('eventos');
    expect(result.current.counts).toEqual({ static: 2, isr: 1, dynamic: 1 });
    expect(result.current.missing).toEqual([]);
  });

  it('si una zona no responde, muestra las demás y dice cuál falta', async () => {
    vi.stubGlobal('fetch', zonesFetch({ eventos: 503 }));
    const { result } = renderHook(() => useRouteModesViewModel({ enabled: true }), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.missing).toEqual(['eventos']);
    expect(result.current.versions).toEqual([{ zone: 'web', version: 'abc1234' }]);
    expect(
      result.current.groups.flatMap((group) => group.routes).every((row) => row.zone === 'web'),
    ).toBe(true);
  });

  it('no pide nada mientras la tabla está lejos de la pantalla', () => {
    vi.stubGlobal('fetch', vi.fn());
    const { result } = renderHook(() => useRouteModesViewModel({ enabled: false }), { wrapper });
    expect(result.current.status).toBe('idle');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('si ninguna zona responde, informa el error', async () => {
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
