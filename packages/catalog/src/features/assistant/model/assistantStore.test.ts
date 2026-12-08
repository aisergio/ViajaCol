import { beforeEach, describe, expect, it } from 'vitest';
import {
  ASSISTANT_STORAGE_KEY,
  type ChatTurn,
  historyForRequest,
  useAssistantStore,
} from './assistantStore';

const store = () => useAssistantStore.getState();

describe('assistantStore', () => {
  beforeEach(() => {
    sessionStorage.clear();
    store().reset();
  });

  it('agrega turnos, recibe texto por partes y lo cierra con tarjetas', () => {
    store().addTurn('user', '¿Qué platos tiene el Pacífico?');
    const id = store().addTurn('assistant', '', 'streaming');
    store().appendDelta(id, 'El encocado ');
    store().appendDelta(id, '[1]');
    store().setCards(id, [
      {
        kind: 'plato',
        slug: 'encocado',
        name: 'Encocado',
        region: 'Pacífica',
        href: '/ViajaCol/platos/encocado',
        addable: true,
        window: null,
      },
    ]);
    store().finish(id, 'ok');
    const turn = store().turns.at(-1)!;
    expect(turn).toMatchObject({ content: 'El encocado [1]', status: 'ok' });
    expect(turn.cards).toHaveLength(1);
  });

  it('marca errores y borra turnos y conversaciones', () => {
    const user = store().addTurn('user', 'hola');
    const id = store().addTurn('assistant', '', 'streaming');
    store().fail(id, { key: 'limite', minutes: 2 });
    expect(store().turns.at(-1)).toMatchObject({
      status: 'error',
      error: { key: 'limite', minutes: 2 },
    });
    store().removeTurns([user, id]);
    expect(store().turns).toEqual([]);
    store().addTurn('user', 'otra');
    store().reset();
    expect(store().turns).toEqual([]);
  });

  it('guarda la conversación en sessionStorage y deja las respuestas a medias como incompletas', async () => {
    store().addTurn('user', 'hola');
    store().addTurn('assistant', 'a medias', 'streaming');
    const raw = sessionStorage.getItem(ASSISTANT_STORAGE_KEY)!;
    expect(JSON.parse(raw).state.turns).toHaveLength(2);
    // Como otra página de otra zona en la misma pestaña: el store arranca vacío y lee lo guardado.
    useAssistantStore.setState({ turns: [] });
    sessionStorage.setItem(ASSISTANT_STORAGE_KEY, raw);
    await useAssistantStore.persist.rehydrate();
    expect(store().turns.map((turn) => turn.status)).toEqual(['ok', 'incompleta']);
  });
});

describe('historyForRequest', () => {
  const turn = (
    role: ChatTurn['role'],
    content: string,
    status: ChatTurn['status'] = 'ok',
  ): ChatTurn => ({
    id: content,
    role,
    content,
    status,
    cards: [],
    error: null,
  });

  it('manda los últimos 6 turnos completos, terminando en la persona', () => {
    const turns = [
      turn('user', 'u1'),
      turn('assistant', 'a1'),
      turn('user', 'u2'),
      turn('assistant', 'error', 'error'),
      turn('user', 'u3'),
      turn('assistant', 'a3', 'incompleta'),
      turn('user', 'u4'),
      turn('assistant', 'a4'),
      turn('user', 'u5'),
      turn('assistant', '', 'streaming'),
    ];
    expect(historyForRequest(turns)).toEqual([
      { role: 'user', content: 'u2' },
      { role: 'user', content: 'u3' },
      { role: 'assistant', content: 'a3' },
      { role: 'user', content: 'u4' },
      { role: 'assistant', content: 'a4' },
      { role: 'user', content: 'u5' },
    ]);
  });

  it('recorta las respuestas largas al máximo del contrato', () => {
    const history = historyForRequest([
      turn('user', 'u'),
      turn('assistant', 'x'.repeat(1500)),
      turn('user', 'v'),
    ]);
    expect(history[1]?.content).toHaveLength(1200);
  });
});
