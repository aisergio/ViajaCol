import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { NEWS_SEEN_KEY, useNewsSeenStore } from '../model/newsSeen';
import { useNewsBadgeViewModel, useNewsViewModel } from './useNewsViewModel';

const dates = ['2026-11-26', '2026-11-25', '2026-11-24', '2026-07-01'];

describe('useNewsViewModel (spec 010, US4)', () => {
  beforeEach(() => {
    localStorage.clear();
    useNewsSeenStore.setState({ previous: null, ready: false });
  });

  it('cuenta y marca las novedades desde la última visita, y registra la visita', async () => {
    localStorage.setItem(NEWS_SEEN_KEY, '2026-11-24');

    const notice = renderHook(() => useNewsViewModel(dates));
    const fresh = renderHook(() => useNewsBadgeViewModel('2026-11-26'));
    const old = renderHook(() => useNewsBadgeViewModel('2026-11-24'));

    await waitFor(() => expect(notice.result.current.count).toBe(2));
    expect(fresh.result.current).toBe(true);
    expect(old.result.current).toBe(false);
    expect(localStorage.getItem(NEWS_SEEN_KEY)).toBe('2026-11-26');
  });

  it('en la primera visita no marca nada', async () => {
    const notice = renderHook(() => useNewsViewModel(dates));
    const badge = renderHook(() => useNewsBadgeViewModel('2026-11-26'));

    await waitFor(() => expect(useNewsSeenStore.getState().ready).toBe(true));
    expect(notice.result.current.count).toBe(0);
    expect(badge.result.current).toBe(false);
    expect(localStorage.getItem(NEWS_SEEN_KEY)).toBe('2026-11-26');
  });
});
