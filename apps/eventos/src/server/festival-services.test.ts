// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const scanAll = vi.fn();
vi.mock('@/server/infrastructure/dynamodb/festival-editions-repository', () => ({
  createDynamoFestivalEditionsRepository: () => ({ scanAll }),
}));

const { loadCalendarEditions, resetFestivalServices } = await import('./festival-services');

const row = {
  festival: 'feria-de-cali',
  start: '2026-12-25',
  end: '2026-12-30',
  status: 'confirmed',
  source: 'https://example.org/feria',
};

/** Las 26 ediciones de `infra/live/seeds/festival-editions.json`. */
const SEED_EDITIONS = 26;

describe('loadCalendarEditions', () => {
  beforeEach(() => {
    vi.stubEnv('EVENTS_TABLE', 'viajacol-events');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    scanAll.mockReset();
    resetFestivalServices();
  });

  it('lee la tabla en cada llamada: la página ya se regenera cada hora', async () => {
    scanAll.mockResolvedValue([row]);

    await expect(loadCalendarEditions()).resolves.toEqual({
      coverageEnd: '2026-12-31',
      editions: [{ ...row, note: null }],
    });
    await loadCalendarEditions();
    expect(scanAll).toHaveBeenCalledTimes(2);
  });

  it('si la tabla falla usa la semilla y registra solo el nombre del error', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    scanAll.mockRejectedValue(Object.assign(new Error('secreto'), { name: 'ThrottlingException' }));

    const result = await loadCalendarEditions();

    expect(result.editions).toHaveLength(SEED_EDITIONS);
    expect(result.editions.every((edition) => !('rule' in edition))).toBe(true);
    expect(warn).toHaveBeenCalledWith(
      '[fiestas] el calendario usa la semilla',
      'ThrottlingException',
    );
  });

  it('sin la tabla configurada (el build del CI) usa la semilla sin avisar', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('EVENTS_TABLE', '');

    const result = await loadCalendarEditions();

    expect(result.editions).toHaveLength(SEED_EDITIONS);
    expect(result.coverageEnd).toBe('2027-12-31');
    expect(scanAll).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
});
