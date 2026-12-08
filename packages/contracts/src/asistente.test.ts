import { describe, expect, it } from 'vitest';
import {
  ASSISTANT_API,
  ASSISTANT_MAX_TURNS,
  assistantCardSchema,
  assistantErrorSchema,
  assistantEventSchema,
  assistantRequestSchema,
} from './asistente';

const ask = (content: string) => ({
  locale: 'es',
  zone: 'guias',
  messages: [{ role: 'user', content }],
});

describe('contrato asistente v1', () => {
  it('expone la ruta del servicio', () => {
    expect(ASSISTANT_API).toBe('/api/asistente');
  });

  it('acepta una pregunta válida', () => {
    expect(assistantRequestSchema.safeParse(ask('¿Qué platos tiene el Pacífico?')).success).toBe(
      true,
    );
  });

  it('rechaza mensajes vacíos, solo espacios o de más de 500 caracteres', () => {
    expect(assistantRequestSchema.safeParse(ask('')).success).toBe(false);
    expect(assistantRequestSchema.safeParse(ask('   ')).success).toBe(false);
    expect(assistantRequestSchema.safeParse(ask('a'.repeat(501))).success).toBe(false);
    expect(assistantRequestSchema.safeParse(ask('a'.repeat(500))).success).toBe(true);
  });

  it('exige que el último turno sea de la persona y limita el historial', () => {
    const turns = Array.from({ length: ASSISTANT_MAX_TURNS + 1 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: 'hola',
    }));
    expect(
      assistantRequestSchema.safeParse({ locale: 'es', zone: 'web', messages: turns }).success,
    ).toBe(false);
    expect(
      assistantRequestSchema.safeParse({
        locale: 'es',
        zone: 'web',
        messages: [
          { role: 'user', content: 'hola' },
          { role: 'assistant', content: 'hola, ¿en qué te ayudo?' },
        ],
      }).success,
    ).toBe(false);
  });

  it('limita las respuestas previas del asistente a 1.200 caracteres', () => {
    const request = {
      locale: 'en',
      zone: 'eventos',
      messages: [
        { role: 'user', content: 'hi' },
        { role: 'assistant', content: 'x'.repeat(1201) },
        { role: 'user', content: 'and?' },
      ],
    };
    expect(assistantRequestSchema.safeParse(request).success).toBe(false);
  });

  it('rechaza idiomas o zonas desconocidos', () => {
    expect(assistantRequestSchema.safeParse({ ...ask('hola'), locale: 'fr' }).success).toBe(false);
    expect(assistantRequestSchema.safeParse({ ...ask('hola'), zone: 'pasaporte' }).success).toBe(
      false,
    );
  });

  it('valida las tarjetas y sus enlaces', () => {
    const card = {
      kind: 'fiesta',
      slug: 'fiestas-de-san-pacho',
      name: 'Fiestas de San Pacho',
      region: 'Pacífica',
      href: '/ViajaCol/fiestas/fiestas-de-san-pacho',
      addable: true,
      window: { start: '2027-09-19', end: '2027-10-05' },
    };
    expect(assistantCardSchema.safeParse(card).success).toBe(true);
    expect(assistantCardSchema.safeParse({ ...card, href: 'https://otro.sitio/x' }).success).toBe(
      false,
    );
    expect(assistantCardSchema.safeParse({ ...card, slug: 'No Válido' }).success).toBe(false);
  });

  it('valida cada tipo de evento del stream', () => {
    expect(assistantEventSchema.safeParse({ type: 'delta', text: 'Hola' }).success).toBe(true);
    expect(assistantEventSchema.safeParse({ type: 'cards', cards: [] }).success).toBe(true);
    expect(assistantEventSchema.safeParse({ type: 'done', outcome: 'incompleta' }).success).toBe(
      true,
    );
    expect(assistantEventSchema.safeParse({ type: 'error', code: 'tiempo' }).success).toBe(true);
    expect(
      assistantEventSchema.safeParse({ type: 'cards', cards: Array(5).fill(null) }).success,
    ).toBe(false);
    expect(assistantEventSchema.safeParse({ type: 'otro' }).success).toBe(false);
  });

  it('valida los errores sin streaming', () => {
    expect(
      assistantErrorSchema.safeParse({ error: 'limite', scope: 'minuto', retryAfter: 42 }).success,
    ).toBe(true);
    expect(assistantErrorSchema.safeParse({ error: 'no-disponible' }).success).toBe(true);
    expect(assistantErrorSchema.safeParse({ error: 'otro' }).success).toBe(false);
  });
});
