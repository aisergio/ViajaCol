// @vitest-environment node
import { parseAdditionalUserInputFromProviderProfile } from 'better-auth/db';
import { describe, expect, it } from 'vitest';
import { createAuth } from './auth';
import type { AuthConfig } from './config';

const ORIGIN = 'https://aisergio.dev';
const config: AuthConfig = {
  origin: ORIGIN,
  secret: 'clave-de-prueba-de-48-caracteres-solo-para-tests',
  region: 'us-east-2',
  cognito: {
    userPoolId: 'us-east-2_prueba',
    clientId: 'cliente-prueba',
    clientSecret: 'secreto-prueba',
    domain: 'viajacol-prueba.auth.us-east-2.amazoncognito.com',
  },
  usersTable: 'viajacol-users-prueba',
  tripsTable: 'viajacol-trips-prueba',
};

const auth = createAuth(config);
const call = (path: string, init: RequestInit = {}) =>
  auth.handler(
    new Request(`${ORIGIN}/ViajaCol/api/auth${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', origin: ORIGIN, ...init.headers },
    }),
  );

describe('Better Auth: identidad estable (research D-03)', () => {
  // Regresión del 2026-11-28: con `input: false`, Better Auth descartaba el `cognitoSub` que llega
  // por `mapProfileToUser`, la sesión quedaba sin identidad y el sitio la trataba como anónima.
  it('el sub de Cognito que llega por mapProfileToUser se guarda en el usuario', () => {
    const profile = { name: 'Ana', cognitoSub: '00000000-0000-4000-8000-000000000001' };
    expect(parseAdditionalUserInputFromProviderProfile(auth.options, profile, 'create')).toEqual({
      cognitoSub: profile.cognitoSub,
    });
  });

  it('el navegador no puede cambiar la identidad: /update-user no existe', async () => {
    const response = await call('/update-user', {
      method: 'POST',
      body: JSON.stringify({ cognitoSub: 'sub-de-otra-persona' }),
    });
    expect(response.status).toBe(404);
  });

  it('tampoco existe el registro con correo y contraseña', async () => {
    const response = await call('/sign-up/email', {
      method: 'POST',
      body: JSON.stringify({
        email: 'ana@example.com',
        password: 'Clave-de-prueba-1',
        name: 'Ana',
        cognitoSub: 'sub-de-otra-persona',
      }),
    });
    expect(response.status).toBe(404);
  });

  it('las rutas que usa el sitio siguen disponibles', async () => {
    expect((await call('/ok')).status).toBe(200);
  });
});
