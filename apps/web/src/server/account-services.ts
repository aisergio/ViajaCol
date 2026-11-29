import 'server-only';
import type {
  IdentityAdmin,
  SignUpConfirmation,
  UsersRepository,
} from '@/server/application/account/ports';
import type { TripsRepository } from '@/server/application/trips/ports';
import { getAuthConfig } from '@/server/auth/auth';
import { createCognitoIdentityAdmin } from '@/server/infrastructure/cognito/identity-admin';
import { createCognitoSignUpConfirmation } from '@/server/infrastructure/cognito/sign-up-confirmation';
import { createDynamoTripsRepository } from '@/server/infrastructure/dynamodb/trips-repository';
import { createDynamoUsersRepository } from '@/server/infrastructure/dynamodb/users-repository';

export interface AccountServices {
  users: UsersRepository;
  identity: IdentityAdmin;
  trips: TripsRepository;
  confirmation: SignUpConfirmation;
}

let services: Promise<AccountServices> | undefined;

/** Adaptadores de producción de la cuenta y de «Mi viaje», creados una vez por instancia. */
export function getAccountServices(): Promise<AccountServices> {
  services ??= getAuthConfig()
    .then((config) => ({
      users: createDynamoUsersRepository(config.usersTable, config.region),
      identity: createCognitoIdentityAdmin(config.cognito.userPoolId, config.region),
      trips: createDynamoTripsRepository(config.tripsTable, config.region),
      confirmation: createCognitoSignUpConfirmation({
        clientId: config.cognito.clientId,
        clientSecret: config.cognito.clientSecret,
        region: config.region,
      }),
    }))
    .catch((error: unknown) => {
      services = undefined;
      throw error;
    });
  return services;
}
