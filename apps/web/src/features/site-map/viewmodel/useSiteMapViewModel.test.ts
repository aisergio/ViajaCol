import { act, renderHook, waitFor } from '@testing-library/react';
import { withNuqsTestingAdapter, type UrlUpdateEvent } from 'nuqs/adapters/testing';
import { describe, expect, it, vi } from 'vitest';
import type { MapSite } from '../model/siteMap';
import { useSiteMapViewModel } from './useSiteMapViewModel';

function site(slug: string, region: MapSite['region'], name = slug): MapSite {
  return {
    slug,
    name,
    place: 'Lugar',
    summary: 'Resumen de prueba del sitio.',
    region,
    regionName: region,
    x: 1,
    y: 2,
  };
}

const sites = [
  site('cocora', 'andina', 'Valle de Cocora'),
  site('tayrona', 'caribe', 'Parque Tayrona'),
  site('mompox', 'caribe', 'Santa Cruz de Mompox'),
];

function setup(searchParams = '', webgl = true) {
  const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
  const detectWebGL = vi.fn(() => webgl);
  const hook = renderHook(() => useSiteMapViewModel(sites, { detectWebGL }), {
    wrapper: withNuqsTestingAdapter({ searchParams, onUrlUpdate, hasMemory: true }),
  });
  return { ...hook, onUrlUpdate, detectWebGL };
}

describe('useSiteMapViewModel: filtros compartidos con Sitios (US2)', () => {
  it('lee la región y el texto de la URL y filtra la lista y los marcadores', () => {
    const { result } = setup('?region=caribe&q=parque');
    expect(result.current.filters).toEqual({ region: 'caribe', month: null, query: 'parque' });
    expect(result.current.results.map((item) => item.slug)).toEqual(['tayrona']);
    expect(result.current.pins.find((pin) => pin.slug === 'cocora')?.dimmed).toBe(true);
    expect(result.current.total).toBe(3);
    expect(result.current.hasFilters).toBe(true);
  });

  it('elegir una región la escribe en la URL con una entrada de historial nueva', async () => {
    const { result, onUrlUpdate } = setup();
    act(() => result.current.setRegion('andina'));
    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    const event = onUrlUpdate.mock.calls.at(-1)![0];
    expect(event.queryString).toBe('?region=andina');
    expect(event.options.history).toBe('push');
  });

  it('el enlace a la lista lleva los filtros', () => {
    const { result } = setup('?region=caribe&q=mompox');
    expect(result.current.listHref).toBe('/sitios?region=caribe&q=mompox');
  });

  it('quitar filtros borra región, texto y selección', async () => {
    const { result, onUrlUpdate } = setup('?region=caribe&q=x&sitio=tayrona');
    act(() => result.current.clear());
    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    expect(onUrlUpdate.mock.calls.at(-1)![0].queryString).toBe('');
  });
});

describe('useSiteMapViewModel: selección (US1)', () => {
  it('llega elegido desde la URL', () => {
    const { result } = setup('?sitio=cocora');
    expect(result.current.selected?.slug).toBe('cocora');
    expect(result.current.pins.at(-1)).toMatchObject({ slug: 'cocora', selected: true });
  });

  it('ignora un sitio que no existe', () => {
    const { result } = setup('?sitio=marte');
    expect(result.current.selected).toBeNull();
  });

  it('elegir escribe ?sitio= reemplazando la entrada; elegirlo otra vez lo suelta', async () => {
    const { result, onUrlUpdate } = setup();
    act(() => result.current.select('tayrona'));
    await waitFor(() => expect(result.current.selected?.slug).toBe('tayrona'));
    const event = onUrlUpdate.mock.calls.at(-1)![0];
    expect(event.queryString).toBe('?sitio=tayrona');
    expect(event.options.history).toBe('replace');
    act(() => result.current.select('tayrona'));
    await waitFor(() => expect(result.current.selected).toBeNull());
  });

  it('un filtro que deja por fuera el sitio elegido lo suelta', async () => {
    const { result, onUrlUpdate } = setup('?sitio=cocora');
    act(() => result.current.setRegion('caribe'));
    await waitFor(() => expect(result.current.selected).toBeNull());
    expect(onUrlUpdate.mock.calls.at(-1)![0].queryString).toBe('?region=caribe');
  });

  it('un filtro que conserva el sitio elegido lo mantiene', async () => {
    const { result } = setup('?sitio=tayrona');
    act(() => result.current.setQuery('parque'));
    await waitFor(() => expect(result.current.filters.query).toBe('parque'));
    expect(result.current.selected?.slug).toBe('tayrona');
  });
});

describe('useSiteMapViewModel: vista 3D a pedido (US3)', () => {
  it('empieza en 2D sin preguntar por WebGL', () => {
    const { result, detectWebGL } = setup();
    expect(result.current.view).toBe('2d');
    expect(detectWebGL).not.toHaveBeenCalled();
  });

  it('«Ver en 3D» pasa a cargando y, cuando la escena avisa, a 3D; «Ver en 2D» vuelve', () => {
    const { result } = setup();
    act(() => result.current.show3D());
    expect(result.current.view).toBe('loading');
    act(() => result.current.on3DReady());
    expect(result.current.view).toBe('3d');
    act(() => result.current.show2D());
    expect(result.current.view).toBe('2d');
  });

  it('sin WebGL se queda en 2D con su aviso', () => {
    const { result } = setup('', false);
    act(() => result.current.show3D());
    expect(result.current.view).toBe('unsupported');
  });

  it('si la escena falla, vuelve al póster con el aviso de error', () => {
    const { result } = setup();
    act(() => result.current.show3D());
    act(() => result.current.on3DError());
    expect(result.current.view).toBe('error');
  });

  it('un departamento elegido en 3D alterna su región', async () => {
    const { result } = setup();
    act(() => result.current.toggleRegion('caribe'));
    await waitFor(() => expect(result.current.filters.region).toBe('caribe'));
    act(() => result.current.toggleRegion('caribe'));
    await waitFor(() => expect(result.current.filters.region).toBeNull());
  });
});
