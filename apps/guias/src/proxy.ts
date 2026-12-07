import createMiddleware from 'next-intl/middleware';
import { routing } from '@viajacol/shell/i18n/routing';

/**
 * Proxy de la zona guías (spec 015): solo resuelve el idioma desde la ruta, igual que web y eventos
 * (español sin prefijo y `/en` para inglés). Las guías son públicas: no hay sesión que revisar aquí.
 */
export default createMiddleware(routing);

export const config = {
  // Con basePath la raíz se declara aparte; el resto: todas las rutas excepto la API, los recursos
  // internos de Next y los archivos con extensión.
  matcher: ['/', '/((?!api|_next|_vercel|guias-static|.*\\..*).*)'],
};
