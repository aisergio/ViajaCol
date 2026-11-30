# ADR 0012 — Portada personalizada con islas de cliente

- **Estado**: aceptado (2026-11-30)
- **Contexto**:
  - la spec 010 personaliza la portada con «Tu próximo viaje», «Fiestas en tus fechas» y las
    novedades;
  - la portada se sirve como HTML estático desde CloudFront (`s-maxage=31536000`) y su LCP es la
    foto principal: es la página más visitada y la que mide Lighthouse;
  - el plan proponía Cache Components con PPR (estructura estática y huecos dinámicos por streaming),
    pero la app no tiene activado `cacheComponents`;
  - la constitución pide contenido público cacheable, lo personal en `<Suspense>` y MVVM con store
    compartido.

## Decisión

- **El HTML no cambia por persona:** la franja «Para ti» viaja en el HTML con su estado sin sesión ni
  borrador (las invitaciones).
- **Una puerta mínima en el cliente** (`PersonalHome`, menos de 1 KB) lee la cookie indicadora de
  sesión (spec 006) y el borrador local (spec 007) con `useSyncExternalStore`. Solo si hay alguno,
  carga con `React.lazy` el bloque personal dentro de `<Suspense>`, con un esqueleto del mismo alto.
- **El servidor resume:** `GET /api/mi-viaje/proximo` verifica la sesión, elige el próximo viaje en el
  dominio (`pickNextTrip`) y responde un resumen mínimo, `private, no-store`.
- **El cliente cruza:** las fiestas en las fechas salen de `editionsQuery` (spec 005, ya en
  CloudFront) con la regla de cruce del dominio.
- **Las novedades** se marcan con un store compartido de Zustand (`useNewsSeenStore`), que guarda en
  `localStorage` la noticia más reciente ya vista.

## Alternativas descartadas

- **PPR con Cache Components:** es el streaming del servidor que proponía el plan, pero:
  - exige activar `cacheComponents` en toda la app y migrar la configuración de segmento de «Mi
    viaje», las API y el calendario (ISR);
  - la respuesta con huecos dinámicos deja de poder guardarse en CloudFront y cada visita invoca la
    función en Ohio.

  Queda para la E3, cuando cada zona migre completa.
- **Página dinámica (`force-dynamic`):** saca de la caché la parte pública. La spec lo prohíbe.

## Consecuencias

- Los visitantes anónimos (y Lighthouse) no hacen peticiones nuevas ni descargan TanStack Query en la
  portada: el presupuesto de rendimiento se conserva.
- Con sesión hay una petición privada después de hidratar. El contenido personal aparece unos cientos
  de milisegundos después del resto, dentro de una caja reservada.
- Es streaming del lado del cliente: en DevTools se ve el HTML de la caché (`x-cache: Hit from
  cloudfront`) y, después, la petición `mi-viaje/proximo` sin caché. Sirve para explicar en la guía de
  DevTools la diferencia con el PPR.
- Si la API falla, la tarjeta lo dice y el resto de la portada no cambia.
