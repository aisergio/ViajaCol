# Evidencia: spec 006 (cuenta de usuario)

La verificación con una cuenta real en la dirección pública (T040) está al final.

## Prueba técnica de Better Auth bajo `/ViajaCol` (research D-02)

| Prueba | Resultado |
|---|---|
| URL que recibe un Route Handler en `/ViajaCol/api/eco` | `http://localhost:3123/api/eco`, `basePath: ""` |
| Configuración documentada (`baseURL` con ruta, `basePath: '/api/auth'`) | 404 en todas las rutas de Better Auth |
| `baseURL` de origen + `basePath: '/ViajaCol/api/auth'` + envoltorio | `GET /ViajaCol/api/auth/ok` → `{"ok":true}` |
| Inicio con Cognito | 200 con la URL de `oauth2/authorize`: PKCE S256, `state`, `lang=es` y `redirect_uri` en `/ViajaCol/api/auth/callback/cognito` |
| Cookie de estado | `viajacol.oauth_state`, `Max-Age=600; Path=/ViajaCol; HttpOnly; SameSite=Lax` |
| `GET /ViajaCol/api/auth/get-session` sin cookies | `null` |

## Build

- Las páginas públicas siguen prerenderizadas (●). Solo son dinámicas (ƒ) `/[locale]/cuenta`,
  `/[locale]/entrar`, `/[locale]/salir`, `/api/auth/[...all]` y `/api/cuenta/yo` (FR-012).
- `/[locale]/entrar/error` y `/[locale]/cuenta/eliminada` son estáticas.

## Pruebas automáticas

| Prueba | Resultado |
|---|---|
| TypeScript y ESLint | 0 errores y 0 avisos |
| Vitest en `apps/web` | 160 pruebas, incluidas `volver`, configuración, cookies, casos de uso, adaptadores, Server Actions y ViewModels |
| Playwright + axe (`e2e/cuenta.spec.ts`) | 12 pruebas: «Entrar» con regreso, redirección a Cognito en ES y EN, salida con el mismo origen y rechazo desde otro, «Mi cuenta» sin sesión o con cookie falsa, `/api/cuenta/yo` con 401, indicador huérfano y páginas sin sesión con axe |
| Playwright completo | 79 pruebas |

## Infraestructura

- `terraform validate` del stack `live`: válido.
- El plan y el apply se corren con la sesión de AWS del responsable antes de aprobar el despliegue
  (quickstart §1).

## Primera prueba real en producción (2026-11-28, T040)

- El responsable se registró con tres correos (Gmail, Outlook y el institucional). Los códigos llegaron,
  pero la pantalla de Cognito nunca mostró dónde escribirlos, y las tres cuentas quedaron sin confirmar:

  | Intento | Respuesta de Cognito |
  |---|---|
  | Registrarse otra vez con el mismo correo | «User already exists» |
  | Entrar con la contraseña correcta | «User is not confirmed» |
  | «¿Ha olvidado su contraseña?» | «Could not reset password for the account» |

- Ajuste: página «Confirma tu cuenta» (research D-11, FR-018, tareas T025–T031).

### Lo que muestra CloudTrail

Managed login registra sus pasos como `signup_POST`, `login_POST`, `forgotPassword_POST` y
`OAuth2_Authorize_GET`. Horas de Colombia:

| Hora | Evento | Respuesta |
|---|---|---|
| 14:29:35 · 14:30:55 · 18:39:31 | `signup_POST` | 204: cuenta creada y código enviado |
| 17 a 45 s después de cada uno | `signup_POST` | 400 («User already exists») |
| 18:28–18:36 | `login_POST` (5) y `forgotPassword_POST` (6) | 400 |

- No hay ni un evento de la casilla del código. Después de cada registro correcto, la pantalla no
  avanzó en el navegador del celular y el formulario se volvió a enviar.
- En el PC, managed login sí mostró la casilla del código (T040, al final), así que la falla apunta al
  navegador del celular y no a managed login. La página nueva cubre ese caso.

### Publicación y verificación (2026-11-28)

- PR #13 fusionado (`dbbec37`) y publicado:
  - la prueba de humo pasó, con el paso nuevo de la confirmación;
  - `/cuenta/confirmar` y `/en/cuenta/confirmar` responden 200, y el pie de página las enlaza.
- T030: la plantilla del correo se aplicó después de publicar. El plan cambió solo la plantilla del
  grupo, más la diferencia de `observability` del Worker, que no tiene efecto.
- T031: la cuenta institucional se confirmó con la página a las 22:22 y quedó `CONFIRMED` con el correo
  verificado.
- Las cuentas de Outlook y Gmail se confirmaron desde la consola (`AdminConfirmSignUp`). Esa vía no
  verifica el correo hasta que se marca a mano; mientras tanto:
  - solo entran con la contraseña del registro;
  - no pueden recuperarla. Con Gmail, «¿Ha olvidado su contraseña?» respondió «Could not reset password
    for the account».
- Con el correo marcado como verificado, la recuperación funcionó en Gmail y en la cuenta institucional.
  En el navegador del PC sí apareció la casilla del código (`forgotPassword_POST` 204).

### La sesión sin identidad (2026-11-28, noche)

- Ya con las cuentas confirmadas, Cognito dejó entrar (`login_POST` 204) y el sitio canjeó el código
  (`Token_POST` 200), pero el encabezado siguió mostrando «Entrar».
- Cada clic en «Entrar» repitió el viaje completo sin errores: hubo cinco pares autorización → canje
  entre las 22:32:19 y las 22:32:53.
- Causa: Better Auth descarta del perfil de Cognito los campos con `input: false`. La sesión no traía
  `cognitoSub`, `getSessionUser()` devolvía `null` y `/api/cuenta/yo` respondía 401 sin dejar registro.
- Corrección (T032, research D-03):
  - el campo admite entrada, y `/update-user` y `/sign-up/email` quedan cerradas;
  - `auth.test.ts` reproduce el fallo con el Better Auth real (el perfil salía como `{}`);
  - una sesión sin `cognitoSub` ahora deja un aviso en el registro.
- Publicación (2026-11-29): PR #14 fusionado (`d28b25b`) como versión 10 de la Lambda (antes: 9), con
  la prueba de humo superada. En la dirección pública:
  - `/api/health` reporta `d28b25b`;
  - `POST /api/auth/update-user` y `POST /api/auth/sign-up/email` responden 404;
  - `/api/cuenta/yo` sin sesión responde 401.
- Con una cuenta ya confirmada, el encabezado mostró el nombre después de un clic más en «Entrar»: la
  cookie anterior se había creado sin el `cognitoSub`.

## Recorrido en producción (T040, 2026-11-29)

Con una cuenta de prueba nueva, en el navegador del PC. Las horas son de Colombia y salen de CloudTrail.
Lo que CloudTrail no registra lo revisó el responsable en el navegador.

| Paso | Resultado | Registro |
|---|---|---|
| Crear la cuenta | Managed login mostró la casilla del código | `signup_POST` (00:41:38) |
| Código equivocado y luego el correcto | El primero se rechazó y el segundo confirmó la cuenta | `signup_confirm_POST`: 400 (00:42:11) y sin error (00:42:21) |
| Regreso con sesión (SC-001) | Sitios con el nombre en el encabezado, 1 min 25 s después de pulsar «Entrar» | `OAuth2_Authorize_GET` (00:40:57) → `Token_POST` (00:42:22) |
| Cookies (SC-004) | `viajacol.session_token` y `viajacol.session_data` con `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/ViajaCol` y 7 días | DevTools |
| Cambiar el nombre | El encabezado mostró el nombre nuevo | Navegador |
| Cerrar sesión y «atrás» (SC-006) | Ninguna página privada mostró datos | `Logout` (00:46:03, 00:46:52 y 00:47:09), cada uno seguido de un nuevo inicio de sesión |
| Eliminar la cuenta | La cuenta se borró y después no se pudo entrar con ella | `AdminDeleteUser` desde el rol `viajacol-web-lambda` (00:48:30); `login_POST` 400 (00:48:44) |

- En el PC apareció la casilla del código: la falla del 28 de noviembre apunta al navegador del celular.
- «Confirma tu cuenta» no hizo falta esta vez; ya se había usado con la cuenta institucional (T031).
  «Enviar un código nuevo» no se probó en producción: lo cubren las pruebas del adaptador y de la acción.

### Lighthouse móvil (SC-003)

Versión 10 frente a la versión 5 (PR #9, la última antes de la cuenta). Lighthouse 13.6 con limitación
aplicada (`throttlingMethod: devtools`) y Chrome local, como en la spec 004. Se descartaron dos corridas
en las que Lighthouse no pudo grabar la traza (`NO_NAVSTART`).

| Página | Versión 5 | Versión 10: corridas | Versión 10: mediana |
|---|---|---|---|
| Ficha Valle de Cocora | 97 · LCP 1,8 s · TBT 160 ms | 93 · 96 · 96 | 96 · LCP 1,78 s · TBT 189 ms |
| Lista `/sitios` | 92 · LCP 2,3 s · TBT 210 ms | 89 · 91 · 91 · 94 | 91 · LCP 2,1 s · TBT 272 ms |

- Las dos páginas quedan en 90 o más, con un LCP igual o mejor que en la versión 5.
- Siguen saliendo de la caché: `x-cache: Hit from cloudfront`, con `s-maxage=31536000`.
- El TBT subió: de 160 a 189 ms en la ficha y de 210 a 272 ms en la lista. Desde la versión 5 se
  agregaron el menú de la cuenta y «Mi viaje». No cambia el resultado, pero conviene vigilarlo.
