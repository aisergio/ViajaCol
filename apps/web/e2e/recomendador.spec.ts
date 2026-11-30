import AxeBuilder from '@axe-core/playwright';
import { type Page, expect, test } from '@playwright/test';

/**
 * Recomendador (spec 009). Las pruebas interceptan en el navegador `/api/clima/…` y `/api/fiestas`,
 * así que no dependen de Open-Meteo ni de la tabla de ediciones. El reloj se fija el 1 de diciembre de
 * 2026 a las 10:00 de Colombia.
 */
const NOW = new Date('2026-12-01T15:00:00Z');
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const climate = {
  mode: 'typical',
  from: '2027-02-01',
  to: '2027-02-28',
  source: 'Open-Meteo (CC BY 4.0)',
  places: [
    { key: 'sitios/monserrate', max: 16, min: 6, rain: null, rainyDays: 9 },
    { key: 'sitios/valle-de-cocora', max: 18, min: 8, rain: null, rainyDays: 14 },
    { key: 'sitios/plaza-de-bolivar-de-bogota', max: 19, min: 8, rain: null, rainyDays: 8 },
    { key: 'sitios/ciudad-amurallada-de-cartagena', max: 32, min: 25, rain: null, rainyDays: 1 },
    { key: 'sitios/parque-tayrona', max: 31, min: 23, rain: null, rainyDays: 2 },
  ],
};
const editions = {
  coverageEnd: '2027-12-31',
  editions: [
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

async function setup(page: Page, climateStatus = 200) {
  await page.clock.setFixedTime(NOW);
  await page.route('**/ViajaCol/api/clima/**', (route) =>
    climateStatus === 200
      ? route.fulfill({ json: climate })
      : route.fulfill({ status: climateStatus, json: { error: 'unavailable' } }),
  );
  await page.route('**/ViajaCol/api/fiestas', (route) => route.fulfill({ json: editions }));
}

async function answer(page: Page, climateName = 'Frío', interest = 'Cultura e historia') {
  await page.getByLabel('Fecha de inicio').fill('2027-02-05');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('radio', { name: new RegExp(`^${climateName}`) }).check();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('checkbox', { name: interest }).check();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('radio', { name: 'Una semana' }).check();
  await page.getByRole('button', { name: 'Ver sugerencias' }).click();
}

test.describe('recomendador', () => {
  test('del menú a las sugerencias en cuatro pasos (US1, US4)', async ({ page }) => {
    await setup(page);
    await page.goto('sitios');
    await page.getByRole('navigation').getByRole('link', { name: 'Ideas', exact: true }).click();
    await expect(page).toHaveURL(/\/ViajaCol\/recomendador$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Recomendador' })).toBeVisible();

    await page.getByLabel('Fecha de inicio').fill('2027-02-05');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.getByText('Paso 2 de 4')).toBeVisible();
    await expect(page.getByRole('radio', { name: /^Frío.*3 lugares/ })).toBeVisible();
    await expect(page.getByRole('radio', { name: /^Cálido.*2 lugares/ })).toBeVisible();
    await page.getByRole('button', { name: 'Atrás' }).click();
    await expect(page.getByLabel('Fecha de inicio')).toHaveValue('2027-02-05');

    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('radio', { name: /^Frío/ }).check();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('checkbox', { name: 'Cultura e historia' }).check();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('radio', { name: 'Una semana' }).check();
    await page.getByRole('button', { name: 'Ver sugerencias' }).click();

    await expect(page.getByRole('heading', { level: 2, name: 'Tus sugerencias' })).toBeFocused();
    await expect(page.getByText(/^2 regiones para tu viaje/)).toBeVisible();
    const first = page
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { level: 3 }) })
      .first();
    await expect(first.getByRole('heading', { level: 3 })).toHaveText('Andina');
    await expect(first.getByText(/Clima típico: 18 °C de máxima/)).toBeVisible();
    await expect(first.getByRole('link', { name: 'Monserrate' })).toBeVisible();
    // La segunda región es el Caribe, y el carnaval cae en esas fechas: sale aunque no se pidieron fiestas.
    await expect(page.getByRole('link', { name: 'Carnaval de Barranquilla' })).toBeVisible();
  });

  test('valida cada paso antes de avanzar', async ({ page }) => {
    await setup(page);
    await page.goto('recomendador');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    // El anunciador de rutas de Next.js también tiene role="alert": se busca el error por su id.
    await expect(page.locator('#recomendador-error')).toHaveText(
      'Elige una fecha entre hoy y dentro de un año.',
    );
    await page.getByLabel('Fecha de inicio').fill('2026-11-30');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.locator('#recomendador-error')).not.toBeEmpty();
    await page.getByLabel('Fecha de inicio').fill('2027-02-05');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.locator('#recomendador-error')).toHaveText('Elige un clima.');
  });

  test('con fiestas, la del Caribe en esas fechas sale con su edición (US2)', async ({ page }) => {
    await setup(page);
    await page.goto('recomendador');
    await answer(page, 'Cálido', 'Fiestas');
    await expect(page.getByRole('link', { name: 'Carnaval de Barranquilla' })).toBeVisible();
    await expect(page.getByText('6 a 9 de feb')).toBeVisible();
  });

  test('cada sugerencia se agrega al borrador sin cuenta (US2)', async ({ page }) => {
    await setup(page);
    await page.goto('recomendador');
    await answer(page);
    await page.getByRole('button', { name: 'Agregar a Mi viaje' }).first().click();
    await expect(page.getByText('Guardado en tu borrador.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Crear viaje con estas fechas' })).toHaveCount(0);
  });

  test('sin clima igual sugiere y lo dice (US3, SC-005)', async ({ page }) => {
    await setup(page, 503);
    await page.goto('recomendador');
    await page.getByLabel('Fecha de inicio').fill('2027-02-05');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.getByText(/El clima no está disponible ahora/)).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole('radio', { name: /^Frío/ }).check();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('checkbox', { name: 'Naturaleza' }).check();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('radio', { name: 'Una semana' }).check();
    await page.getByRole('button', { name: 'Ver sugerencias' }).click();
    await expect(page.getByText(/Sin datos de clima/)).toBeVisible({ timeout: 8000 });
    await expect(page.getByRole('heading', { level: 3 })).toHaveCount(2);
  });

  test('«Mi viaje» vacío enlaza el recomendador (US4)', async ({ page }) => {
    await setup(page);
    await page.goto('mi-viaje');
    await page.getByRole('link', { name: 'Prueba el recomendador' }).click();
    await expect(page).toHaveURL(/\/ViajaCol\/recomendador$/);
  });

  test('en inglés', async ({ page }) => {
    await setup(page);
    await page.goto('en/recomendador');
    await expect(page.getByRole('heading', { level: 1, name: 'Recommender' })).toBeVisible();
    await expect(page.getByText('Step 1 of 4')).toBeVisible();
  });

  test('axe no encuentra violaciones en los pasos ni en las sugerencias (SC-003)', async ({
    page,
  }) => {
    await setup(page);
    await page.goto('recomendador');
    let results = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(results.violations).toEqual([]);
    await page.getByLabel('Fecha de inicio').fill('2027-02-05');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.getByRole('radio', { name: /^Frío.*3 lugares/ })).toBeVisible();
    results = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(results.violations).toEqual([]);
    await page.getByRole('button', { name: 'Atrás' }).click();
    await answer(page);
    await expect(page.getByRole('heading', { level: 2, name: 'Tus sugerencias' })).toBeVisible();
    results = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(results.violations).toEqual([]);
  });
});
