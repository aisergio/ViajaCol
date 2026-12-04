import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** Zona de esta app en el mapa de zonas (`@viajacol/contracts/zones.json`, spec 014). */
const ZONE = 'web';

const nextConfig: NextConfig = {
  basePath: '/ViajaCol',
  // La salida standalone (para Lambda) se genera en CI sobre Linux; en Windows requiere enlaces
  // simbólicos con modo desarrollador. Se activa con NEXT_OUTPUT=standalone.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  // Commit compilado; lo devuelve /api/health para que la prueba de humo confirme la publicación.
  // La zona la usan ZoneLink, SpeculationRules y el RUM (spec 014).
  env: { APP_VERSION: process.env.APP_VERSION ?? 'dev', ZONE },
  reactCompiler: true,
  poweredByHeader: false,
  // Las páginas con ISR (solo el calendario, spec 005 D-11) salen con `s-maxage=3600`, sin
  // `stale-while-revalidate`, y una copia de más de una hora se regenera antes de responder.
  expireTime: 3600,
  transpilePackages: [
    '@viajacol/ui',
    '@viajacol/i18n',
    '@viajacol/content',
    '@viajacol/contracts',
    '@viajacol/shell',
    '@viajacol/catalog',
  ],
  // Fotos pregeneradas en S3 (spec 004, D-02): el cargador elige el archivo de cada ancho y Lambda
  // nunca procesa imágenes. Cada ancho del srcset corresponde a una variante real.
  images: {
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    deviceSizes: [480, 960, 1600],
    imageSizes: [],
  },
  // sharp solo se usa en el build (imágenes de vista previa prerenderizadas): fuera del paquete de Lambda.
  outputFileTracingExcludes: {
    '*': ['node_modules/sharp/**', 'node_modules/@img/**'],
  },
  experimental: {
    // El CSS (unos 8 KB con gzip) va en el HTML: la página pinta sin esperar otra petición
    // (spec 004, D-11). La CSP ya admite estilos en línea (`style-src 'unsafe-inline'`).
    inlineCss: true,
    // En Lambda el disco es de solo lectura: la página regenerada (solo el calendario, spec 005 D-11)
    // queda en la memoria de cada instancia, sin intentar escribirla y registrar un error cada hora.
    isrFlushToDisk: false,
  },
  // Cada respuesta dice qué zona la produjo (FR-006): DevTools muestra un documento por zona.
  async headers() {
    return [{ source: '/:path*', headers: [{ key: 'x-viajacol-zone', value: ZONE }] }];
  },
};

export default withNextIntl(nextConfig);
