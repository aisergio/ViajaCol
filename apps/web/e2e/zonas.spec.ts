import AxeBuilder from '@axe-core/playwright';
import { type Page, expect, test } from '@playwright/test';

/**
 * Microfrontends por zonas (spec 014). Corre contra el sitio compuesto: las dos zonas detrás del enrutador
 * local, que reparte con el mismo mapa que CloudFront.
 */
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const add = 'Agregar a Mi viaje';

/** Marca el documento actual: si después de navegar la marca sigue, no hubo documento nuevo. */
async function markDocument(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { __zona?: boolean }).__zona = true;
  });
}
const sameDocument = (page: Page) =>
  page.evaluate(() => (window as unknown as { __zona?: boolean }).__zona === true);

/** Carpeta pública de los archivos de next/font de cada zona: `<assetPrefix>/_next/static/media/`. */
const fontPrefix = {
  web: '/ViajaCol/_next/static/media/',
  eventos: '/ViajaCol/eventos-static/_next/static/media/',
  guias: '/ViajaCol/guias-static/_next/static/media/',
} as const;

/** Rutas de los `src` de todas las reglas @font-face del documento (CSS en línea o enlazado). */
function fontFaceSources(page: Page) {
  return page.evaluate(() => {
    const paths: string[] = [];
    const visit = (rules: CSSRuleList, base: string) => {
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSFontFaceRule) {
          const src = rule.style.getPropertyValue('src');
          for (const match of src.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
            if (match[1]) paths.push(new URL(match[1], base).pathname);
          }
        } else if ('cssRules' in rule) {
          visit((rule as CSSGroupingRule).cssRules, base);
        }
      }
    };
    for (const sheet of Array.from(document.styleSheets))
      visit(sheet.cssRules, sheet.href ?? document.baseURI);
    return paths;
  });
}

test.describe('US1 · Recorrer el sitio sin notar la división', () => {
  test('cada sección llega desde su zona, con la misma dirección de siempre', async ({
    request,
  }) => {
    // En local y en el CI no hay tabla de ediciones: /api/fiestas responde 503, pero lo responde eventos.
    for (const [path, zone, statuses] of [
      ['', 'web', [200]],
      ['sitios', 'web', [200]],
      ['fiestas', 'eventos', [200]],
      ['fiestas/carnaval-de-barranquilla', 'eventos', [200]],
      ['en/calendario', 'eventos', [200]],
      ['api/fiestas', 'eventos', [200, 503]],
      ['api/eventos/health', 'eventos', [200]],
      ['api/health', 'web', [200]],
      // Zona guías (spec 015).
      ['guias', 'guias', [200]],
      ['en/guias/caribe', 'guias', [200]],
      ['api/guias/health', 'guias', [200]],
    ] as const) {
      const response = await request.get(path);
      expect(statuses, path).toContain(response.status());
      expect(response.headers()['x-viajacol-zone'], path).toBe(zone);
    }
  });

  test('los scripts de cada zona salen de su propio prefijo', async ({ page }) => {
    // Se leen los <script src> del documento y no la red: el prerender de las Speculation Rules también
    // descarga los scripts de la otra zona, en su propio documento.
    const scriptsOf = () =>
      page.$$eval('script[src]', (elements) =>
        elements.map((element) => new URL((element as HTMLScriptElement).src).pathname),
      );
    await page.goto('fiestas');
    const eventos = await scriptsOf();
    expect(eventos.some((path) => path.startsWith('/ViajaCol/eventos-static/_next/static/'))).toBe(
      true,
    );
    expect(eventos.some((path) => path.startsWith('/ViajaCol/_next/static/'))).toBe(false);

    await page.goto('sitios');
    const web = await scriptsOf();
    expect(web.some((path) => path.startsWith('/ViajaCol/_next/static/'))).toBe(true);
    expect(web.some((path) => path.startsWith('/ViajaCol/eventos-static/'))).toBe(false);

    // Guías (spec 015): su prefijo empieza como su ruta, y aun así sus scripts no salen de las páginas.
    await page.goto('guias/caribe');
    const guias = await scriptsOf();
    expect(guias.some((path) => path.startsWith('/ViajaCol/guias-static/_next/static/'))).toBe(
      true,
    );
    expect(guias.some((path) => path.startsWith('/ViajaCol/_next/static/'))).toBe(false);
  });

  // Turbopack con `inlineCss` escribe las url() del CSS con el basePath y sin el assetPrefix: eventos y
  // guías pedían sus fuentes a la carpeta de web, y CloudFront respondía 403 cuando web no tenía ese mismo
  // archivo. En local web sirve los mismos archivos, así que no basta con el estado: se exige el prefijo.
  for (const [path, zone] of [
    ['fiestas', 'eventos'],
    ['guias', 'guias'],
    ['sitios', 'web'],
  ] as const) {
    test(`las fuentes de ${path} salen del prefijo de ${zone} y cargan`, async ({ page }) => {
      const requests: { path: string; status: number }[] = [];
      const failed: string[] = [];
      page.on('response', (response) => {
        if (response.request().resourceType() === 'font')
          requests.push({ path: new URL(response.url()).pathname, status: response.status() });
      });
      page.on('requestfailed', (request) => {
        if (request.resourceType() === 'font') failed.push(request.url());
      });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForLoadState('networkidle');

      // Comprobaciones blandas: si falla, el reporte trae a la vez las reglas y las peticiones culpables.
      const sources = await fontFaceSources(page);
      expect(sources.length, 'reglas @font-face').toBeGreaterThan(0);
      const foreignSources = sources.filter((source) => !source.startsWith(fontPrefix[zone]));
      expect.soft(foreignSources, '@font-face fuera del prefijo').toEqual([]);

      expect(requests.length, 'peticiones de fuentes').toBeGreaterThan(0);
      const errors = requests.filter(({ status }) => status >= 400);
      const foreign = requests.filter((request) => !request.path.startsWith(fontPrefix[zone]));
      expect.soft(failed, 'peticiones fallidas').toEqual([]);
      expect.soft(errors, 'peticiones con 4xx o 5xx').toEqual([]);
      expect.soft(foreign, 'peticiones fuera del prefijo').toEqual([]);
    });
  }

  test('la ruta RUM de guías es de su zona y valida lo que recibe (spec 015, FR-018)', async ({
    request,
  }) => {
    // El reportero no envía bajo Playwright (navigator.webdriver): se prueba la ruta directamente.
    const response = await request.post('api/guias/rum', {
      headers: { 'content-type': 'text/plain' },
      data: '{}',
    });
    expect(response.status()).toBe(400);
    expect(response.headers()['x-viajacol-zone']).toBe('guias');
  });

  test('entre zonas se carga el documento; dentro de la zona, no', async ({ page }) => {
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: 'Navegación principal' });
    await markDocument(page);
    await nav.getByRole('link', { name: 'Fiestas', exact: true }).click();
    await expect(page).toHaveURL(/\/ViajaCol\/fiestas$/);
    expect(await sameDocument(page)).toBe(false);
    await expect(nav.getByRole('link', { name: 'Fiestas', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // Dentro de eventos: la ficha se abre sin documento nuevo y con la foto en ventana. Se espera a que la
    // página termine de hidratarse (pudo llegar preparada por las Speculation Rules).
    await page.waitForLoadState('networkidle');
    await markDocument(page);
    await page
      .getByRole('link', { name: /Carnaval de Barranquilla/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/ViajaCol\/fiestas\/carnaval-de-barranquilla$/);
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await sameDocument(page)).toBe(true);

    // De vuelta a web: documento nuevo.
    await page.goto('fiestas');
    await markDocument(page);
    await nav.getByRole('link', { name: 'Sitios', exact: true }).click();
    await expect(page).toHaveURL(/\/ViajaCol\/sitios$/);
    expect(await sameDocument(page)).toBe(false);
  });

  test('desde web, una fiesta abre su ficha completa en eventos, sin ventana', async ({ page }) => {
    await page.goto('sitios');
    const search = page.getByRole('combobox', { name: 'Buscar en Viaja Colombia' });
    await search.fill('carnaval de barranquilla');
    await expect(page.getByRole('option', { name: /Carnaval de Barranquilla/ })).toBeVisible();
    await search.press('Enter');
    await expect(page).toHaveURL(/\/ViajaCol\/fiestas\/carnaval-de-barranquilla$/);
    await expect(
      page.getByRole('heading', { level: 1, name: /Carnaval de Barranquilla/ }),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('las páginas declaran la precarga de las otras zonas', async ({ page }) => {
    await page.goto('./');
    const web = JSON.parse(
      (await page.locator('script[type="speculationrules"]').textContent()) ?? '{}',
    );
    expect(JSON.stringify(web)).toContain('/ViajaCol/fiestas*');
    expect(web.prerender[0].eagerness).toBe('moderate');

    await page.goto('calendario');
    const eventos = JSON.stringify(
      JSON.parse((await page.locator('script[type="speculationrules"]').textContent()) ?? '{}'),
    );
    expect(eventos).toContain('/ViajaCol/mi-viaje*');
    expect(eventos).toContain('"not"');
  });

  test('el idioma se conserva entre zonas y el selector funciona en eventos', async ({ page }) => {
    await page.goto('en/sitios');
    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Festivals', exact: true })
      .click();
    await expect(page).toHaveURL(/\/ViajaCol\/en\/fiestas$/);
    await page.getByRole('link', { name: /Español/ }).click();
    await expect(page).toHaveURL(/\/ViajaCol\/fiestas$/);
  });

  test('la sesión se reconoce en eventos sin volver a entrar', async ({ page, context }) => {
    await context.addCookies([
      { name: 'viajacol.con_sesion', value: '1', domain: 'localhost', path: '/ViajaCol' },
    ]);
    await page.route('**/ViajaCol/api/cuenta/yo', (route) =>
      route.fulfill({ json: { name: 'Ana' } }),
    );
    await page.goto('calendario');
    await expect(page.getByRole('button', { name: 'Cuenta de Ana' })).toBeVisible();
  });
});

test.describe('US2 · Agregar a «Mi viaje» desde eventos', () => {
  test('sin sesión, la fiesta va al borrador que muestra «Mi viaje» en web', async ({ page }) => {
    await page.goto('fiestas/carnaval-de-barranquilla');
    await page.getByRole('button', { name: add }).click();
    await expect(page.getByText('Guardado en tu borrador.')).toBeVisible();
    await page.goto('mi-viaje');
    const draft = page.getByRole('region', { name: 'Tu borrador' });
    await expect(draft.getByRole('link', { name: 'Carnaval de Barranquilla' })).toBeVisible();
  });

  test('la interfaz de viajes rechaza otro sitio y pide sesión', async ({ request }) => {
    const crossSite = await request.post('api/mi-viaje/viajes/v-1/elementos', {
      headers: { 'sec-fetch-site': 'cross-site' },
      data: { locale: 'es', kind: 'fiesta', slug: 'carnaval-de-barranquilla' },
    });
    expect(crossSite.status()).toBe(403);
    const list = await request.get('api/mi-viaje/viajes');
    expect(list.status()).toBe(401);
  });
});

test.describe('Accesibilidad de la zona eventos', () => {
  for (const path of ['fiestas', 'calendario', 'en/fiestas/carnaval-de-barranquilla']) {
    test(`${path} sin violaciones de axe`, async ({ page }) => {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(tags).analyze();
      expect(results.violations).toEqual([]);
    });
  }
});
