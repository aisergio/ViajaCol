import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { type ReactNode, createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditionsResponse } from '@viajacol/contracts/fiestas';
import type { CalendarFestival } from '../model/calendar';
import { editionsQuery } from '../model/editionsQuery';
import { type CalendarFilters, NO_FILTERS } from '../model/filters';
import { useFestivalCalendarViewModel } from './useFestivalCalendarViewModel';

const festivals: CalendarFestival[] = [
  {
    slug: 'carnaval-de-barranquilla',
    name: 'Carnaval de Barranquilla',
    region: 'caribe',
    regionName: 'Caribe',
    place: 'Barranquilla',
    unesco: true,
  },
  {
    slug: 'feria-de-cali',
    name: 'Feria de Cali',
    region: 'pacifica',
    regionName: 'Pacífica',
    place: 'Cali',
    unesco: false,
  },
];

const body: EditionsResponse = {
  coverageEnd: '2027-12-31',
  editions: [
    {
      festival: 'feria-de-cali',
      start: '2026-12-25',
      end: '2026-12-30',
      status: 'confirmed',
      source: 'https://example.org/cali',
      note: null,
    },
    {
      festival: 'carnaval-de-barranquilla',
      start: '2027-02-06',
      end: '2027-02-09',
      status: 'confirmed',
      source: 'https://example.org/carnaval',
      note: null,
    },
  ],
};

const NOW = new Date('2026-11-29T15:00:00Z').getTime();
const HOUR_MS = 60 * 60 * 1000;

/** La consulta reintenta una vez tras un segundo (`editionsQuery`), así que el error tarda un poco. */
const AFTER_RETRY = { timeout: 4000 };

function setup({
  filters = NO_FILTERS,
  serverToday = '2026-11-29',
  hydratedAt,
  respond = () => Response.json(body),
}: {
  filters?: CalendarFilters;
  serverToday?: string;
  /** Si viene, las ediciones llegan hidratadas desde el servidor con esa fecha. */
  hydratedAt?: number;
  respond?: () => Response;
} = {}) {
  const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(respond()));
  vi.stubGlobal('fetch', fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (hydratedAt !== undefined) {
    client.setQueryData(editionsQuery.queryKey, body, { updatedAt: hydratedAt });
  }
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  const hook = renderHook(() => useFestivalCalendarViewModel(festivals, { filters, serverToday }), {
    wrapper,
  });
  return { ...hook, fetchMock };
}

describe('useFestivalCalendarViewModel', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('con las ediciones del servidor dibuja de inmediato y no las pide mientras sean frescas', async () => {
    const { result, fetchMock } = setup({ hydratedAt: NOW - 10 * 60 * 1000 });

    expect(result.current.phase).toBe('ready');
    expect(result.current.calendar?.next?.festival.slug).toBe('feria-de-cali');
    await act(() => Promise.resolve());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('si las del servidor tienen más de una hora las refresca, y si eso falla sigue mostrándolas', async () => {
    const { result, fetchMock } = setup({
      hydratedAt: NOW - 2 * HOUR_MS,
      respond: () => new Response('{}', { status: 503 }),
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2), AFTER_RETRY);
    expect(result.current.phase).toBe('ready');
    expect(result.current.calendar?.count).toBe(2);
  });

  it('sin ediciones del servidor las pide a la API con la base del sitio', async () => {
    const { result, fetchMock } = setup();
    expect(result.current.phase).toBe('loading');

    await waitFor(() => expect(result.current.phase).toBe('ready'));
    expect(fetchMock).toHaveBeenCalledWith('/ViajaCol/api/fiestas', expect.anything());
    expect(result.current.calendar?.next?.festival.slug).toBe('feria-de-cali');
  });

  it('aplica los filtros que avisan los controles', () => {
    const { result } = setup({
      hydratedAt: NOW,
      filters: { month: null, region: 'caribe', unesco: true },
    });

    expect(result.current.hasFilters).toBe(true);
    expect(result.current.calendar?.months.map((month) => month.key)).toEqual(['2027-02']);
  });

  it('con la hora del navegador la ventana empieza en el mes de hoy, aunque el servidor dibujara otro día', async () => {
    const { result } = setup({ hydratedAt: NOW, serverToday: '2026-10-31' });

    await waitFor(() => expect(result.current.now).not.toBeNull());
    expect(result.current.monthOptions[0]).toEqual({ key: '2026-11', year: 2026, month: 11 });
    expect(result.current.calendar?.months[0]?.key).toBe('2026-11');
  });

  it('si la API falla sin ediciones muestra el error y reintenta a pedido', async () => {
    const { result, fetchMock } = setup({ respond: () => new Response('{}', { status: 503 }) });
    await waitFor(() => expect(result.current.phase).toBe('error'), AFTER_RETRY);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockImplementation(() => Promise.resolve(Response.json(body)));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.phase).toBe('ready'));
  });

  it('una respuesta que no cumple el esquema cuenta como error', async () => {
    const { result } = setup({ respond: () => Response.json({ editions: [{ festival: 1 }] }) });
    await waitFor(() => expect(result.current.phase).toBe('error'), AFTER_RETRY);
  });
});
