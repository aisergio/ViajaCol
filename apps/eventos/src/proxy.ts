import createMiddleware from 'next-intl/middleware';
import { routing } from '@viajacol/shell/i18n/routing';

/**
 * Proxy de la zona eventos (spec 014): solo resuelve el idioma desde la ruta, igual que en web (español
 * sin prefijo y `/en` para inglés). Las páginas de eventos son públicas: no hay sesión que revisar aquí.
 */
export default createMiddleware(routing);

export const config = {
  // Con basePath la raíz se declara aparte; el resto: todas las rutas excepto la API, los recursos
  // internos de Next y los archivos con extensión.
  matcher: ['/', '/((?!api|_next|_vercel|eventos-static|.*\\..*).*)'],
};
