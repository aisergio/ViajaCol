import { describe, expect, it, vi } from 'vitest';
import { assistantLogLine, logAssistant } from './log';

const entry = {
  zone: 'guias',
  locale: 'es',
  provider: 'workers-ai',
  outcome: 'ok' as const,
  firstMs: 820,
  totalMs: 3100,
  inChars: 38,
  outChars: 512,
  cards: 2,
  session: true,
};

describe('registro del asistente', () => {
  it('escribe una línea JSON con el evento y los datos de operación', () => {
    expect(JSON.parse(assistantLogLine(entry))).toEqual({ event: 'asistente', ...entry });
  });

  it('no deja pasar campos que no son de operación, como el texto', () => {
    const line = assistantLogLine({
      ...entry,
      ...({ text: '¿Dónde vivo?', answer: 'secreto' } as object),
    });
    expect(line).not.toContain('¿Dónde vivo?');
    expect(line).not.toContain('secreto');
  });

  it('incluye el alcance del límite cuando existe y usa console.log por defecto', () => {
    const write = vi.fn();
    logAssistant({ ...entry, outcome: 'limite', scope: 'minuto' }, write);
    expect(JSON.parse(write.mock.calls[0]![0] as string)).toMatchObject({
      outcome: 'limite',
      scope: 'minuto',
    });
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    logAssistant(entry);
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });
});
