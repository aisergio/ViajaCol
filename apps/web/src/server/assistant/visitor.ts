import 'server-only';
import { createHmac } from 'node:crypto';

/**
 * Identificador anónimo del visitante para los límites (spec 012, FR-017; research D-07): HMAC de la IP con una
 * sal que cambia cada día (derivada del secreto de sesión). No se guarda la IP ni se crean cookies, y el mismo
 * visitante no se puede seguir de un día a otro.
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || headers.get('cf-connecting-ip')?.trim() || 'desconocida';
}

export function dailySalt(secret: string, now: Date): string {
  const day = now.toISOString().slice(0, 10);
  return createHmac('sha256', secret).update(`asistente:${day}`).digest('hex');
}

export function visitorId(headers: Headers, secret: string, now: Date = new Date()): string {
  return createHmac('sha256', dailySalt(secret, now))
    .update(clientIp(headers))
    .digest('hex')
    .slice(0, 32);
}
