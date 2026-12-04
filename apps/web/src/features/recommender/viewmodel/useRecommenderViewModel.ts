'use client';

import { useQuery } from '@tanstack/react-query';
import { useReducer } from 'react';
import { dayDate } from '@/domain/trip';
import { editionsQuery } from '@/features/festival-calendar/model/editionsQuery';
import { useNow } from '@/features/festival-countdown/viewmodel/useNow';
import { todayInColombia } from '@viajacol/shell/lib/dates';
import { climateQuery } from '../model/climateQuery';
import {
  type ClimatePreference,
  type Duration,
  type Interest,
  type RecommenderCatalog,
  floorCounts,
  recommend,
} from '../model/recommend';

export const TOTAL_STEPS = 4;
/** La fecha de inicio va de hoy a un año después (FR-002). */
export const MAX_AHEAD_DAYS = 365;
/** El paso 2 muestra el clima de la primera semana; las sugerencias usan los días elegidos. */
const PREVIEW_DAYS = 7;

export type Step = 1 | 2 | 3 | 4 | 'results';
export type StepError = 'start' | 'climate' | 'interests' | 'days';
export type RecommenderState = {
  step: Step;
  start: string;
  climate: ClimatePreference | null;
  interests: Interest[];
  days: Duration | null;
  error: StepError | null;
};
export type RecommenderAction =
  | { type: 'start'; value: string }
  | { type: 'climate'; value: ClimatePreference }
  | { type: 'interest'; value: Interest }
  | { type: 'days'; value: Duration }
  | { type: 'next'; today: string | null }
  | { type: 'back' }
  | { type: 'restart' };

export const initialRecommenderState: RecommenderState = {
  step: 1,
  start: '',
  climate: null,
  interests: [],
  days: null,
  error: null,
};

export function validStart(start: string, today: string | null): boolean {
  if (today === null || !/^\d{4}-\d{2}-\d{2}$/.test(start)) return false;
  return start >= today && start <= dayDate(today, MAX_AHEAD_DAYS);
}

function stepError(state: RecommenderState, today: string | null): StepError | null {
  switch (state.step) {
    case 1:
      return validStart(state.start, today) ? null : 'start';
    case 2:
      return state.climate ? null : 'climate';
    case 3:
      return state.interests.length ? null : 'interests';
    case 4:
      return state.days ? null : 'days';
    default:
      return null;
  }
}

/** Estado local del asistente (research D-06): cada acción devuelve un estado nuevo. */
export function recommenderReducer(
  state: RecommenderState,
  action: RecommenderAction,
): RecommenderState {
  switch (action.type) {
    case 'start':
      return { ...state, start: action.value, error: null };
    case 'climate':
      return { ...state, climate: action.value, error: null };
    case 'interest': {
      const chosen = state.interests.includes(action.value);
      const interests = chosen
        ? state.interests.filter((interest) => interest !== action.value)
        : [...state.interests, action.value];
      return { ...state, interests, error: null };
    }
    case 'days':
      return { ...state, days: action.value, error: null };
    case 'next': {
      if (state.step === 'results') return state;
      const error = stepError(state, action.today);
      if (error) return { ...state, error };
      const step: Step = state.step === 4 ? 'results' : ((state.step + 1) as Step);
      return { ...state, step, error: null };
    }
    case 'back':
      if (state.step === 1) return state;
      return {
        ...state,
        step: state.step === 'results' ? 4 : ((state.step - 1) as Step),
        error: null,
      };
    case 'restart':
      return initialRecommenderState;
  }
}

export type ClimateStatus = 'idle' | 'loading' | 'ready' | 'unavailable';

/**
 * ViewModel del recomendador (spec 009). Une el estado local de los pasos con dos estados remotos: el
 * clima de `/api/clima` y las ediciones de las fiestas (la misma consulta del calendario). Las
 * sugerencias son estado derivado: las calcula el modelo cuando las dos consultas terminan, con o sin
 * clima (FR-011).
 */
export function useRecommenderViewModel(catalog: RecommenderCatalog) {
  const [state, dispatch] = useReducer(recommenderReducer, initialRecommenderState);
  const now = useNow();
  const today = now === null ? null : todayInColombia(new Date(now));

  const hasStart = state.step !== 1;
  const atResults = state.step === 'results';
  const preview = useQuery({ ...climateQuery(state.start, PREVIEW_DAYS), enabled: hasStart });
  const final = useQuery({
    ...climateQuery(state.start, state.days ?? PREVIEW_DAYS),
    enabled: atResults,
  });
  const editions = useQuery({ ...editionsQuery, enabled: atResults });

  const current = atResults ? final : preview;
  const climateData = current.data ?? null;
  const climateStatus: ClimateStatus = !hasStart
    ? 'idle'
    : climateData
      ? 'ready'
      : current.isError
        ? 'unavailable'
        : 'loading';

  const settled = (query: { data: unknown; isError: boolean }) =>
    query.data !== undefined || query.isError;
  const recommendation =
    atResults && state.climate && state.days && settled(final) && settled(editions)
      ? recommend(
          {
            start: state.start,
            climate: state.climate,
            interests: state.interests,
            days: state.days,
          },
          catalog,
          final.data ?? null,
          editions.data?.editions ?? [],
        )
      : null;

  return {
    step: state.step,
    totalSteps: TOTAL_STEPS,
    start: state.start,
    climateChoice: state.climate,
    interests: state.interests,
    days: state.days,
    error: state.error,
    today,
    maxStart: today === null ? null : dayDate(today, MAX_AHEAD_DAYS),
    climate: {
      status: climateStatus,
      mode: climateData?.mode ?? null,
      counts: floorCounts(climateData),
      source: climateData?.source ?? null,
    },
    recommendation,
    setStart: (value: string) => dispatch({ type: 'start', value }),
    setClimate: (value: ClimatePreference) => dispatch({ type: 'climate', value }),
    toggleInterest: (value: Interest) => dispatch({ type: 'interest', value }),
    setDays: (value: Duration) => dispatch({ type: 'days', value }),
    next: () => dispatch({ type: 'next', today }),
    back: () => dispatch({ type: 'back' }),
    restart: () => dispatch({ type: 'restart' }),
  };
}

export type RecommenderViewModel = ReturnType<typeof useRecommenderViewModel>;
