# ADR 0009 — Confirmar la cuenta en el sitio

- **Estado**: aceptado (2026-11-28)
- **Contexto**:
  - la spec 006 delega el registro en la pantalla administrada de Cognito (ADR 0007);
  - en la primera prueba real, esa pantalla nunca mostró dónde escribir el código después de
    «Registrarse». Los códigos llegaban al correo, pero las cuentas quedaron sin confirmar: registrarse
    otra vez dice «User already exists», entrar dice «User is not confirmed» y recuperar la contraseña
    falla, porque el correo no está verificado;
  - managed login solo llega a la casilla del código desde el registro y no ofrece cómo volver a ella ni
    cómo pedir otro código. Es una limitación conocida, sin ajuste en la configuración;
  - en la entrega 2 (1 de diciembre), el equipo y el tutor deben poder crear cuentas.

## Decisión

- **Página pública** `/cuenta/confirmar` (y `/en/cuenta/confirmar`), estática y sin indexar: correo,
  código, «Confirmar» y «Enviar un código nuevo».
- **Server Action** `confirmarCuenta`: llama a `ConfirmSignUp` o `ResendConfirmationCode` de Cognito con
  el SECRET_HASH, que se calcula en el servidor con el secreto del cliente que ya vive en SSM. Son API
  públicas: no hacen falta permisos de IAM nuevos.
- **Arquitectura:** un puerto nuevo (`SignUpConfirmation`) con su adaptador de Cognito, casos de uso con
  la validación (Zod) y un ViewModel con `useActionState`, como el resto de la cuenta.
- **Enlaces:** el correo del código, el pie de página, el borrador de «Mi viaje» y el error de entrada.
- **El inicio de sesión no cambia:** después de confirmar, «Entrar» sigue en la pantalla de Cognito.

## Consecuencias

- **A favor:**
  - nadie queda atascado, y no hace falta confirmar cuentas a mano;
  - el sitio sigue sin ver contraseñas: solo recibe el correo y el código;
  - sin infraestructura nueva: solo cambia el texto del correo.
- **En contra:**
  - una página y una acción más que mantener;
  - la plantilla del correo es la misma para el registro y para recuperar la contraseña, así que el
    enlace aclara que es para quien acaba de registrarse;
  - alguien podría pedir códigos para cuentas sin confirmar y gastar el cupo de 50 correos diarios.
    Cognito limita los reenvíos por usuario y el borde limita la tasa por IP;
  - la página dice si una cuenta ya estaba confirmada. No revela más de lo que ya dice el registro de
    Cognito.

## Alternativas descartadas

- **Confirmar solo con un disparador de prerregistro:** sin pasos extra, pero el correo dejaría de
  verificarse y cualquiera podría registrar un correo ajeno.
- **Registro propio con la API de Cognito:** el sitio vería las contraseñas.
- **Confirmar a mano desde la consola de AWS:** no escala y depende del responsable.
