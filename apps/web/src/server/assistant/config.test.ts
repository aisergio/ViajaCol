import { describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS, loadAssistantConfig } from './config';

describe('loadAssistantConfig', () => {
  it('sin proveedor usa el simulado fuera de producción y ninguno en producción', () => {
    expect(loadAssistantConfig({ NODE_ENV: 'development' }).provider).toBe('simulado');
    expect(loadAssistantConfig({ NODE_ENV: 'test' }).provider).toBe('simulado');
    expect(loadAssistantConfig({ NODE_ENV: 'production' }).provider).toBe('none');
  });

  it('respeta el proveedor configurado aunque sea producción', () => {
    const config = loadAssistantConfig({ NODE_ENV: 'production', ASSISTANT_PROVIDER: 'simulado' });
    expect(config.provider).toBe('simulado');
  });

  it('ignora un proveedor desconocido', () => {
    expect(
      loadAssistantConfig({ NODE_ENV: 'production', ASSISTANT_PROVIDER: 'otro' }).provider,
    ).toBe('none');
  });

  it('usa el modelo por defecto de cada proveedor si no viene uno', () => {
    expect(loadAssistantConfig({ ASSISTANT_PROVIDER: 'workers-ai' }).model).toBe(
      '@cf/google/gemma-4-26b-a4b-it',
    );
    expect(loadAssistantConfig({ ASSISTANT_PROVIDER: 'bedrock' }).model).toBe(
      'us.amazon.nova-2-lite-v1:0',
    );
    expect(
      loadAssistantConfig({ ASSISTANT_PROVIDER: 'workers-ai', ASSISTANT_MODEL: '@cf/otro' }).model,
    ).toBe('@cf/otro');
  });

  it('lee los límites y vuelve a los de por defecto si están mal escritos', () => {
    expect(loadAssistantConfig({ ASSISTANT_LIMITS: '2, 10, 50' }).limits).toEqual({
      perMinute: 2,
      perDay: 10,
      sitePerDay: 50,
    });
    expect(loadAssistantConfig({ ASSISTANT_LIMITS: '2,10' }).limits).toEqual(DEFAULT_LIMITS);
    expect(loadAssistantConfig({ ASSISTANT_LIMITS: '0,10,50' }).limits).toEqual(DEFAULT_LIMITS);
    expect(loadAssistantConfig({}).limits).toEqual({ perMinute: 6, perDay: 30, sitePerDay: 250 });
  });

  it('lee la cuenta, el parámetro del token, la tabla y la región', () => {
    const config = loadAssistantConfig({
      ASSISTANT_CF_ACCOUNT_ID: 'cuenta',
      ASSISTANT_TOKEN_PARAM: '/viajacol/web/workers-ai-token',
      ASSISTANT_LIMITS_TABLE: 'viajacol-assistant-limits',
      AWS_REGION: 'us-east-1',
    });
    expect(config).toMatchObject({
      cloudflareAccountId: 'cuenta',
      tokenParam: '/viajacol/web/workers-ai-token',
      limitsTable: 'viajacol-assistant-limits',
      region: 'us-east-1',
    });
    expect(loadAssistantConfig({}).cloudflareAccountId).toBeNull();
  });
});
