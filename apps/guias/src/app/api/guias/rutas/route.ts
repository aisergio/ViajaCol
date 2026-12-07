import { handleRoutesGet } from '@viajacol/shell/server/route-modes/handler';

/**
 * Modos de renderizado del build de la zona guías (spec 011; spec 015). Se lee en cada petición que llega
 * a la función, nunca en el build; CloudFront la guarda hasta la próxima publicación de la zona.
 */
export const dynamic = 'force-dynamic';

export function GET() {
  return handleRoutesGet();
}
