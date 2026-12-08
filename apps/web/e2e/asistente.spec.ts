import AxeBuilder from '@axe-core/playwright';
import { type Locator, type Page, expect, test } from '@playwright/test';

/**
 * Asistente de viaje (spec 012). Corre contra el sitio compuesto con el proveedor simulado (el enrutador local
 * pone `ASSISTANT_PROVIDER=simulado`): responde con citas a los dos primeros candidatos, sin llamar a un modelo.
 */
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** El texto de la respuesta (no la región oculta que la anuncia a los lectores de pantalla). */
const answer = (dialog: Locator, text: RegExp) =>
  dialog.getByRole('paragraph').filter({ hasText: text });

async function ask(page: Page, question: string) {
  await page.getByRole('button', { name: 'Abrir el asistente de viaje' }).click();
  const dialog = page.getByRole('dialog', { name: 'Asistente de viaje' });
  await expect(dialog).toBeVisible();
  const input = dialog.getByRole('textbox', { name: 'Escribe tu pregunta' });
  await expect(input).toBeFocused();
  await input.fill(question);
  await dialog.getByRole('button', { name: 'Enviar' }).click();
  return dialog;
}

test.describe('US1 · Preguntar por el catálogo desde cualquier página', () => {
  for (const [zone, path] of [
    ['web', './sitios/valle-de-cocora'],
    ['eventos', './calendario'],
    ['guias', './guias/pacifica'],
  ] as const) {
    test(`desde la zona ${zone}, responde con tarjetas del catálogo y sin violaciones de axe`, async ({
      page,
    }) => {
      await page.goto(path);
      const dialog = await ask(page, '¿Qué platos típicos tiene el Pacífico?');
      await expect(answer(dialog, /^Según el catálogo/)).toBeVisible();
      const suggestions = dialog.getByRole('region', { name: 'Sugerencias del catálogo' });
      await expect(suggestions.getByRole('link')).toHaveCount(2);
      for (const href of await suggestions
        .getByRole('link')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')))) {
        expect(href).toMatch(/^\/ViajaCol\/(?:sitios|fiestas|platos|experiencias|guias)\//);
      }
      const results = await new AxeBuilder({ page })
        .include('[role="dialog"]')
        .withTags(tags)
        .analyze();
      expect(results.violations).toEqual([]);

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(page.getByRole('button', { name: 'Abrir el asistente de viaje' })).toBeFocused();
    });
  }

  test('en inglés responde en inglés y enlaza las páginas en inglés', async ({ page }) => {
    await page.goto('./en/guias/pacifica');
    await page.getByRole('button', { name: 'Open the travel assistant' }).click();
    const dialog = page.getByRole('dialog', { name: 'Travel assistant' });
    await dialog
      .getByRole('textbox', { name: 'Type your question' })
      .fill('What should I eat in the Pacific?');
    await dialog.getByRole('button', { name: 'Send' }).click();
    await expect(answer(dialog, /^Based on the catalog/)).toBeVisible();
    const links = dialog.getByRole('region', { name: 'Catalog suggestions' }).getByRole('link');
    await expect(links.first()).toHaveAttribute('href', /^\/ViajaCol\/en\//);
  });

  test('la conversación sigue al cambiar de zona en la misma pestaña', async ({ page }) => {
    await page.goto('./sitios/valle-de-cocora');
    const dialog = await ask(page, '¿Qué fiestas hay en el Caribe en febrero?');
    await expect(answer(dialog, /^Según el catálogo/)).toBeVisible();
    await page.goto('./guias');
    await page.getByRole('button', { name: 'Abrir el asistente de viaje' }).click();
    const again = page.getByRole('dialog', { name: 'Asistente de viaje' });
    await expect(again.getByText('¿Qué fiestas hay en el Caribe en febrero?')).toBeVisible();
    await again.getByRole('button', { name: 'Nueva conversación' }).click();
    await expect(again.getByText('Prueba con')).toBeVisible();
  });
});

test.describe('US2 · Armar el viaje con el asistente', () => {
  test('las tarjetas agregables traen «Agregar a Mi viaje»', async ({ page }) => {
    await page.goto('./guias/pacifica');
    const dialog = await ask(page, '¿Qué platos típicos tiene el Pacífico?');
    const suggestions = dialog.getByRole('region', { name: 'Sugerencias del catálogo' });
    await expect(
      suggestions.getByRole('button', { name: /Agregar a Mi viaje/ }).first(),
    ).toBeVisible();
  });
});

test.describe('Servicio del asistente', () => {
  test('la salud responde sin llamar al modelo', async ({ request }) => {
    const response = await request.get('./api/asistente');
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', zone: 'web', provider: 'simulado' });
  });

  test('rechaza peticiones de otro sitio y entradas inválidas', async ({ request }) => {
    const valid = { locale: 'es', zone: 'web', messages: [{ role: 'user', content: 'hola' }] };
    const crossSite = await request.post('./api/asistente', {
      data: valid,
      headers: { 'sec-fetch-site': 'cross-site' },
    });
    expect(crossSite.status()).toBe(403);
    const invalid = await request.post('./api/asistente', {
      data: { locale: 'fr', zone: 'web', messages: [] },
      headers: { 'sec-fetch-site': 'same-origin' },
    });
    expect(invalid.status()).toBe(400);
    expect(await invalid.json()).toEqual({ error: 'entrada' });
  });
});
