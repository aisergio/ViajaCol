# Microfrontends por zonas: cómo está armado Viaja Colombia en la E3

Guía de la spec 014 para el equipo. Explica qué se dividió, cómo se integra y cómo se gobierna, con el
código del repositorio como evidencia. La decisión completa está en el
[ADR 0015](../adr/0015-microfrontends-por-zonas-en-el-borde.md).

## 1. La idea en una frase

Cada dominio es una app Next.js que se compila y se publica sola. El borde (CloudFront) decide, por la
ruta, qué app responde, y para quien navega sigue siendo un solo sitio.

```mermaid
flowchart LR
  U[Navegador] --> W[Worker de Cloudflare<br/>aisergio.dev/ViajaCol*]
  W -->|secreto| CF{CloudFront<br/>reparte por ruta}
  CF -->|/fiestas* /calendario* /api/fiestas* /api/eventos*| E[Zona eventos<br/>Lambda viajacol-eventos:live]
  CF -->|todo lo demás| WEB[Zona web<br/>Lambda viajacol-web:live]
  CF -->|/_next/static/* · /eventos-static/_next/static/* · /media/*| S3[(S3: recursos y fotos)]
  E --> EV[(DynamoDB events)]
  WEB --> TR[(DynamoDB trips, users)]
  WEB -. contrato fiestas v1 .-> E
  E -. contrato mi-viaje v1 .-> WEB
```

## 2. El mapa de zonas

`packages/contracts/zones.json` dice qué rutas son de cada zona. Todo lo demás se deriva de él:

| Quién lo lee | Para qué | Dónde |
|---|---|---|
| Terraform | Orígenes y comportamientos de CloudFront | `infra/live/zones.tf`, `cdn.tf` |
| El shell | `ZoneLink` (¿`<a>` o `Link`?) y Speculation Rules | `packages/shell/src/components/` |
| El pipeline | Qué zonas publicar y qué rutas invalidar | `scripts/deploy/changed-zones.mjs`, `zone-info.mjs` |
| El enrutador local | Repartir como CloudFront en el PC | `scripts/dev/zone-router.mjs` |

La regla es de prefijo: `/fiestas` reclama `/ViajaCol/fiestas*` y `/ViajaCol/en/fiestas*`. Así cada ruta
gasta 2 de los 25 comportamientos de CloudFront.

## 3. Navegar entre zonas

Dentro de una zona, Next.js navega sin recargar. Entre zonas no puede: el otro build tiene otros archivos y
otro árbol de componentes. Por eso el `Link` del shell decide solo:

```mermaid
sequenceDiagram
  participant V as Visitante
  participant P as Página de web
  participant C as Chrome (Speculation Rules)
  participant E as Zona eventos
  V->>P: deja el puntero sobre «Fiestas» (~200 ms)
  P->>C: la regla «moderate» coincide con /ViajaCol/fiestas*
  C->>E: prerender de /ViajaCol/fiestas (en segundo plano)
  V->>P: clic
  C-->>V: muestra la página ya preparada (documento nuevo, sin espera)
```

- La sesión se comparte porque las cookies tienen `Path=/ViajaCol` y el origen es el mismo. Eventos no
  valida sesiones: pide el nombre a `/api/cuenta/yo`, que atiende web.
- El tema y el borrador viven en `localStorage` con claves `viajacol:*`, que también comparten el origen.

## 4. Cooperar sin compartir código de servidor

«Agregar a Mi viaje» desde el calendario escribe en un viaje, que es un dato de web. El diálogo depende de
un puerto y cada zona le inyecta su adaptador:

```mermaid
flowchart TB
  D[Diálogo + ViewModel<br/>@viajacol/catalog] --> P{{AddToTripDialogActions}}
  P -->|zona web| SA[Server Actions<br/>listarMisViajes / agregarAlViaje]
  P -->|zona eventos| HTTP[Adaptador HTTP<br/>GET /api/mi-viaje/viajes<br/>POST /api/mi-viaje/viajes/:id/elementos]
  HTTP --> R[Rutas de web: Zod + sesión + mismo sitio]
  SA --> UC[Casos de uso listTrips / addFromCatalog]
  R --> UC
```

## 5. Publicar y restaurar una zona

```mermaid
flowchart LR
  PR[PR fusionado] --> Z{¿qué cambió?}
  Z -->|apps/eventos/**| E1[paquete eventos]
  Z -->|apps/web/**| W1[paquete web]
  Z -->|packages/** o scripts/deploy/**| T[todas las zonas]
  E1 --> A[aprobación de production]
  W1 --> A
  T --> A
  A --> P[publicar por zona<br/>S3 → versión → alias live → invalidación]
  P --> H[prueba de humo de la zona]
```

Restaurar es mover el alias `live` de una zona a su versión anterior (Acciones → Despliegue →
«restaurar», con la zona). Los recursos de las versiones anteriores siguen en S3, así que la página vieja
encuentra sus scripts.

## 6. Probarlo en el PC

```bash
npm run build:zones && npm run start:zones   # web 3101, eventos 3102, enrutador 3030
```

En DevTools > Network, cada documento trae `x-viajacol-zone` y los scripts de eventos salen de
`/ViajaCol/eventos-static/`. El laboratorio 11 de la guía de DevTools recorre todo esto paso a paso.

## 7. Sumar una zona: guías (spec 015)

La prueba de que el mapa funciona es agregar una zona sin tocar las otras. Guías entró así:

1. **Una entrada en el mapa** (`"guias": { "pages": ["/guias"], "api": ["/api/guias"], ... }`). Con eso
   ya la siguen CloudFront, `ZoneLink`, las Speculation Rules, el pipeline, el enrutador local, el RUM y
   la tabla de rutas.
2. **Una app copiada del esqueleto de eventos**, con sus textos propios (`messages/` y
   `content/guides.ts`) y lo mejor de cada región tomado del catálogo compartido por slug. Una prueba
   exige que cada ficha exista y sea de su región: si el equipo de contenido retira una, el PR falla.
3. **Seis listas escritas a mano** que el mapa no puede generar (scripts de la raíz, ESLint, cobertura,
   opciones del despliegue manual, prueba de humo y Lighthouse).

Dos detalles que enseñan algo:

- **El orden importa en CloudFront.** `/guias-static/...` también coincide con el patrón de páginas
  `/guias*`. Funciona porque CloudFront usa la primera coincidencia y los recursos van antes; una prueba lo
  vigila en `cdn.tf`.
- **Dos formas de lanzar.** Eventos entró por fases (sin tráfico primero); guías, en una sola ejecución,
  aceptando unos minutos de 503 en `/guias`. Es una decisión de riesgo, no de técnica.

El paso a paso para un equipo nuevo está en la [guía de incorporación](../guias/agregar-una-zona.md).
