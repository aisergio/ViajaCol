import { z } from 'zod';

/**
 * Contrato `cuenta` v1 (spec 006 y spec 014): el nombre para el acceso a la cuenta de la cabecera, que
 * todas las zonas piden a la zona web. Sin sesión, la ruta responde 401 `{ error: 'sin-sesion' }`.
 */
export const ME_API = '/api/cuenta/yo';

export const meResponseSchema = z.object({ name: z.string().min(1).max(100) });
export type MeResponse = z.infer<typeof meResponseSchema>;
