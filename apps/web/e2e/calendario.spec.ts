import AxeBuilder from '@axe-core/playwright';
import { type Page, type Route, expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Calendario de fiestas (spec 005). En CI no hay tabla de ediciones: el servidor dibuja el calendario
 * con la semilla de Terraform (research D-11), y las pruebas interceptan `/api/fiestas`, que piden el
 * refresco del cliente y la ficha, con esa misma semilla sin la regla (contrato `api.md`). El reloj
 * del navegador se fija el 1 de diciembre de 2026 a las 10:00 de Colombia.
 */
type SeedEdition = {
  festival: string;
  start: string;
  end: string;
  status: 'confirmed' | 'estimated';
  source: string;
  rule: string | null;
  note: { es: string; en: string } | null;
};

const seed = JSON.parse(
  readFileSync(path.resolve(__dirname, '../../../infra/live/seeds/festival-editions.json'), 'utf8'),
) as SeedEdition[];

const body = {
  coverageEnd: '2027-12-31',
  editions: seed.map(({ festival, start, end, status, source, note }) => ({
    festival,
    start,
    end,
    status,
    source,
    note: note ?? null,
  })),
};

const NOW = new Date('2026-12-01T15:00:00Z');
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function withEditions(page: Page, handler?: (route: Route) => Promise<void>) {
  await page.clock.setFixedTime(NOW);
  await page.route(
    '**/ViajaCol/api/fiestas',
    handler ?? ((route) => route.fulfill({ json: body })),
  );
}

const monthHeadings = (page: Page) => page.getByRole('heading', { level: 2 });

test.describe('US1 · Las fiestas mes a mes', () => {
  test('doce meses desde el actual, con la próxima fiesta y su cuenta regresiva', async ({
    page,
  }) => {
    await withEditions(page);
    await page.goto('calendario');

    await expect(
      page.getByRole('heading', { level: 1, name: 'Calendario de fiestas' }),
    ).toBeVisible();
    await expect(monthHeadings(page)).toHaveCount(12);
    await expect(monthHeadings(page).first()).toHaveText('Diciembre de 2026');
    await expect(monthHeadings(page).last()).toHaveText('Noviembre de 2027');

    const december = page.getByRole('region', { name: 'Diciembre de 2026' });
    await expect(december.getByRole('heading', { level: 3 })).toHaveText([
      'Festival de Luces de Villa de Leyva',
      'Feria de Cali',
    ]);
    await expect(page.getByText('Próxima fiesta')).toBeVisible();
    await expect(page.getByText('Faltan 4 días')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'fiestas' })).toHaveText('24 fiestas');
  });

  test('las fechas estimadas lo dicen y cada tarjeta enlaza su fuente', async ({ page }) => {
    await withEditions(page);
    await page.goto('calendario');

    const manizales = page.getByRole('listitem').filter({ hasText: 'Feria de Manizales' });
    await expect(manizales.getByText('Fechas estimadas')).toBeVisible();
    const cali = page.getByRole('listitem').filter({ hasText: 'Feria de Cali' });
    await expect(cali.getByText('Fechas estimadas')).toHaveCount(0);
    await expect(cali.getByRole('link', { name: 'Fuente de las fechas' })).toHaveAttribute(
      'href',
      /^https:\/\/www\.cali\.gov\.co\//,
    );
  });

  test('en inglés, los meses, las fechas y la cuenta regresiva salen en inglés', async ({
    page,
  }) => {
    await withEditions(page);
    await page.goto('en/calendario');

    await expect(page.getByRole('heading', { level: 1, name: 'Festival calendar' })).toBeVisible();
    await expect(monthHeadings(page).first()).toHaveText('December 2026');
    await expect(page.getByText('4 days to go')).toBeVisible();
  });
});

test.describe('US2 · Filtros en la URL', () => {
  test('la región va a la URL, sobrevive a la recarga y «atrás» la deshace', async ({ page }) => {
    await withEditions(page);
    await page.goto('calendario');
    await expect(monthHeadings(page)).toHaveCount(12);

    await page.getByRole('button', { name: 'Caribe', exact: true }).click();
    await expect(page).toHaveURL(/region=caribe/);
    await expect(
      page.getByRole('heading', { level: 3, name: 'Carnaval de Barranquilla' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Feria de Cali' })).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('button', { name: 'Caribe', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await page.goBack();
    await expect(page).not.toHaveURL(/region=/);
    await expect(monthHeadings(page)).toHaveCount(12);
  });

  test('mes y UNESCO se combinan; sin resultados se pueden quitar los filtros', async ({
    page,
  }) => {
    await withEditions(page);
    await page.goto('calendario?mes=2&unesco=true');

    await expect(monthHeadings(page)).toHaveText(['Febrero de 2027']);
    await expect(page.getByRole('heading', { level: 3 })).toHaveText(['Carnaval de Barranquilla']);

    // En febrero hay fiestas del Caribe y de la Amazonía (Carnaval del Perdón), no del Pacífico.
    await page.goto('calendario?mes=2&region=pacifica');
    await expect(page.getByText('No hay fiestas con estos filtros.')).toBeVisible();
    await page.getByRole('button', { name: 'Quitar filtros' }).last().click();
    await expect(monthHeadings(page)).toHaveCount(12);
  });

  test('los valores inválidos se ignoran', async ({ page }) => {
    await withEditions(page);
    await page.goto('calendario?region=marte&mes=13&unesco=quizas');
    await expect(monthHeadings(page)).toHaveCount(12);
  });
});

test.describe('US3 · Cuenta regresiva en la ficha', () => {
  test('la ficha muestra la próxima edición y cuánto falta', async ({ page }) => {
    await withEditions(page);
    await page.goto('fiestas/carnaval-de-barranquilla');

    const next = page.getByTestId('proxima-edicion');
    await expect(next).toContainText('Próxima edición');
    await expect(next).toContainText('Faltan 67 días');
    await expect(next).toContainText('Hora de Colombia');
  });
});

test.describe('Sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  // Chromium sigue tratando `<noscript>` como texto cuando Playwright apaga JavaScript, así que el
  // aviso no se puede ver aquí; los filtros deshabilitados sí.
  test('se ven los meses y las tarjetas, con los filtros deshabilitados', async ({ page }) => {
    await page.goto('calendario');

    await expect(monthHeadings(page)).toHaveCount(12);
    await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Caribe', exact: true })).toBeDisabled();
  });
});

test.describe('US4 · Agregar a «Mi viaje» desde el calendario', () => {
  test('sin sesión, la fiesta va al borrador local', async ({ page }) => {
    await withEditions(page);
    await page.goto('calendario');

    const cali = page.getByRole('listitem').filter({ hasText: 'Feria de Cali' });
    await cali.getByRole('button', { name: 'Agregar a Mi viaje' }).click();
    await expect(cali.getByText('Guardado en tu borrador.')).toBeVisible();
  });
});

test.describe('Servidor, errores, enlaces y accesibilidad', () => {
  test('el HTML ya trae las tarjetas y CloudFront lo puede guardar una hora (SC-002)', async ({
    request,
  }) => {
    const response = await request.get('calendario');
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toBe('s-maxage=3600');
    const html = await response.text();
    expect(html).toContain('Próxima fiesta');
    expect(html).toContain('Fuente de las fechas');
  });

  test('si la API falla, el calendario sigue con las fechas del servidor', async ({ page }) => {
    await withEditions(page, (route) =>
      route.fulfill({ status: 503, json: { error: 'unavailable' } }),
    );
    await page.goto('calendario');

    await expect(monthHeadings(page)).toHaveCount(12);
    await expect(page.getByText('Faltan 4 días')).toBeVisible();
    // Next.js también tiene un `role="alert"` (el anunciador de rutas): se busca el del calendario.
    await expect(
      page.getByRole('alert').filter({ hasText: 'No pudimos cargar las fechas de las fiestas.' }),
    ).toHaveCount(0);
  });

  test('sin la tabla, la API responde 503 sin caché (contrato)', async ({ request }) => {
    const response = await request.get('api/fiestas');
    expect(response.status()).toBe(503);
    expect(response.headers()['cache-control']).toBe('no-store');
  });

  test('la lista de fiestas y el pie de página enlazan el calendario', async ({ page }) => {
    await page.goto('fiestas');
    await expect(page.getByRole('link', { name: 'Ver el calendario de fiestas' })).toHaveAttribute(
      'href',
      '/ViajaCol/calendario',
    );
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: 'Calendario de fiestas' }),
    ).toHaveAttribute('href', '/ViajaCol/calendario');
  });

  for (const route of ['calendario', 'en/calendario', 'fiestas/carnaval-de-barranquilla']) {
    test(`axe no encuentra violaciones en /${route}`, async ({ page }) => {
      await withEditions(page);
      await page.goto(route);
      await expect(page.getByText(/Faltan|days to go/).first()).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(tags).analyze();
      expect(results.violations).toEqual([]);
    });
  }
});
