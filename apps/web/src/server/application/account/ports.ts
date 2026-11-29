/** Perfil que el sitio guarda de cada usuario (data-model: Perfil). */
export interface Profile {
  sub: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
}

/** Puerto de persistencia del perfil. El adaptador de producción es DynamoDB. */
export interface UsersRepository {
  get(sub: string): Promise<Profile | null>;
  /** Crea el perfil si no existe y devuelve el que quedó guardado (nunca pisa uno existente). */
  createIfMissing(profile: Profile): Promise<Profile>;
  /** Cambia el nombre de un perfil existente; `null` si no existe. */
  updateDisplayName(sub: string, displayName: string, updatedAt: string): Promise<Profile | null>;
  delete(sub: string): Promise<void>;
}

/** Puerto de administración del proveedor de identidad. El adaptador de producción es Cognito. */
export interface IdentityAdmin {
  /** Borra al usuario; si ya no existe, no falla. */
  deleteUser(sub: string): Promise<void>;
}

/** Fallos de la confirmación que el usuario puede resolver. Son también las claves de los textos. */
export type ConfirmationFailure = 'codigo-incorrecto' | 'codigo-vencido' | 'demasiados-intentos';

/** Resultado de confirmar el registro con el código del correo. */
export type ConfirmOutcome = 'confirmed' | 'already-confirmed' | ConfirmationFailure;

/** Resultado de pedir un código nuevo. `destination` llega enmascarado (`a***@e***`). */
export type ResendOutcome =
  | { status: 'sent'; destination: string | null }
  | { status: 'already-confirmed' }
  | { status: 'demasiados-intentos' };

/**
 * Puerto de la confirmación del registro (research D-11): el sitio confirma la cuenta cuando la
 * pantalla de Cognito no muestra dónde escribir el código. Los fallos inesperados se lanzan.
 */
export interface SignUpConfirmation {
  confirm(email: string, code: string): Promise<ConfirmOutcome>;
  resendCode(email: string): Promise<ResendOutcome>;
}
