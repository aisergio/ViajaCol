import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { type UrlUpdateEvent, withNuqsTestingAdapter } from 'nuqs/adapters/testing';
import { type ReactNode, createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CalendarFestival } from '../model/calendar';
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

const body = {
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

/** La consulta reintenta una vez tras un segundo (`editionsQuery`), así que el error tarda un poco. */
const AFTER_RETRY = { timeout: 4000 };

function setup(searchParams = '', respond: () => Response = () => Response.json(body)) {
  const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(respond()));
  vi.stubGlobal('fetch', fetchMock);
  const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Nuqs = withNuqsTestingAdapter({ searchParams, onUrlUpdate, hasMemory: true });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, createElement(Nuqs, null, children));
  const hook = renderHook(() => useFestivalCalendarViewModel(festivals), { wrapper });
  return { ...hook, fetchMock, onUrlUpdate };
}

describe('useFestivalCalendarViewModel', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-29T15:00:00Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('carga las ediciones de la API con la base del sitio y arma el calendario', async () => {
    const { result, fetchMock } = setup();
    expect(result.current.phase).toBe('loading');

    await waitFor(() => expect(result.current.phase).toBe('ready'));
    expect(fetchMock).toHaveBeenCalledWith('/ViajaCol/api/fiestas', expect.anything());
    expect(result.current.calendar?.next?.festival.slug).toBe('feria-de-cali');
    expect(result.current.monthOptions[0]).toEqual({ key: '2026-11', year: 2026, month: 11 });
  });

  it('lee los filtros de la URL e ignora los inválidos', async () => {
    const { result } = setup('?region=caribe&mes=99&unesco=true');
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    expect(result.current.filters).toEqual({ month: null, region: 'caribe', unesco: true });
    expect(result.current.calendar?.months.map((month) => month.key)).toEqual(['2027-02']);
  });

  it('cada filtro agrega una entrada al historial; quitar los filtros limpia la URL', async () => {
    const { result, onUrlUpdate } = setup();
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    act(() => result.current.setRegion('pacifica'));
    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    const update = onUrlUpdate.mock.calls.at(-1)![0];
    expect(update.queryString).toBe('?region=pacifica');
    expect(update.options.history).toBe('push');

    act(() => result.current.setUnesco(false));
    act(() => result.current.clear());
    await waitFor(() => expect(onUrlUpdate.mock.calls.at(-1)![0].queryString).toBe(''));
  });

  it('si la API falla muestra el error y reintenta a pedido', async () => {
    const { result, fetchMock } = setup('', () => new Response('{}', { status: 503 }));
    await waitFor(() => expect(result.current.phase).toBe('error'), AFTER_RETRY);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockImplementation(() => Promise.resolve(Response.json(body)));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.phase).toBe('ready'));
  });

  it('una respuesta que no cumple el esquema cuenta como error', async () => {
    const { result } = setup('', () => Response.json({ editions: [{ festival: 1 }] }));
    await waitFor(() => expect(result.current.phase).toBe('error'), AFTER_RETRY);
  });
});
