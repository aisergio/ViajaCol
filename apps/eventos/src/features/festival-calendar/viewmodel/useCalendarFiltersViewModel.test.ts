import { act, renderHook, waitFor } from '@testing-library/react';
import { type UrlUpdateEvent, withNuqsTestingAdapter } from 'nuqs/adapters/testing';
import { describe, expect, it, vi } from 'vitest';
import { useCalendarFiltersViewModel } from './useCalendarFiltersViewModel';

function setup(searchParams = '') {
  const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
  const wrapper = withNuqsTestingAdapter({ searchParams, onUrlUpdate, hasMemory: true });
  const hook = renderHook(() => useCalendarFiltersViewModel(), { wrapper });
  return { ...hook, onUrlUpdate };
}

const lastQuery = (onUrlUpdate: ReturnType<typeof setup>['onUrlUpdate']) =>
  onUrlUpdate.mock.calls.at(-1)![0].queryString;

describe('useCalendarFiltersViewModel', () => {
  it('lee los filtros de la URL e ignora los inválidos', () => {
    const { result } = setup('?region=caribe&mes=99&unesco=true');
    expect(result.current.filters).toEqual({ month: null, region: 'caribe', unesco: true });
  });

  it('cada filtro agrega una entrada al historial; quitar los filtros limpia la URL', async () => {
    const { result, onUrlUpdate } = setup();

    act(() => result.current.setRegion('pacifica'));
    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    expect(lastQuery(onUrlUpdate)).toBe('?region=pacifica');
    expect(onUrlUpdate.mock.calls.at(-1)![0].options.history).toBe('push');

    act(() => result.current.setMonth(2));
    await waitFor(() => expect(lastQuery(onUrlUpdate)).toBe('?region=pacifica&mes=2'));

    act(() => result.current.clear());
    await waitFor(() => expect(lastQuery(onUrlUpdate)).toBe(''));
  });

  it('UNESCO solo va en la URL cuando está marcado', async () => {
    const { result, onUrlUpdate } = setup('?unesco=true');

    act(() => result.current.setUnesco(false));
    await waitFor(() => expect(lastQuery(onUrlUpdate)).toBe(''));
    expect(result.current.filters.unesco).toBe(false);
  });
});
