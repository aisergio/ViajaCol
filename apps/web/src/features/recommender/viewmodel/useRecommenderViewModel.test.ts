import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { type ReactNode, createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditionsResponse } from '@viajacol/contracts/fiestas';
import type { ClimateData } from '../model/climateQuery';
import type { RecommenderCatalog } from '../model/recommend';
import {
  type RecommenderState,
  initialRecommenderState,
  recommenderReducer,
  useRecommenderViewModel,
  validStart,
} from './useRecommenderViewModel';

// 30 de noviembre de 2026 en Colombia.
const NOW = new Date('2026-11-30T15:00:00Z').getTime();
vi.mock('@viajacol/shell/features/countdown/viewmodel/useNow', () => ({ useNow: () => NOW }));

const catalog: RecommenderCatalog = {
  places: [
    {
      key: 'sitios/playa-blanca',
      category: 'sitios',
      slug: 'playa-blanca',
      name: 'Playa Blanca',
      region: 'caribe',
      regionName: 'Caribe',
      place: null,
      kind: 'playa',
    },
    {
      key: 'sitios/monserrate',
      category: 'sitios',
      slug: 'monserrate',
      name: 'Monserrate',
      region: 'andina',
      regionName: 'Andina',
      place: null,
      kind: 'cultura',
    },
  ],
  festivals: [],
  dishes: [],
};

const climate: ClimateData = {
  mode: 'forecast',
  from: '2026-12-05',
  to: '2026-12-11',
  source: 'Open-Meteo (CC BY 4.0)',
  places: [
    { key: 'sitios/playa-blanca', max: 31, min: 25, rain: 20, rainyDays: null },
    { key: 'sitios/monserrate', max: 16, min: 6, rain: 70, rainyDays: null },
  ],
};
const editions: EditionsResponse = { coverageEnd: '2027-12-31', editions: [] };

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

function setup(climateStatus = 200) {
  const urls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      urls.push(url);
      if (url.includes('/api/clima/'))
        return climateStatus === 200 ? reply(climate) : reply({ error: 'unavailable' }, 503);
      return reply(editions);
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  const hook = renderHook(() => useRecommenderViewModel(catalog), { wrapper });
  return { ...hook, urls };
}

async function answerAll(result: ReturnType<typeof setup>['result']) {
  act(() => result.current.setStart('2026-12-05'));
  act(() => result.current.next());
  act(() => result.current.setClimate('calido'));
  act(() => result.current.next());
  act(() => result.current.toggleInterest('naturaleza'));
  act(() => result.current.next());
  act(() => result.current.setDays(7));
  act(() => result.current.next());
}

describe('recommenderReducer', () => {
  const at = (over: Partial<RecommenderState>): RecommenderState => ({
    ...initialRecommenderState,
    ...over,
  });

  it('no avanza sin respuesta y marca el error del paso', () => {
    expect(recommenderReducer(at({}), { type: 'next', today: '2026-11-30' })).toMatchObject({
      step: 1,
      error: 'start',
    });
    expect(recommenderReducer(at({ step: 3 }), { type: 'next', today: null }).error).toBe(
      'interests',
    );
  });

  it('avanza paso a paso y del 4 pasa a las sugerencias', () => {
    const state = at({ step: 4, days: 7 });
    expect(recommenderReducer(state, { type: 'next', today: '2026-11-30' }).step).toBe('results');
  });

  it('al volver conserva lo elegido', () => {
    const state = at({ step: 3, start: '2026-12-05', climate: 'frio', interests: ['cultura'] });
    const back = recommenderReducer(state, { type: 'back' });
    expect(back).toMatchObject({ step: 2, climate: 'frio', interests: ['cultura'] });
    expect(recommenderReducer(at({ step: 'results' }), { type: 'back' }).step).toBe(4);
  });

  it('los gustos se marcan y se desmarcan', () => {
    const one = recommenderReducer(at({}), { type: 'interest', value: 'comida' });
    expect(one.interests).toEqual(['comida']);
    expect(recommenderReducer(one, { type: 'interest', value: 'comida' }).interests).toEqual([]);
  });

  it('valida la fecha entre hoy y un año', () => {
    expect(validStart('2026-11-30', '2026-11-30')).toBe(true);
    expect(validStart('2027-11-30', '2026-11-30')).toBe(true);
    expect(validStart('2027-12-01', '2026-11-30')).toBe(false);
    expect(validStart('2026-11-29', '2026-11-30')).toBe(false);
    expect(validStart('2026-12-05', null)).toBe(false);
  });
});

describe('useRecommenderViewModel', () => {
  beforeEach(() => vi.unstubAllGlobals());
  afterEach(() => vi.unstubAllGlobals());

  it('el paso 2 muestra cuántos lugares hay de cada clima en la primera semana', async () => {
    const { result, urls } = setup();
    act(() => result.current.setStart('2026-12-05'));
    act(() => result.current.next());
    expect(result.current.step).toBe(2);
    await waitFor(() => expect(result.current.climate.status).toBe('ready'));
    expect(result.current.climate.counts).toEqual({ calido: 1, templado: 0, frio: 1 });
    expect(urls[0]).toMatch(/\/api\/clima\/2026-12-05\/7$/);
  });

  it('con las cuatro respuestas calcula las sugerencias', async () => {
    const { result, urls } = setup();
    await answerAll(result);
    expect(result.current.step).toBe('results');
    await waitFor(() => expect(result.current.recommendation).not.toBeNull());
    const regions = result.current.recommendation!.regions;
    expect(regions.map((region) => region.region)).toEqual(['caribe', 'andina']);
    expect(urls.some((url) => url.endsWith('/api/fiestas'))).toBe(true);
  });

  it('si el clima no está disponible, igual sugiere y lo dice', async () => {
    const { result } = setup(503);
    await answerAll(result);
    await waitFor(() => expect(result.current.recommendation).not.toBeNull(), { timeout: 4000 });
    expect(result.current.climate.status).toBe('unavailable');
    expect(result.current.recommendation!.regions[0]!.climate).toBeNull();
  });

  it('volver a empezar limpia todo', async () => {
    const { result } = setup();
    await answerAll(result);
    act(() => result.current.restart());
    expect(result.current).toMatchObject({ step: 1, start: '', interests: [], days: null });
  });
});
