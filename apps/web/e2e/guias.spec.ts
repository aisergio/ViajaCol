import AxeBuilder from '@axe-core/playwright';
import { type Page, expect, test } from '@playwright/test';

/**
 * Zona guías (spec 015). Corre contra el sitio compuesto: las tres zonas detrás del enrutador local, que
 * reparte con el mismo mapa que CloudFront.
 */
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const add = 'Agregar a Mi viaje';
const trip = {
  tripId: 'v-1',
  name: 'Caribe en enero',
  startDate: '2027-01-10',
  endDate: '2027-01-17',
  count: 2,
};

/** Marca el documento actual: si después de navegar la marca sigue, no hubo documento nuevo. */
async function markDocument(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { __guia?: boolean }).__guia = true;
  });
}
const sameDocument = (page: Page) =>
  page.evaluate(() => (window as unknown as { __guia?: boolean }).__guia === true);

/** La tarjeta destacada de una ficha, con su botón «Agregar a Mi viaje». */
const highlight = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) });

test.describe('US1 · Planear un viaje con la guía de una región', () => {
  test('el menú de web lleva al índice de guías, servido por la zona guías', async ({
    page,
    request,
  }) => {
    await page.goto('./');
    await markDocument(page);
    const nav = page.getByRole('navigation', { name: 'Navegación principal' });
    await nav.getByRole('link', { name: 'Guías', exact: true }).click();
    await expect(page).toHaveURL(/\/ViajaCol\/guias$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Guías de viaje por región' }),
    ).toBeVisible();
    // Cambió de zona: documento nuevo (spec 014, FR-008).
    expect(await sameDocument(page)).toBe(false);
    await expect(nav.getByRole('link', { name: 'Guías', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const list = page.getByRole('list', { name: 'Guías regionales' });
    await expect(list.getByRole('listitem')).toHaveCount(6);
    const response = await request.get('guias');
    expect(response.headers()['x-viajacol-zone']).toBe('guias');
  });

  test('una guía tiene sus cuatro secciones y lo mejor de la región', async ({ page }) => {
    await page.goto('guias');
    await page.getByRole('link', { name: 'Pacífica', exact: true }).click();
    await expect(page).toHaveURL(/\/ViajaCol\/guias\/pacifica$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Pacífica' })).toBeVisible();
    for (const name of [
      'La región',
      'Cuándo ir',
      'Cómo llegar',
      'Consejos',
      'Lo mejor de la región',
    ])
      await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
    for (const name of ['Sitios', 'Platos', 'Experiencias', 'Fiestas'])
      await expect(page.getByRole('heading', { level: 3, name, exact: true })).toBeVisible();
    await expect(page.getByText(/ballenas jorobadas/).first()).toBeVisible();
  });

  test('las fichas destacadas y el perfil de la región cargan el documento de web', async ({
    page,
  }) => {
    await page.goto('guias/pacifica');
    await markDocument(page);
    await page.getByRole('link', { name: 'Nuquí', exact: true }).click();
    await expect(page).toHaveURL(/\/ViajaCol\/sitios\/nuqui$/);
    expect(await sameDocument(page)).toBe(false);
    await expect(page.getByRole('heading', { level: 1, name: 'Nuquí' })).toBeVisible();

    await page.goto('guias/pacifica');
    await page.getByRole('link', { name: 'Ver el perfil de la región Pacífica' }).click();
    await expect(page).toHaveURL(/\/ViajaCol\/regiones\/pacifica$/);
  });

  test('en inglés, la guía y el selector de idioma', async ({ page }) => {
    await page.goto('en/guias/caribe');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { level: 1, name: 'Caribbean' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'When to go' })).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'The best of the region' }),
    ).toBeVisible();
    await page.getByRole('link', { name: /Español/ }).click();
    await expect(page).toHaveURL(/\/ViajaCol\/guias\/caribe$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Cuándo ir' })).toBeVisible();
  });

  test('Insular no tiene bloque de fiestas', async ({ page }) => {
    await page.goto('guias/insular');
    await expect(page.getByRole('heading', { level: 3, name: 'Sitios' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Fiestas' })).toHaveCount(0);
  });

  test('una región que no existe responde 404 con el aspecto del sitio', async ({ page }) => {
    const response = await page.goto('guias/atlantida');
    expect(response?.status()).toBe(404);
    await expect(page.getByText('404')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible();
  });
});

test.describe('US2 · Agregar a «Mi viaje» desde una guía', () => {
  test('sin sesión, el sitio va al borrador que muestra «Mi viaje» en web', async ({ page }) => {
    await page.goto('guias/caribe');
    const card = highlight(page, 'Parque Nacional Natural Tayrona');
    await card.getByRole('button', { name: add }).click();
    await expect(card.getByText('Guardado en tu borrador.')).toBeVisible();
    await page.goto('mi-viaje');
    const draft = page.getByRole('region', { name: 'Tu borrador' });
    await expect(
      draft.getByRole('link', { name: 'Parque Nacional Natural Tayrona' }),
    ).toBeVisible();
  });

  test('con sesión, el diálogo lista los viajes de web y agrega el sitio', async ({
    page,
    context,
  }) => {
    await context.addCookies([
      { name: 'viajacol.con_sesion', value: '1', domain: 'localhost', path: '/ViajaCol' },
    ]);
    await page.route('**/ViajaCol/api/cuenta/yo', (route) =>
      route.fulfill({ json: { name: 'Ana' } }),
    );
    await page.route('**/ViajaCol/api/mi-viaje/viajes', (route) =>
      route.fulfill({ json: { trips: [trip] } }),
    );
    let sent: unknown;
    await page.route('**/ViajaCol/api/mi-viaje/viajes/v-1/elementos', async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ status: 201, json: { ok: true } });
    });
    await page.goto('guias/caribe');
    await highlight(page, 'Ciudad amurallada de Cartagena')
      .getByRole('button', { name: add })
      .click();
    const dialog = page.getByRole('dialog', {
      name: 'Agregar «Ciudad amurallada de Cartagena» a un viaje',
    });
    await dialog.getByRole('button', { name: /Caribe en enero/ }).click();
    await expect(dialog.getByText('Agregado a «Caribe en enero».')).toBeVisible();
    expect(sent).toEqual({ locale: 'es', kind: 'sitio', slug: 'ciudad-amurallada-de-cartagena' });
  });

  test('con la sesión vencida al confirmar, el sitio va al borrador con aviso', async ({
    page,
    context,
  }) => {
    await context.addCookies([
      { name: 'viajacol.con_sesion', value: '1', domain: 'localhost', path: '/ViajaCol' },
    ]);
    await page.route('**/ViajaCol/api/cuenta/yo', (route) =>
      route.fulfill({ json: { name: 'Ana' } }),
    );
    await page.route('**/ViajaCol/api/mi-viaje/viajes', (route) =>
      route.fulfill({ json: { trips: [trip] } }),
    );
    await page.route('**/ViajaCol/api/mi-viaje/viajes/v-1/elementos', (route) =>
      route.fulfill({ status: 401, json: { error: 'sin-sesion' } }),
    );
    await page.goto('guias/insular');
    await highlight(page, 'Rondón').getByRole('button', { name: add }).click();
    const dialog = page.getByRole('dialog', { name: 'Agregar «Rondón» a un viaje' });
    await dialog.getByRole('button', { name: /Caribe en enero/ }).click();
    await expect(
      dialog.getByText('Tu sesión terminó, así que lo guardamos en tu borrador.'),
    ).toBeVisible();
  });
});

test.describe('Accesibilidad de la zona guías', () => {
  for (const path of ['guias', 'guias/pacifica', 'en/guias/insular']) {
    test(`${path} sin violaciones de axe`, async ({ page }) => {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(tags).analyze();
      expect(results.violations).toEqual([]);
    });
  }
});
