import { describe, expect, it } from 'vitest';
import { ME_API, meResponseSchema } from './cuenta';

describe('contrato cuenta v1', () => {
  it('expone el nombre para la cabecera', () => {
    expect(ME_API).toBe('/api/cuenta/yo');
    expect(meResponseSchema.parse({ name: 'Ana' })).toEqual({ name: 'Ana' });
    expect(meResponseSchema.safeParse({ name: '' }).success).toBe(false);
  });
});
