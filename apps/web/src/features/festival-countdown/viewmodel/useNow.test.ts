import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNow } from './useNow';

const START = Date.parse('2026-12-01T15:00:00Z');

describe('useNow', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: START });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('da la hora al montar y la actualiza cada minuto', () => {
    const { result, unmount } = renderHook(() => useNow());
    expect(result.current).toBe(START);

    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe(START + 60_000);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('las islas comparten un solo intervalo, que se apaga con la última', () => {
    const first = renderHook(() => useNow());
    const second = renderHook(() => useNow());
    expect(vi.getTimerCount()).toBe(1);

    first.unmount();
    expect(vi.getTimerCount()).toBe(1);
    second.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
