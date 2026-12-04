import AxeBuilder from '@axe-core/playwright';
import { type Page, expect, test } from '@playwright/test';

/**
 * Mapa de sitios (spec 008). La señal de que three.js llegó es `window.__THREE__`, que three define al
 * cargarse (research D-08).
 */
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// Las pruebas del mapa (póster SVG, GeoJSON y 3D) corren en orden en un solo worker: varias a la vez,
// junto con las dos zonas del sitio compuesto (spec 014), saturan la máquina y la carga pasa de 30 s.
test.describe.configure({ mode: 'default' });

// Sin GPU (CI), Chrome necesita SwiftShader para WebGL (research D-08). Va arriba: cambia el navegador.
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

const threeLoaded = (page: Page) =>
  page.evaluate(() => (window as unknown as { __THREE__?: string }).__THREE__ ?? null);
const list = (page: Page) => page.getByRole('list', { name: 'Sitios del mapa' });
const pins = (page: Page) => page.locator('svg g[data-slug]');

async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
}

test.describe('US1 · Ver los sitios en el mapa y elegir uno', () => {
  test('el póster muestra 30 marcadores y la lista, sin descargar el 3D', async ({ page }) => {
    await page.goto('mapa');
    await expect(page.getByRole('heading', { level: 1, name: 'Mapa de sitios' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ver en 3D' })).toBeEnabled();
    await expect(pins(page)).toHaveCount(30);
    await expect(list(page).getByRole('listitem')).toHaveCount(30);
    await expect(page.getByText('30 sitios de 30')).toBeVisible();
    expect(await threeLoaded(page)).toBeNull();
    await expectNoViolations(page);
  });

  test('elegir en la lista resalta el marcador y «Ver ficha» abre la ventana', async ({ page }) => {
    await page.goto('mapa');
    const cocora = list(page).getByRole('button', { name: /^Valle de Cocora/ });
    await cocora.click();
    await expect(cocora).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('svg g[data-slug="valle-de-cocora"]')).toHaveAttribute(
      'data-selected',
      'true',
    );
    await expect(page).toHaveURL(/\/mapa\?sitio=valle-de-cocora$/);
    await page.getByRole('link', { name: 'Ver ficha de Valle de Cocora' }).click();
    await expect(page.getByRole('dialog', { name: 'Valle de Cocora' })).toBeVisible();
    await expect(page).toHaveURL(/\/sitios\/valle-de-cocora$/);
  });

  test('un marcador elige el sitio en la lista y la URL lo conserva', async ({ page }) => {
    await page.goto('mapa');
    await page.locator('svg g[data-slug="cano-cristales"]').click();
    await expect(list(page).getByRole('button', { name: /^Caño Cristales/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.reload();
    await expect(list(page).getByRole('button', { name: /^Caño Cristales/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

test.describe('US2 · Filtros compartidos con Sitios', () => {
  test('de la lista al mapa y de vuelta con la región puesta', async ({ page }) => {
    await page.goto('sitios');
    await page.getByRole('button', { name: 'Caribe', exact: true }).click();
    await expect(page).toHaveURL(/\/sitios\?region=caribe$/);
    await page.getByRole('link', { name: 'Ver en el mapa' }).click();
    await expect(page).toHaveURL(/\/mapa\?region=caribe$/);
    await expect(list(page).getByRole('listitem')).toHaveCount(6);
    await expect(page.locator('svg g[data-dimmed="true"]')).toHaveCount(24);
    await expect(page.getByRole('button', { name: 'Caribe', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Tras la navegación suave, Next.js cambia el <title> un instante después del contenido; axe se corre
    // con el título nuevo (el SVG tiene sus propios <title>, que no cuentan como título del documento).
    await expect(page).toHaveTitle(/Mapa de sitios/);
    await expectNoViolations(page);
    await page.getByRole('link', { name: 'Ver como lista' }).click();
    await expect(page).toHaveURL(/\/sitios\?region=caribe$/);
    await expect(page.getByRole('main').getByRole('article')).toHaveCount(6);
  });

  test('un filtro que deja por fuera el sitio elegido lo suelta', async ({ page }) => {
    await page.goto('mapa?sitio=valle-de-cocora');
    await expect(list(page).getByRole('button', { name: /^Valle de Cocora/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('button', { name: 'Caribe', exact: true }).click();
    await expect(page).toHaveURL(/\/mapa\?region=caribe$/);
    await expect(list(page).locator('[aria-pressed="true"]')).toHaveCount(0);
  });

  test('sin resultados se ofrece quitar los filtros', async ({ page }) => {
    await page.goto('mapa?q=zzzz');
    await expect(page.getByText('No hay sitios con esos filtros.')).toBeVisible();
    await page.getByRole('button', { name: 'Quitar filtros' }).last().click();
    await expect(list(page).getByRole('listitem')).toHaveCount(30);
  });
});

test.describe('US3 · El 3D llega solo cuando se pide', () => {
  test('«Ver en 3D» descarga three, muestra la escena y sincroniza los clics', async ({ page }) => {
    // SwiftShader dibuja en la CPU: en CI la escena tarda más que en un equipo con GPU.
    test.setTimeout(90_000);
    await page.goto('mapa');
    await expect(page.getByRole('button', { name: 'Ver en 3D' })).toBeEnabled();
    expect(await threeLoaded(page)).toBeNull();

    await page.getByRole('button', { name: 'Ver en 3D' }).click();
    await expect(page.getByTestId('map-message')).toHaveText(/Mapa 3D listo/, { timeout: 20_000 });
    expect(await threeLoaded(page)).not.toBeNull();
    const canvas = page.getByTestId('map-3d').locator('canvas');
    await expect(canvas).toBeVisible();
    await expectNoViolations(page);

    // El centro de la escena es el centro del país: el clic elige un departamento o un marcador.
    await canvas.click();
    await expect(page).toHaveURL(/[?&](region|sitio)=/);

    await page.getByRole('button', { name: 'Ver en 2D' }).click();
    await expect(page.getByTestId('map-3d')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Ver en 3D' })).toBeFocused();
  });

  test('sin WebGL avisa y el mapa sigue en 2D', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto('mapa');
    await page.getByRole('button', { name: 'Ver en 3D' }).click();
    await expect(page.getByTestId('map-message')).toHaveText(
      'Este navegador no puede mostrar el mapa en 3D. Sigue disponible en 2D.',
    );
    await expect(page.getByTestId('map-3d')).toHaveCount(0);
    expect(await threeLoaded(page)).toBeNull();
  });
});

test.describe('US4 · Datos abiertos e inglés', () => {
  test('el GeoJSON de los sitios se publica con 30 puntos', async ({ request }) => {
    const response = await request.get('geo/sitios.geojson');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/geo+json');
    const data = (await response.json()) as { features: unknown[] };
    expect(data.features).toHaveLength(30);
  });

  test('el mapa en inglés', async ({ page }) => {
    await page.goto('en/mapa');
    await expect(page.getByRole('heading', { level: 1, name: 'Sites map' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View in 3D' })).toBeEnabled();
    await expect(
      page.getByRole('list', { name: 'Sites on the map' }).getByRole('listitem'),
    ).toHaveCount(30);
    await expectNoViolations(page);
  });
});
