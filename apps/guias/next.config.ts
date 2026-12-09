import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** Zona de esta app en el mapa de zonas (`@viajacol/contracts/zones.json`, spec 015). */
const ZONE = 'guias';

const nextConfig: NextConfig = {
  basePath: '/ViajaCol',
  // Multi-Zones (spec 014, research D-04; spec 015, research D-02): los scripts y estilos de esta zona
  // viven bajo su propio prefijo. El patrón de páginas `/ViajaCol/guias*` también coincide con este
  // prefijo, pero CloudFront evalúa antes el comportamiento de recursos (cdn.tf) y lo envía a S3.
  assetPrefix: '/ViajaCol/guias-static',
  // La salida standalone (para Lambda) se genera en CI sobre Linux. Se activa con NEXT_OUTPUT=standalone.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  // Commit compilado (lo devuelve /api/guias/health) y zona: ZoneLink, SpeculationRules y el RUM.
  env: { APP_VERSION: process.env.APP_VERSION ?? 'dev', ZONE },
  reactCompiler: true,
  poweredByHeader: false,
  // Las guías son estáticas: el HTML vive en CloudFront hasta la próxima publicación de la zona, que
  // invalida sus rutas (spec 015, research D-03).
  transpilePackages: [
    '@viajacol/ui',
    '@viajacol/i18n',
    '@viajacol/content',
    '@viajacol/contracts',
    '@viajacol/shell',
    '@viajacol/catalog',
  ],
  // Las fotos del catálogo son compartidas y viven en S3 (/ViajaCol/media): el mismo cargador que web.
  images: {
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    deviceSizes: [480, 960, 1600],
    imageSizes: [],
  },
  outputFileTracingExcludes: {
    '*': ['node_modules/sharp/**', 'node_modules/@img/**'],
  },
  // Con el CSS en línea, Turbopack (Next.js 16.4) escribe las url() del CSS sin este assetPrefix: el build
  // de la zona las corrige entre la compilación y el prerender (`scripts/build/next-build-zone.mjs`, ADR
  // 0015). La sal cambia una vez los nombres con hash para que CloudFront no sirva, con el mismo nombre, la
  // hoja vieja sin el prefijo.
  outputHashSalt: 'css-con-prefijo-de-zona',
  experimental: {
    inlineCss: true,
  },
  // Cada respuesta dice qué zona la produjo (spec 014, FR-006): DevTools muestra un documento por zona.
  async headers() {
    return [{ source: '/:path*', headers: [{ key: 'x-viajacol-zone', value: ZONE }] }];
  },
};

export default withNextIntl(nextConfig);
