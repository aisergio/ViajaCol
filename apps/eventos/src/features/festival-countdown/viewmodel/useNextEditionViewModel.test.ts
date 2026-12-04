import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { type ReactNode, createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNextEditionViewModel } from './useNextEditionViewModel';

const body = {
  coverageEnd: '2027-12-31',
  editions: [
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

function render(festival: string, respond: () => Response = () => Response.json(body)) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(() => Promise.resolve(respond())),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  return renderHook(() => useNextEditionViewModel(festival), { wrapper });
}

describe('useNextEditionViewModel', () => {
  beforeEach(() => {
    // 29 de noviembre de 2026, 10:00 en Colombia.
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-29T15:00:00Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('da la próxima edición con los días que faltan', async () => {
    const { result } = render('carnaval-de-barranquilla');
    expect(result.current.status).toBe('pending');

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current).toMatchObject({
      edition: { start: '2027-02-06' },
      countdown: { kind: 'days', count: 69 },
    });
  });

  it('sin próxima edición no hay nada que mostrar', async () => {
    const { result } = render('feria-de-cali');
    await waitFor(() => expect(result.current.status).toBe('none'));
  });

  it('si la API falla, tampoco', async () => {
    const { result } = render(
      'carnaval-de-barranquilla',
      () => new Response('{}', { status: 503 }),
    );
    await waitFor(() => expect(result.current.status).toBe('none'), { timeout: 4000 });
  });
});
