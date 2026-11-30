# Evidencia: spec 011 (cómo está hecho)

## Pruebas automáticas (2026-11-30)

| Prueba | Resultado |
|---|---|
| TypeScript, ESLint y Prettier | Sin errores |
| Vitest en `apps/web` | 585 pruebas en 78 archivos, después de traer `main` con la spec 010. Las nuevas (66): dominio de Web Vitals (4), clasificador de rutas (8), `/api/rutas` (2), esquema, plantilla y EMF del RUM (19), cubeta de fichas (3), `/api/rum` (7), store (4), cola del RUM (9), reporter (4), panel (3) y tabla (3) |
| Playwright + axe (`e2e/como-esta-hecho.spec.ts`) | 8 pruebas: del pie a la página y el diagrama con teclado (US1), la tabla con los modos del build real (US2, SC-003), la API de rutas caída, el panel en vivo (US3), el beacon al ocultar la pestaña y los rechazos de `/api/rum` (US4), inglés en un teléfono sin desbordar y axe con capas y laboratorios abiertos (SC-002) |

## Build

- `/es/como-esta-hecho` y `/en/como-esta-hecho` son estáticas (●).
- `/api/rum` y `/api/rutas` son dinámicas (ƒ): leen el build y el registro en cada petición.
- La tabla de la página, leída de `/api/rutas` con `next start`, coincide con la salida de `next build`
  (SC-003): por ejemplo, `/[locale]/calendario` ISR de 3600 s, `/[locale]/sitios/[slug]` estática con 60
  páginas y `/[locale]/mi-viaje/[tripId]` dinámica.

## Lighthouse móvil en local

Build de producción con `next start`, Lighthouse 13 con limitación aplicada (`throttlingMethod: devtools`),
como en las specs 004 a 010.

| Medición | Página | Rendimiento | LCP | TBT | CLS | Accesibilidad |
|---|---|---|---|---|---|---|
| Primera (tabla al cargar) | `/como-esta-hecho` | 74 · 80 · 83 | 1,6–1,8 s | 644–1385 ms | 0 | 100 |
| Primera (tabla al cargar) | `/en/como-esta-hecho` | 74 · 81 · 83 | 1,7–2,0 s | 605–1185 ms | 0 | 100 |
| Con la tabla diferida | `/como-esta-hecho` | 87 · 88 | 1,6–1,7 s | 442–478 ms | 0 | 100 |
| Misma corrida, referencia | `/recomendador` (publicado, spec 009) | 86 · 88 | 1,4–1,5 s | 459–540 ms | 0 | 100 |
| **Final (chunk diferido)** | `/como-esta-hecho` | **97 · 97 · 95** | 1,3–1,5 s | 195–252 ms | 0 | 100 |
| **Final (chunk diferido)** | `/en/como-esta-hecho` | **97 · 95 · 96** | 1,3–1,4 s | 192–238 ms | 0 | 100 |

- La primera medición falló por el tiempo de bloqueo: la tabla pedía y dibujaba unas 45 filas al cargar.
- Segundo paso: la tabla se pide y se dibuja cuando se acerca a la pantalla (`IntersectionObserver`,
  600 px) y los laboratorios usan `content-visibility: auto`. Con la CPU del equipo al 76 % (Premiere y
  otras aplicaciones abiertas) dio 87–88, lo mismo que el recomendador publicado en la misma corrida.
- Paso final: el código de la tabla (TanStack Query, Zod y la vista) va en su propio chunk con
  `React.lazy`, que se descarga solo al acercarse. El JavaScript de la primera carga bajó de 733 KB a
  590 KB sin comprimir, menos que la portada (605 KB) y que el recomendador (761 KB). Las seis corridas
  cumplen todas las aserciones de la constitución (SC-001), con la CPU al 51 %.

## Prueba de humo

- Paso nuevo 12: las dos páginas responden 200, `/api/rutas` trae el calendario como ISR y `/api/rum`
  rechaza un envío inválido (400), uno de otro sitio (403) y uno de más de 4 KB (413). Ningún envío de la
  prueba es válido, así que no deja métricas falsas en CloudWatch.
- El acceso directo al origen pasa al paso 13.

## Pendiente (T040)

- Aplicar `infra/live/rum.tf` (tablero y consulta guardada) antes de aprobar el despliegue.
- Tras publicar: quickstart §2 y §3, métricas reales en CloudWatch (SC-004) y Lighthouse público (SC-001).
