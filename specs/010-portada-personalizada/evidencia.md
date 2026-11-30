# Evidencia: spec 010 (portada personalizada)

## Pruebas automáticas (2026-11-30)

| Prueba | Resultado |
|---|---|
| TypeScript y ESLint | Sin errores |
| Vitest en `apps/web` | 519 pruebas en 67 archivos. Las 42 nuevas: dominio del próximo viaje (5), caso de uso (2), ruta `/api/mi-viaje/proximo` (4), modelo del cliente (22: fiestas en las fechas, modo de la portada, novedades y consulta) y ViewModels (9) |
| Playwright + axe (`e2e/portada.spec.ts`) | 8 pruebas: HTML igual para todos y cacheable (SC-001), anónimo sin peticiones (SC-003), borrador sin cuenta, sesión con viaje y fiestas (SC-005), sin viajes y API caída, sesión vencida, novedades e inglés; axe en los estados anónimo, con borrador y con sesión (SC-004) |
| Playwright completo (en local, puerto 3110) | 113 de 116. Las 3 restantes tienen fijo `localhost:3100` (la vista previa para redes y «Entrar»/«Salir»): en local corrí en el 3110 para no chocar con las otras sesiones. En CI corren en el 3100 |

- axe con sesión revisa el contenido principal (`#contenido`). El botón del menú de cuenta del
  encabezado (spec 006) tiene un hallazgo propio, `label-content-name-mismatch`: su texto visible
  (inicial + nombre) no está dentro de su `aria-label`. Queda como pendiente fuera de esta spec.

## Build

- `/es` y `/en` siguen siendo estáticas (`●`, SSG).
- `/api/mi-viaje/proximo` es dinámica (`ƒ`): nunca se genera en el build.

## Lighthouse móvil en local

Build de producción con `next start`, Lighthouse 13.6 con limitación aplicada
(`throttlingMethod: devtools`), como en las specs 004 a 009. En esta máquina los puntajes locales salen
por debajo de los públicos (spec 005).

PENDIENTE

## Prueba de humo

- Paso nuevo 11: la portada responde con `s-maxage` (sin `private` ni `no-store`) y su HTML trae la
  franja «Para ti»; `/api/mi-viaje/proximo` sin sesión responde 401 con `private, no-store`.
- El acceso directo al origen pasa a ser el paso 12.

## Pendiente (T040)

- Tras publicar:
  - quickstart §2 (portada en la caché de CloudFront) y §3 (API privada);
  - quickstart §4 (la franja con y sin sesión);
  - Lighthouse público de `/` y `/en` (SC-002).
- La vista con sesión necesita una cuenta real: la prueba el responsable con la suya.
