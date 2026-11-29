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
- **Páginas:** el calendario es estático; los filtros van en la URL con nuqs y la fecha de Colombia se
  calcula en el cliente, porque el HTML se genera sin conocer «hoy».

## Consecuencias

- Un cambio de fechas se ve en una hora o menos y no requiere publicar. Cambiarlas en la consola no
  sirve: el siguiente `apply` las revierte. La semilla es la única vía documentada.
- Las visitas repetidas no invocan la función; el costo de la tabla bajo demanda es de centavos.
- Sin JavaScript el calendario no carga datos: un aviso lleva a la lista de fiestas.
- Las fichas de fiestas cargan TanStack Query para la cuenta regresiva (unos 13 KB comprimidos) y piden
  `/api/fiestas` después de hidratar. La línea tiene altura reservada para no mover el diseño.
- La fecha de hoy depende del reloj del visitante: un reloj mal puesto ve una cuenta regresiva
  distinta, pero las fechas de la tabla no cambian.

## Alternativas descartadas

- **Fechas en el catálogo** (`fiestas.json`): obligan a publicar para corregir una fecha.
- **Leer la tabla en un Server Component por petición:** vuelve dinámica la página y cuesta una
  invocación por visita.
- **`fetch` en un `useEffect`:** habría que reescribir la caché compartida, la deduplicación, el
  reintento y los estados de carga.
- **Cache Components (`"use cache"`):** el proyecto no los activó y la CDN ya resuelve la caché.
