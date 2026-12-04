import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { type ReactNode, createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditionsResponse } from '@viajacol/contracts/fiestas';
import { useAccountStore } from '@viajacol/shell/features/account/model/accountStore';
import { useDraftStore } from '@viajacol/catalog/features/trip-draft/model/draftStore';
import { usePersonalHomeViewModel } from './usePersonalHomeViewModel';

// 30 de noviembre de 2026, 10:00 en Colombia.
const NOW = new Date('2026-11-30T15:00:00Z').getTime();
vi.mock('@viajacol/shell/features/countdown/viewmodel/useNow', () => ({ useNow: () => NOW }));

const summary = {
  tripId: 'v1',
  name: 'Caribe en diciembre',
  startDate: '2026-12-20',
  endDate: '2026-12-27',
  travelers: 2,
  itemCount: 3,
  kinds: { sitio: 2, fiesta: 1, plato: 0, experiencia: 0, nota: 0 },
};
const editions: EditionsResponse = {
  coverageEnd: '2027-12-31',
  editions: [
    {
      festival: 'feria-de-cali',
      start: '2026-12-25',
      end: '2026-12-30',
      status: 'confirmed',
      source: 'https://example.org/feria',
      note: null,
    },
  ],
};
const names = { 'feria-de-cali': { name: 'Feria de Cali', place: 'Cali' } };

type Routes = Record<string, { status?: number; body: unknown }>;
function stubApi(routes: Routes) {
  const fetchMock = vi.fn((url: string) => {
    const match = Object.entries(routes).find(([path]) => url.endsWith(path));
    if (!match) return Promise.reject(new Error(`sin ruta: ${url}`));
    const [, { status = 200, body }] = match;
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function render(mode: 'session' | 'draft') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  return renderHook(() => usePersonalHomeViewModel({ mode, festivalNames: names }), { wrapper });
}

describe('usePersonalHomeViewModel (spec 010)', () => {
  beforeEach(() => {
    useDraftStore.setState({ items: [] });
    useAccountStore.setState({ status: 'anonymous', name: '' });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('con sesión: el próximo viaje con cuenta regresiva y sus fiestas (US1, US2)', async () => {
    useAccountStore.setState({ status: 'signed-in', name: 'Ana' });
    stubApi({
      '/api/mi-viaje/proximo': { body: { trip: summary, more: 2 } },
      '/api/fiestas': { body: editions },
    });

    const { result } = render('session');
    expect(result.current.tripCard).toEqual({ status: 'loading' });
    expect(result.current.festivals).toEqual({ status: 'loading' });

    await waitFor(() => expect(result.current.tripCard.status).toBe('trip'));
    expect(result.current.tripCard).toEqual({
      status: 'trip',
      trip: summary,
      days: 8,
      more: 2,
      countdown: { kind: 'days', count: 20 },
      greeting: 'Ana',
    });
    await waitFor(() => expect(result.current.festivals.status).toBe('list'));
    expect(result.current.festivals).toEqual({
      status: 'list',
      total: 1,
      month: 12,
      dates: { startDate: '2026-12-20', endDate: '2026-12-27' },
      festivals: [
        {
          slug: 'feria-de-cali',
          name: 'Feria de Cali',
          place: 'Cali',
          start: '2026-12-25',
          end: '2026-12-30',
          estimated: false,
          day: 5,
          countdown: { kind: 'days', count: 25 },
        },
      ],
    });
  });

  it('con sesión y sin viajes próximos: no pide las ediciones (US1, escenario 4)', async () => {
    const fetchMock = stubApi({ '/api/mi-viaje/proximo': { body: { trip: null, more: 0 } } });

    const { result } = render('session');

    await waitFor(() => expect(result.current.tripCard).toEqual({ status: 'no-trips' }));
    expect(result.current.festivals).toEqual({ status: 'no-dates' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sesión vencida (401): muestra el borrador local', async () => {
    useDraftStore.setState({ items: [{ kind: 'plato', slug: 'ajiaco', title: 'Ajiaco' }] });
    stubApi({ '/api/mi-viaje/proximo': { status: 401, body: { error: 'sin-sesion' } } });

    const { result } = render('session');

    await waitFor(() => expect(result.current.tripCard.status).toBe('draft'));
    expect(result.current.festivals).toEqual({ status: 'no-dates' });
  });

  it('si la API del viaje falla, lo dice sin tocar las fiestas (US1, escenario 5)', async () => {
    stubApi({ '/api/mi-viaje/proximo': { status: 503, body: { error: 'no-disponible' } } });

    const { result } = render('session');

    // Las consultas reintentan una vez (1 s) antes de dar el error.
    await waitFor(() => expect(result.current.tripCard).toEqual({ status: 'error' }), {
      timeout: 4000,
    });
    expect(result.current.festivals).toEqual({ status: 'no-dates' });
  });

  it('sin sesión: el borrador por categoría, sin peticiones (US3)', () => {
    const fetchMock = stubApi({});
    useDraftStore.setState({
      items: [
        { kind: 'sitio', slug: 'monserrate', title: 'Monserrate' },
        { kind: 'sitio', slug: 'guatape', title: 'Guatapé' },
        { kind: 'fiesta', slug: 'feria-de-cali', title: 'Feria de Cali' },
      ],
    });

    const { result } = render('draft');

    expect(result.current.tripCard).toEqual({
      status: 'draft',
      count: 3,
      kinds: { sitio: 2, fiesta: 1, plato: 0, experiencia: 0, nota: 0 },
    });
    expect(result.current.festivals).toEqual({ status: 'no-dates' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sin sesión y con el borrador vacío: la invitación', () => {
    stubApi({});
    const { result } = render('draft');
    expect(result.current.tripCard).toEqual({ status: 'empty' });
  });

  it('sin fiestas en las fechas o con las ediciones caídas (US2, escenarios 3 y 5)', async () => {
    stubApi({
      '/api/mi-viaje/proximo': {
        body: { trip: { ...summary, startDate: '2027-03-01', endDate: '2027-03-03' }, more: 0 },
      },
      '/api/fiestas': { body: editions },
    });
    const none = render('session');
    await waitFor(() =>
      expect(none.result.current.festivals).toEqual({ status: 'none', month: 3 }),
    );

    stubApi({
      '/api/mi-viaje/proximo': { body: { trip: summary, more: 0 } },
      '/api/fiestas': { status: 503, body: { error: 'unavailable' } },
    });
    const failed = render('session');
    await waitFor(() => expect(failed.result.current.festivals).toEqual({ status: 'error' }), {
      timeout: 4000,
    });
  });
});
