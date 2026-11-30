import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, type Page, expect, test } from '@playwright/test';

/**
 * Portada personalizada (spec 010). Las pruebas interceptan en el navegador `/api/mi-viaje/proximo`,
 * `/api/cuenta/yo` y `/api/fiestas`, así que no dependen de Cognito ni de DynamoDB. El reloj se fija
 * el 30 de noviembre de 2026 a las 10:00 de Colombia.
 */
const NOW = new Date('2026-11-30T15:00:00Z');
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const DRAFT_KEY = 'viajacol:mi-viaje-borrador';
const NEWS_KEY = 'viajacol:novedades-vistas';

const trip = {
  tripId: 'v1',
  name: 'Caribe en diciembre',
  startDate: '2026-12-20',
  endDate: '2026-12-27',
  travelers: 2,
  itemCount: 4,
  kinds: { sitio: 2, fiesta: 1, plato: 0, experiencia: 0, nota: 1 },
};
const editions = {
  coverageEnd: '2027-12-31',
  editions: [
    {
      festival: 'feria-de-cali',
      start: '2026-12-25',
      end: '2026-12-30',
      status: 'confirmed',
      source: 'https://example.org/feria',
      note: null,
    },
    {
      festival: 'carnaval-de-barranquilla',
      start: '2027-02-06',
      end: '2027-02-09',
      status: 'confirmed',
      source: 'https://example.org/carnaval',
      note: null,
    },
  ],
};

const personalBand = (page: Page) => page.getByRole('region', { name: /^(Para ti|For you)$/ });
const tripCard = (page: Page) =>
  page.getByRole('article', { name: /^(Tu próximo viaje|Your next trip)$/ });
const festivalsCard = (page: Page) =>
  page.getByRole('article', { name: /^(Fiestas en tus fechas|Festivals on your dates)$/ });

/** Peticiones a las API personales o de fiestas que hizo la página. */
function watchApis(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (url.includes('/api/mi-viaje/proximo') || url.includes('/api/fiestas')) seen.push(url);
  });
  return seen;
}

async function signIn(
  page: Page,
  context: BrowserContext,
  next: { status?: number; body: unknown } = { body: { trip, more: 2 } },
) {
  await page.clock.setFixedTime(NOW);
  await context.addCookies([
    { name: 'viajacol.con_sesion', value: '1', domain: 'localhost', path: '/ViajaCol' },
  ]);
  await page.route('**/ViajaCol/api/cuenta/yo', (route) =>
    route.fulfill({ json: { name: 'Ana' } }),
  );
  await page.route('**/ViajaCol/api/mi-viaje/proximo', (route) =>
    route.fulfill({ status: next.status ?? 200, json: next.body }),
  );
  await page.route('**/ViajaCol/api/fiestas', (route) => route.fulfill({ json: editions }));
}

/**
 * axe en la página completa o solo en el contenido principal. Con sesión se revisa el contenido: el
 * botón del menú de cuenta del encabezado (spec 006) tiene un hallazgo propio
 * (`label-content-name-mismatch`: la inicial visible no está en su `aria-label`), registrado como
 * pendiente fuera de esta spec.
 */
async function expectNoAxeViolations(page: Page, scope: 'page' | 'main' = 'page') {
  const builder = new AxeBuilder({ page }).withTags(tags);
  const results = await (scope === 'main' ? builder.include('#contenido') : builder).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('portada personalizada', () => {
  test('el HTML es el mismo para todos y sigue en caché (SC-001, FR-001)', async ({ request }) => {
    for (const path of ['', 'en']) {
      const response = await request.get(path, { headers: { cookie: 'viajacol.con_sesion=1' } });
      expect(response.status()).toBe(200);
      const cache = response.headers()['cache-control'] ?? '';
      expect(cache).toContain('s-maxage=31536000');
      expect(cache).not.toMatch(/private|no-store/);
      const html = await response.text();
      expect(html).toContain(path === 'en' ? 'Your next trip' : 'Tu próximo viaje');
      expect(html).not.toContain('Ana');
    }
  });

  test('anónimo sin borrador: invitaciones del HTML y ninguna petición nueva (US3, SC-003)', async ({
    page,
  }) => {
    const apis = watchApis(page);
    await page.goto('');

    await expect(personalBand(page).getByRole('heading', { level: 2 })).toBeVisible();
    await expect(tripCard(page).getByRole('link', { name: 'Pedir ideas' })).toHaveAttribute(
      'href',
      '/ViajaCol/recomendador',
    );
    await expect(
      festivalsCard(page).getByRole('link', { name: 'Ver el calendario de fiestas' }),
    ).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(apis).toEqual([]);
    await expectNoAxeViolations(page);
  });

  test('sin cuenta y con borrador: lo que guardó y la invitación a entrar (US3)', async ({
    page,
  }) => {
    const apis = watchApis(page);
    await page.addInitScript((key) => {
      const items = [
        { kind: 'sitio', slug: 'monserrate', title: 'Monserrate' },
        { kind: 'sitio', slug: 'guatape', title: 'Guatapé' },
        { kind: 'plato', slug: 'ajiaco', title: 'Ajiaco' },
      ];
      localStorage.setItem(key, JSON.stringify({ state: { migrationId: 'x', items }, version: 0 }));
    }, DRAFT_KEY);
    await page.goto('');

    const card = tripCard(page);
    await expect(card.getByText('Tienes 3 elementos guardados en este navegador.')).toBeVisible();
    await expect(card.getByText('2 sitios')).toBeVisible();
    await expect(card.getByText('1 plato')).toBeVisible();
    await expect(card.getByRole('link', { name: 'Entra para ponerle fechas' })).toHaveAttribute(
      'href',
      '/ViajaCol/entrar?volver=%2FViajaCol%2Fmi-viaje',
    );
    await expect(festivalsCard(page).getByText(/Cuando tu viaje tenga fechas/)).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(apis).toEqual([]);
    await expectNoAxeViolations(page);
  });

  test('con sesión: el próximo viaje y las fiestas en sus fechas (US1, US2, SC-005)', async ({
    page,
    context,
  }) => {
    await signIn(page, context);
    await page.goto('');

    const card = tripCard(page);
    await expect(card.getByText('Caribe en diciembre', { exact: true })).toBeVisible();
    await expect(card.getByText('Hola, Ana.')).toBeVisible();
    await expect(card.getByText(/Faltan 20 días/)).toBeVisible();
    await expect(card.getByText('8 días · 2 viajeros')).toBeVisible();
    await expect(card.getByText('2 sitios')).toBeVisible();
    await expect(card.getByText('1 nota')).toBeVisible();
    await expect(
      card.getByRole('link', { name: /^Abrir viaje\s*: Caribe en diciembre$/ }),
    ).toHaveAttribute('href', '/ViajaCol/mi-viaje/v1');
    await expect(card.getByRole('link', { name: '2 viajes más' })).toHaveAttribute(
      'href',
      '/ViajaCol/mi-viaje',
    );

    const festivals = festivalsCard(page);
    const cali = festivals.getByRole('listitem').filter({ hasText: 'Feria de Cali' });
    await expect(cali.getByRole('link', { name: 'Feria de Cali' })).toHaveAttribute(
      'href',
      '/ViajaCol/fiestas/feria-de-cali',
    );
    await expect(cali.getByText(/Faltan 25 días/)).toBeVisible();
    await expect(cali.getByRole('button', { name: 'Agregar a Mi viaje' })).toBeVisible();
    // El carnaval es de febrero: no cae en las fechas del viaje.
    await expect(festivals.getByText('Carnaval de Barranquilla')).toHaveCount(0);
    await expectNoAxeViolations(page, 'main');
  });

  test('con sesión y sin viajes próximos, o con la API caída (US1, escenarios 4 y 5)', async ({
    page,
    context,
  }) => {
    await signIn(page, context, { body: { trip: null, more: 0 } });
    await page.goto('');
    await expect(tripCard(page).getByText('No tienes viajes próximos.')).toBeVisible();
    await expect(tripCard(page).getByRole('link', { name: 'Crear un viaje' })).toBeVisible();
    await expect(festivalsCard(page).getByText(/Cuando tu viaje tenga fechas/)).toBeVisible();

    await page.unroute('**/ViajaCol/api/mi-viaje/proximo');
    await page.route('**/ViajaCol/api/mi-viaje/proximo', (route) =>
      route.fulfill({ status: 503, json: { error: 'no-disponible' } }),
    );
    await page.reload();
    await expect(tripCard(page).getByText('No pudimos cargar tu viaje.')).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('sesión vencida: la API responde 401 y se ven las invitaciones', async ({
    page,
    context,
  }) => {
    await signIn(page, context, { status: 401, body: { error: 'sin-sesion' } });
    await page.goto('');
    await expect(tripCard(page).getByRole('link', { name: 'Pedir ideas' })).toBeVisible();
  });

  test('novedades desde la última visita (US4)', async ({ page }) => {
    await page.goto('');
    const news = page.getByRole('region', { name: 'Noticias' });
    await expect(news.getByRole('status')).toHaveText('');
    await expect
      .poll(() => page.evaluate((key) => localStorage.getItem(key), NEWS_KEY))
      .toBe('2026-11-26');

    await page.evaluate((key) => localStorage.setItem(key, '2026-11-24'), NEWS_KEY);
    await page.reload();
    await expect(news.getByRole('status')).toHaveText('2 novedades desde tu última visita');
    await expect(news.getByText('Nuevo', { exact: true })).toHaveCount(2);
    await expectNoAxeViolations(page);

    await page.reload();
    await expect(news.getByText('Nuevo', { exact: true })).toHaveCount(0);
  });

  test('en inglés', async ({ page, context }) => {
    await signIn(page, context);
    await page.goto('en');
    await expect(page.getByRole('heading', { level: 2, name: 'For you' })).toBeVisible();
    await expect(tripCard(page).getByText(/20 days to go/)).toBeVisible();
    await expect(tripCard(page).getByText('8 days · 2 travelers')).toBeVisible();
    await expect(
      tripCard(page).getByRole('link', { name: /^Open trip\s*: Caribe en diciembre$/ }),
    ).toHaveAttribute('href', '/ViajaCol/en/mi-viaje/v1');
    await expect(festivalsCard(page).getByRole('button', { name: 'Add to My trip' })).toBeVisible();
    await expectNoAxeViolations(page, 'main');
  });
});
