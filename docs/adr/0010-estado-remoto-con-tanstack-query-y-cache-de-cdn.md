# ADR 0010 — Estado remoto con TanStack Query y caché de CDN

- **Estado**: aceptado (2026-11-29)
- **Contexto**:
  - la spec 005 necesita fechas exactas para cada edición de las fiestas. Cambian cada año y deben
    poder corregirse sin publicar el sitio (FR-002);
  - las páginas públicas son estáticas y la cuenta de AWS admite 10 ejecuciones simultáneas: leer la
    tabla en cada visita no es una opción (spec 006, cookie indicadora);
  - el plan del proyecto reserva TanStack Query para el estado remoto (fiestas y clima) y la
    constitución pide clasificar cada estado (principio II).

## Decisión

- **Datos:** tabla DynamoDB `viajacol-events` (`festival` + `start`), sembrada por Terraform desde
  `infra/live/seeds/festival-editions.json`. Cada fila guarda su fuente; las estimadas, su regla.
- **API:** `GET /api/fiestas` lee la tabla, valida con Zod y responde con
  `Cache-Control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400`. CloudFront
  guarda la respuesta una hora para todos (la política `dynamic` no usa cookies en la clave).
- **Cliente:** TanStack Query con un `QueryClient` por pestaña, compartido por las islas que lo
  montan (el calendario y la cuenta regresiva de la ficha), con `staleTime` de una hora y un
  reintento. El proveedor se monta solo donde hace falta.
- **Páginas:** el calendario era estático, con la fecha de Colombia calculada en el cliente. Desde la
  actualización de abajo se dibuja en el servidor con ISR de una hora. Los filtros van en la URL con
  nuqs.

## Consecuencias

- Un cambio de fechas se ve en una hora o menos y no requiere publicar. Cambiarlas en la consola no
  sirve: el siguiente `apply` las revierte. La semilla es la única vía documentada.
- Las visitas repetidas no invocan la función; el costo de la tabla bajo demanda es de centavos.
- Sin JavaScript se ven los meses y las tarjetas (desde la actualización); un aviso dice que no
  funcionan los filtros ni la cuenta regresiva y lleva a la lista de fiestas.
- Las fichas de fiestas cargan TanStack Query para la cuenta regresiva (unos 13 KB comprimidos) y piden
  `/api/fiestas` después de hidratar. La línea tiene altura reservada para no mover el diseño.
- La fecha de hoy depende del reloj del visitante: un reloj mal puesto ve una cuenta regresiva
  distinta, pero las fechas de la tabla no cambian.

## Actualización (2026-11-29): el calendario se dibuja en el servidor

- **Por qué:** en producción, Lighthouse móvil dio 64 en español y 82 en inglés (SC-002 pide 90). El HTML
  solo traía el esqueleto, y las ediciones llegaban después de hidratar. En español, el LCP fue el texto
  de «Próxima fiesta», a los 5,5 s.
- **Cambio** (research D-11):
  - la página usa ISR de una hora y sale con `s-maxage=3600`, como la API;
  - el servidor lee la tabla y siembra la consulta de TanStack Query, que llega al cliente con
    `HydrationBoundary`;
  - el cliente sigue siendo el dueño del estado remoto: refresca desde `/api/fiestas` cuando los datos
    tienen más de una hora y, si eso falla, conserva los que tiene;
  - solo los controles de los filtros se dibujan en el cliente, en su propio `<Suspense>`;
  - en el build, o si la tabla falla, el servidor usa la semilla de Terraform.
- **Consecuencia:** la función se invoca como máximo una vez por hora por idioma en cada caché de
  CloudFront, igual que la API. El patrón (servidor que siembra y cliente que refresca) es el que
  TanStack Query recomienda para el App Router.

## Alternativas descartadas

- **Fechas en el catálogo** (`fiestas.json`): obligan a publicar para corregir una fecha.
- **Leer la tabla en un Server Component por petición:** vuelve dinámica la página y cuesta una
  invocación por visita.
- **`fetch` en un `useEffect`:** habría que reescribir la caché compartida, la deduplicación, el
  reintento y los estados de carga.
- **Cache Components (`"use cache"`):** el proyecto no los activó y la CDN ya resuelve la caché.
