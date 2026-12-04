import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SpeculationRules } from './SpeculationRules';

afterEach(() => vi.unstubAllEnvs());

function rulesOf(markup: string) {
  const json = /<script type="speculationrules">([\s\S]*)<\/script>/.exec(markup)?.[1] ?? '';
  return JSON.parse(json) as { prerender: { eagerness: string; where: unknown }[] };
}

describe('SpeculationRules', () => {
  it('en web prepara las páginas de eventos con intención moderada', () => {
    vi.stubEnv('ZONE', 'web');
    const rules = rulesOf(renderToStaticMarkup(<SpeculationRules />));
    expect(rules.prerender[0]?.eagerness).toBe('moderate');
    const text = JSON.stringify(rules);
    expect(text).toContain('/ViajaCol/fiestas*');
    expect(text).toContain('/ViajaCol/en/calendario*');
  });

  it('en eventos excluye sus rutas y las privadas', () => {
    vi.stubEnv('ZONE', 'eventos');
    const text = JSON.stringify(rulesOf(renderToStaticMarkup(<SpeculationRules />)));
    for (const excluded of [
      '/ViajaCol/fiestas*',
      '/ViajaCol/entrar*',
      '/ViajaCol/salir*',
      '/ViajaCol/mi-viaje*',
    ])
      expect(text).toContain(excluded);
  });

  it('el JSON no puede cerrar el <script>', () => {
    vi.stubEnv('ZONE', 'web');
    const markup = renderToStaticMarkup(<SpeculationRules />);
    expect(markup.match(/<\/script>/g)).toHaveLength(1);
  });
});
