import { handleRumPost } from '@viajacol/shell/server/rum/handler';

/**
 * RUM de la zona guías (spec 011; spec 014, contracts/rum.md; spec 015). El manejador es el del shell
 * compartido: cada zona lo monta en su propia ruta y escribe sus métricas con la dimensión Zone de su zona.
 */
export const dynamic = 'force-dynamic';

export function POST(request: Request) {
  return handleRumPost(request);
}
