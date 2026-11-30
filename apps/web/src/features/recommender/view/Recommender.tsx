'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useRef } from 'react';
import { cn } from '@viajacol/ui';
import {
  CLIMATE_PREFERENCES,
  DURATIONS,
  INTERESTS,
  type RecommenderCatalog,
} from '../model/recommend';
import { useRecommenderViewModel } from '../viewmodel/useRecommenderViewModel';
import { RecommenderResults } from './RecommenderResults';

const option = (selected: boolean) =>
  cn(
    'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
    selected ? 'border-primary bg-primary/10' : 'border-line bg-background hover:border-primary',
  );

/**
 * Vista del recomendador (spec 009): pinta el paso que le entrega el ViewModel y le avisa cada
 * respuesta. Al cambiar de paso, el foco va al título del paso nuevo (FR-012).
 */
export function Recommender({ catalog }: { catalog: RecommenderCatalog }) {
  const t = useTranslations('recommender');
  const vm = useRecommenderViewModel(catalog);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [vm.step]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    vm.next();
  };

  if (vm.step === 'results') {
    return (
      <section aria-labelledby="recomendador-titulo" className="space-y-6">
        <h2
          id="recomendador-titulo"
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-2xl font-bold outline-none"
        >
          {t('results.title')}
        </h2>
        <RecommenderResults
          recommendation={vm.recommendation}
          climateStatus={vm.climate.status}
          climateMode={vm.climate.mode}
        />
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={vm.back}
            className="inline-flex min-h-11 items-center rounded-md border border-line px-5 font-semibold hover:border-primary"
          >
            {t('change')}
          </button>
          <button
            type="button"
            onClick={vm.restart}
            className="inline-flex min-h-11 items-center rounded-md border border-line px-5 font-semibold hover:border-primary"
          >
            {t('restart')}
          </button>
        </div>
      </section>
    );
  }

  const stepKey = (['start', 'climate', 'interests', 'days'] as const)[vm.step - 1]!;
  const errorId = 'recomendador-error';
  const errorText = vm.error ? t(`errors.${vm.error}`) : null;

  return (
    <form
      onSubmit={submit}
      noValidate
      className="space-y-6 rounded-xl border border-line bg-surface p-5"
    >
      <div>
        <p className="text-sm font-semibold text-muted">
          {t('progress', { step: vm.step, total: vm.totalSteps })}
        </p>
        <div aria-hidden="true" className="mt-2 h-2 rounded-full bg-line">
          <div
            className="h-2 rounded-full bg-primary"
            style={{ width: `${(vm.step / vm.totalSteps) * 100}%` }}
          />
        </div>
      </div>

      <fieldset aria-describedby={errorText ? errorId : undefined} className="space-y-4">
        <legend className="contents">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-2xl font-bold outline-none"
          >
            {t(`steps.${stepKey}`)}
          </h2>
        </legend>

        {vm.step === 1 ? (
          <label className="block max-w-xs font-semibold">
            {t('start.label')}
            <input
              type="date"
              name="inicio"
              value={vm.start}
              min={vm.today ?? undefined}
              max={vm.maxStart ?? undefined}
              aria-invalid={vm.error === 'start' || undefined}
              aria-describedby={errorText ? errorId : 'recomendador-pista'}
              onChange={(event) => vm.setStart(event.target.value)}
              className="mt-2 block min-h-11 w-full rounded-md border border-line bg-background px-3"
            />
            <span id="recomendador-pista" className="mt-1 block text-sm font-normal text-muted">
              {t('start.hint')}
            </span>
          </label>
        ) : null}

        {vm.step === 2 ? (
          <>
            <p role="status" aria-live="polite" className="text-sm text-muted">
              {vm.climate.status === 'loading' ? t('climateStatus.loading') : null}
              {vm.climate.status === 'unavailable' ? t('climateStatus.unavailable') : null}
              {vm.climate.status === 'ready' && vm.climate.mode
                ? t(`climateStatus.${vm.climate.mode}`)
                : null}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {CLIMATE_PREFERENCES.map((value) => (
                <label key={value} className={option(vm.climateChoice === value)}>
                  <input
                    type="radio"
                    name="clima"
                    value={value}
                    checked={vm.climateChoice === value}
                    onChange={() => vm.setClimate(value)}
                    className="size-5 accent-primary"
                  />
                  <span>
                    {t(`climates.${value}`)}
                    <span className="block text-sm font-normal text-muted">
                      {t(`climateHints.${value}`)}
                      {value !== 'igual' && vm.climate.counts
                        ? ` · ${t('places', { count: vm.climate.counts[value] })}`
                        : null}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </>
        ) : null}

        {vm.step === 3 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {INTERESTS.map((value) => (
              <label key={value} className={option(vm.interests.includes(value))}>
                <input
                  type="checkbox"
                  name="gustos"
                  value={value}
                  checked={vm.interests.includes(value)}
                  onChange={() => vm.toggleInterest(value)}
                  className="size-5 accent-primary"
                />
                {t(`interests.${value}`)}
              </label>
            ))}
          </div>
        ) : null}

        {vm.step === 4 ? (
          <div className="grid gap-3 sm:grid-cols-3">
            {DURATIONS.map((value) => (
              <label key={value} className={option(vm.days === value)}>
                <input
                  type="radio"
                  name="dias"
                  value={value}
                  checked={vm.days === value}
                  onChange={() => vm.setDays(value)}
                  className="size-5 accent-primary"
                />
                {t(`durations.${value}`)}
              </label>
            ))}
          </div>
        ) : null}

        <p id={errorId} role="alert" className="min-h-6 text-sm font-semibold">
          {errorText}
        </p>
      </fieldset>

      <div className="flex flex-wrap gap-3">
        {vm.step > 1 ? (
          <button
            type="button"
            onClick={vm.back}
            className="inline-flex min-h-11 items-center rounded-md border border-line px-5 font-semibold hover:border-primary"
          >
            {t('back')}
          </button>
        ) : null}
        <button
          type="submit"
          className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90"
        >
          {vm.step === vm.totalSteps ? t('showResults') : t('next')}
        </button>
      </div>
    </form>
  );
}
