# Contratos: rutas de la cuenta

Todas las rutas cuelgan de `https://aisergio.dev/ViajaCol`. Las respuestas con datos del usuario o
cookies llevan `Cache-Control: private, no-store`.

## `GET /entrar` y `GET /en/entrar`

| Parámetro | Regla |
|---|---|
| `volver` | Ruta interna (ver data-model). Si falta o no cumple: `/ViajaCol` o `/ViajaCol/en` |

- **302** hacia `https://<dominio>.auth.us-east-2.amazoncognito.com/oauth2/authorize` con
  `response_type=code`, `client_id`, `redirect_uri=https://aisergio.dev/ViajaCol/api/auth/callback/cognito`,
  `scope=openid profile email`, `state`, `code_challenge` (S256) y `lang=es|en`.
- **Set-Cookie:** `viajacol.oauth_state` y `viajacol.con_sesion`, la cookie indicadora (research D-05).
- Si la configuración de la cuenta no está disponible o Better Auth falla: **302** hacia `/entrar/error`
  (o `/en/entrar/error`), una página estática y bilingüe con «Intentar de nuevo».

## `GET /api/auth/callback/cognito` (Better Auth)

- **302** hacia `volver`, con `viajacol.session_token` y `viajacol.session_data`. La cookie indicadora ya
  la puso `/entrar`.
- Si el estado no coincide o Cognito devuelve error: **302** hacia `/entrar/error` (o `/en/entrar/error`).

## Rutas de Better Auth cerradas

- `POST /api/auth/update-user` y `POST /api/auth/sign-up/email` → **404** (`disabledPaths`).
- Son las únicas que aceptan campos del usuario desde el navegador. Con ellas, alguien podría cambiar
  su `cognitoSub` (research D-03).

## `POST /salir` y `POST /en/salir`

- Solo acepta peticiones del mismo origen (`Origin` o `Sec-Fetch-Site: same-origin`); si no, **403**.
- **303** hacia `https://<dominio>/logout?client_id=…&logout_uri=https://aisergio.dev/ViajaCol` (o
  `/ViajaCol/en`), borrando las cookies de sesión y `viajacol.con_sesion`.

## `GET /api/cuenta/yo`

- **200** `{ "name": "…" }` con sesión.
- **401** `{ "error": "sin-sesion" }` sin sesión, y borra `viajacol.con_sesion`.
- **503** `{ "error": "no-disponible" }` si falla la lectura del perfil.

## `GET /cuenta` y `GET /en/cuenta`

- **200** con sesión: nombre visible, correo, fecha de registro, formulario del nombre, aviso de datos y
  «Eliminar mi cuenta».
- **307** sin sesión, hacia `/entrar?volver=/ViajaCol/cuenta` (o `/en/...`).

## Server Actions de «Mi cuenta»

| Acción | Entrada | Resultado |
|---|---|---|
| `actualizarNombre` | `nombre` (1 a 50 caracteres) | `{ status: 'ok', name }` · `{ status: 'error', error }` con `nombre-invalido`, `sin-sesion` o `no-disponible` |
| `eliminarCuenta` | `confirmar` = `eliminar` | Borra el usuario y el perfil, cierra la sesión y redirige a `/cuenta/eliminada` (o `/en/cuenta/eliminada`), estática · `{ status: 'error', error }` con `confirmacion`, `sin-sesion` o `no-disponible` |

Ninguna acción recibe el `sub`: lo toma de la sesión.

## `GET /cuenta/confirmar` y `GET /en/cuenta/confirmar` (FR-018)

- **200**, pública, estática y con `noindex`: «Confirma tu cuenta», con el correo, el código, «Confirmar»
  y «Enviar un código nuevo».

## Server Action de «Confirma tu cuenta»

| Acción | Entrada | Resultado |
|---|---|---|
| `confirmarCuenta` | `correo`; `codigo` (6 dígitos, se aceptan espacios); `intencion` = `confirmar` (por defecto) o `reenviar`, que no exige el código | `{ status: 'confirmed', alreadyConfirmed }` · `{ status: 'code-sent', email, destination }` · `{ status: 'error', error, email, code }` |

- `error`: `correo-invalido`, `codigo-invalido`, `codigo-incorrecto`, `codigo-vencido`,
  `demasiados-intentos` o `no-disponible`.
- No exige sesión: quien se registra todavía no la tiene. Llama a `ConfirmSignUp` o
  `ResendConfirmationCode` con el SECRET_HASH (research D-11). `destination` es el correo enmascarado que
  devuelve Cognito (`a***@e***`).

## Prueba de humo (después de cada publicación)

- `GET /ViajaCol/entrar` → 302 hacia `*.amazoncognito.com`.
- `GET /ViajaCol/cuenta` sin cookies → 307 hacia `/ViajaCol/entrar?volver=…`.
- `GET /ViajaCol/api/cuenta/yo` sin cookies → 401.
- `GET /ViajaCol/api/auth/ok` → 200.
- `GET /ViajaCol/cuenta/confirmar` y `/ViajaCol/en/cuenta/confirmar` → 200.
