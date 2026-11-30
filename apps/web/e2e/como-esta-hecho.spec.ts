import AxeBuilder from '@axe-core/playwright';
import { type Page, expect, test } from '@playwright/test';

/**
 * «Cómo está hecho» (spec 011). La tabla de rutas sale del build que sirve `next start` (los manifiestos
 * reales de `.next/`), así que estas pruebas también comprueban la clasificación con el build de CI.
 */
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function hideTab(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

test.describe('cómo está hecho', () => {
  test('del pie de página a la página, con el diagrama desplegable con teclado (US1)', async ({
    page,
  }) => {
    await page.goto('sitios');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Cómo está hecho' }).click();
    await expect(page).toHaveURL(/\/ViajaCol\/como-esta-hecho$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Cómo está hecho' })).toBeVisible();

    // El resumen empieza con el nombre de la capa (la de S3 también menciona CloudFront).
    const cloudfront = page.locator('summary').filter({ hasText: /^CloudFront/ });
    await cloudfront.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Hit o Miss from cloudfront/)).toBeVisible();
  });

  test('la tabla trae el modo de cada ruta desde el build (US2, SC-003)', async ({ page }) => {
    await page.goto('como-esta-hecho');
    const pages = page.getByRole('region', { name: 'Páginas' });
    await expect(pages.getByRole('row', { name: /\/\[locale\]\/calendario / })).toContainText(
      'ISR cada 3600 s',
    );
    await expect(pages.getByRole('row', { name: /\/\[locale\]\/sitios\/\[slug\] / })).toContainText(
      'Estática',
    );
    await expect(
      pages.getByRole('row', { name: /\/\[locale\]\/mi-viaje\/\[tripId\] / }),
    ).toContainText('Dinámica');
    const handlers = page.getByRole('region', { name: 'Route Handlers y archivos' });
    await expect(handlers.getByRole('row', { name: /\/api\/rum / })).toContainText('Dinámica');
    await expect(page.getByText(/\d+ estáticas · \d+ con ISR · \d+ dinámicas/)).toBeVisible();
  });

  test('sin la API de rutas, la tabla lo dice y el resto sigue (US2)', async ({ page }) => {
    await page.route('**/ViajaCol/api/rutas', (route) =>
      route.fulfill({ status: 503, json: { error: 'unavailable' } }),
    );
    await page.goto('como-esta-hecho');
    // Next.js tiene su propio role=alert (el anunciador de rutas): se filtra por el texto.
    await expect(page.getByRole('alert').filter({ hasText: 'no están disponibles' })).toBeVisible({
      timeout: 10_000,
    });
    await expect(
      page.getByRole('heading', { level: 2, name: 'Las métricas de tu visita' }),
    ).toBeVisible();
  });

  test('el panel muestra las métricas de la visita en vivo (US3)', async ({ page }) => {
    await page.goto('como-esta-hecho');
    const card = (name: string) =>
      page
        .getByRole('list')
        .getByRole('listitem')
        .filter({ hasText: new RegExp(`^${name}`) });
    await expect(page.getByText('Medidas en /como-esta-hecho (carga completa).')).toBeVisible();
    await expect(card('TTFB')).toContainText(/\d+ ms|\d+(,\d+)? s/);
    await expect(card('FCP')).toContainText(/Buena|Mejorable|Mala/);
    await expect(card('INP')).toContainText('Pendiente');
    // El LCP se fija con la primera interacción.
    await page.getByRole('heading', { level: 1 }).click();
    await expect(card('LCP')).toContainText(/\d+ ms|\d+(,\d+)? s/);
  });

  test('al ocultar la pestaña sale un solo envío RUM con las métricas (US4)', async ({ page }) => {
    await page.goto('como-esta-hecho');
    await expect(page.getByText('Medidas en /como-esta-hecho (carga completa).')).toBeVisible();
    const beacon = page.waitForRequest(
      (request) => request.url().endsWith('/ViajaCol/api/rum') && request.method() === 'POST',
    );
    await hideTab(page);
    const body = JSON.parse((await beacon).postData() ?? '{}');
    expect(body.v).toBe(1);
    expect(body.navs[0]).toMatchObject({ path: '/como-esta-hecho', type: 'navigate' });
    expect(body.navs[0].metrics).toHaveProperty('TTFB');
    expect(body.navs[0].metrics).toHaveProperty('FCP');
  });

  test('/api/rum acepta lo válido y rechaza lo demás sin registrarlo (US4)', async ({
    request,
  }) => {
    const valid = {
      v: 1,
      navs: [{ path: '/sitios/monserrate', type: 'navigate', metrics: { LCP: 1500 } }],
    };
    const send = (data: string, headers: Record<string, string> = {}) =>
      request.post('api/rum', { data, headers: { 'content-type': 'text/plain', ...headers } });
    expect((await send(JSON.stringify(valid))).status()).toBe(204);
    expect((await send('{}')).status()).toBe(400);
    expect((await send(JSON.stringify(valid), { 'sec-fetch-site': 'cross-site' })).status()).toBe(
      403,
    );
    expect((await send('x'.repeat(5000))).status()).toBe(413);
  });

  test('en inglés, sin desbordar el ancho de un teléfono', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('en/como-esta-hecho');
    await expect(page.getByRole('heading', { level: 1, name: "How it's built" })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Pages' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: "How it's built" }),
    ).toBeVisible();
  });

  test('axe no encuentra violaciones, con capas y laboratorios abiertos (SC-002)', async ({
    page,
  }) => {
    await page.goto('como-esta-hecho');
    await expect(page.getByRole('region', { name: 'Páginas' })).toBeVisible();
    await page.locator('summary', { hasText: 'Lambda con Next.js' }).click();
    await page.locator('summary', { hasText: 'Caché por capas' }).click();
    const results = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(results.violations).toEqual([]);
  });
});
