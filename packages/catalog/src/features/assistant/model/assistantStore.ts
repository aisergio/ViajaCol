import {
  ASSISTANT_MAX_ASSISTANT_CHARS,
  ASSISTANT_MAX_TURNS,
  type AssistantCard,
  type AssistantTurn,
} from '@viajacol/contracts/asistente';
import { create } from 'zustand';
import { createJSONStorage, devtools, persist } from 'zustand/middleware';

/**
 * Conversación del asistente en esta pestaña (spec 012, FR-003; data-model.md: conversación en el cliente).
 * Es estado global compartido: sobrevive a la navegación entre páginas y zonas (mismo origen) porque vive en
 * `sessionStorage`, y se borra al cerrar la pestaña o con «Nueva conversación». Nada se guarda en el servidor.
 */
export const ASSISTANT_STORAGE_KEY = 'viajacol:asistente';

export type TurnStatus = 'ok' | 'streaming' | 'incompleta' | 'error';

export type TurnError =
  | { key: 'limite'; minutes: number }
  | { key: 'limiteDia' | 'sitio' | 'noDisponible' | 'entrada' | 'red' | 'proveedor' | 'tiempo' };

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  status: TurnStatus;
  cards: AssistantCard[];
  error: TurnError | null;
}

type AssistantState = {
  turns: ChatTurn[];
  addTurn: (role: ChatTurn['role'], content: string, status?: TurnStatus) => string;
  appendDelta: (id: string, text: string) => void;
  setCards: (id: string, cards: AssistantCard[]) => void;
  finish: (id: string, status: 'ok' | 'incompleta') => void;
  fail: (id: string, error: TurnError) => void;
  removeTurns: (ids: readonly string[]) => void;
  reset: () => void;
};

let counter = 0;
const newId = () => `t${Date.now().toString(36)}${(counter++).toString(36)}`;

const update = (turns: ChatTurn[], id: string, patch: (turn: ChatTurn) => Partial<ChatTurn>) =>
  turns.map((turn) => (turn.id === id ? { ...turn, ...patch(turn) } : turn));

export const useAssistantStore = create<AssistantState>()(
  devtools(
    persist(
      (set) => ({
        turns: [],
        addTurn: (role, content, status = 'ok') => {
          const id = newId();
          set(
            (state) => ({
              turns: [...state.turns, { id, role, content, status, cards: [], error: null }],
            }),
            false,
            'assistant/addTurn',
          );
          return id;
        },
        appendDelta: (id, text) =>
          set(
            (state) => ({
              turns: update(state.turns, id, (turn) => ({ content: turn.content + text })),
            }),
            false,
            'assistant/appendDelta',
          ),
        setCards: (id, cards) =>
          set(
            (state) => ({ turns: update(state.turns, id, () => ({ cards })) }),
            false,
            'assistant/setCards',
          ),
        finish: (id, status) =>
          set(
            (state) => ({ turns: update(state.turns, id, () => ({ status })) }),
            false,
            'assistant/finish',
          ),
        fail: (id, error) =>
          set(
            (state) => ({ turns: update(state.turns, id, () => ({ status: 'error', error })) }),
            false,
            'assistant/fail',
          ),
        removeTurns: (ids) =>
          set(
            (state) => ({ turns: state.turns.filter((turn) => !ids.includes(turn.id)) }),
            false,
            'assistant/removeTurns',
          ),
        reset: () => set({ turns: [] }, false, 'assistant/reset'),
      }),
      {
        name: ASSISTANT_STORAGE_KEY,
        storage: createJSONStorage(() => sessionStorage),
        partialize: (state) => ({ turns: state.turns }),
        // Una respuesta que se estaba recibiendo al recargar queda como incompleta.
        merge: (persisted, current) => {
          const turns = ((persisted as { turns?: ChatTurn[] } | undefined)?.turns ?? []).map(
            (turn) =>
              turn.status === 'streaming' ? { ...turn, status: 'incompleta' as const } : turn,
          );
          return { ...current, turns };
        },
        skipHydration: true,
      },
    ),
    { name: 'assistant', enabled: process.env.NODE_ENV === 'development' },
  ),
);

/**
 * Historial que viaja al servidor: los últimos turnos completos (sin errores ni vacíos), con las respuestas
 * recortadas al máximo del contrato y el último turno de la persona.
 */
export function historyForRequest(turns: readonly ChatTurn[]): AssistantTurn[] {
  const complete = turns.filter(
    (turn) =>
      turn.status !== 'error' && turn.status !== 'streaming' && turn.content.trim().length > 0,
  );
  const lastUser = complete.findLastIndex((turn) => turn.role === 'user');
  return complete
    .slice(0, lastUser + 1)
    .slice(-ASSISTANT_MAX_TURNS)
    .map((turn) =>
      turn.role === 'user'
        ? { role: 'user', content: turn.content }
        : { role: 'assistant', content: turn.content.slice(0, ASSISTANT_MAX_ASSISTANT_CHARS) },
    );
}
