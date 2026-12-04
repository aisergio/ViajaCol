// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { FestivalEditionsRepository } from './ports';
import { listEditions } from './use-cases';

const row = (
  festival: string,
  start: string,
  end: string,
  extra: Record<string, unknown> = {},
) => ({
  festival,
  start,
  end,
  status: 'confirmed',
  source: `https://example.org/${festival}`,
  ...extra,
});

const repo = (rows: unknown[]): FestivalEditionsRepository => ({
  scanAll: vi.fn().mockResolvedValue(rows),
});

describe('listEditions', () => {
  it('ordena por inicio y luego por fiesta, y calcula la cobertura', async () => {
    const result = await listEditions(
      repo([
        row('feria-de-cali', '2027-12-25', '2027-12-30', {
          status: 'estimated',
          rule: 'Del 25 al 30 de diciembre.',
        }),
        row('feria-de-manizales', '2027-01-02', '2027-01-10'),
        row('carnaval-de-negros-y-blancos', '2027-01-02', '2027-01-07', {
          note: { es: 'Edición del centenario.', en: 'Centennial edition.' },
        }),
      ]),
    );

    expect(result.coverageEnd).toBe('2027-12-31');
    expect(result.editions.map((edition) => edition.festival)).toEqual([
      'carnaval-de-negros-y-blancos',
      'feria-de-manizales',
      'feria-de-cali',
    ]);
  });

  it('no publica la regla y deja la nota en null cuando no hay', async () => {
    const result = await listEditions(
      repo([
        row('feria-de-cali', '2027-12-25', '2027-12-30', {
          status: 'estimated',
          rule: 'Regla fija.',
        }),
      ]),
    );
    expect(result.editions[0]).toEqual({
      festival: 'feria-de-cali',
      start: '2027-12-25',
      end: '2027-12-30',
      status: 'estimated',
      source: 'https://example.org/feria-de-cali',
      note: null,
    });
  });

  it('omite las filas inválidas y avisa con el slug, sin datos de más', async () => {
    const warn = vi.fn();
    const result = await listEditions(
      repo([
        row('feria-de-cali', '2027-12-30', '2027-12-25'),
        { festival: 42 },
        row('feria-de-manizales', '2027-01-02', '2027-01-10'),
      ]),
      warn,
    );

    expect(result.editions.map((edition) => edition.festival)).toEqual(['feria-de-manizales']);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith('[fiestas] edición inválida', 'feria-de-cali');
    expect(warn).toHaveBeenCalledWith('[fiestas] edición inválida', 'desconocida');
  });

  it('una tabla vacía da cobertura null', async () => {
    await expect(listEditions(repo([]))).resolves.toEqual({ coverageEnd: null, editions: [] });
  });

  it('deja pasar el error de la tabla: la API lo convierte en 503', async () => {
    const failing: FestivalEditionsRepository = {
      scanAll: vi.fn().mockRejectedValue(new Error('ResourceNotFoundException')),
    };
    await expect(listEditions(failing)).rejects.toThrow('ResourceNotFoundException');
  });
});

describe('listEditions sin registro propio', () => {
  it('avisa por la consola, solo con el slug', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await listEditions(repo([{ festival: 'feria-de-cali', start: 'mal' }]));
    expect(warn).toHaveBeenCalledWith('[fiestas] edición inválida', 'feria-de-cali');
    warn.mockRestore();
  });
});
