# Wireframe: Calendario de fiestas (spec 005)

Aprobado el 2026-11-29 entre tres opciones (meses con tarjetas, cuadrícula de días y línea de tiempo).

```text
Fiestas · calendario
[Región: Todas | Caribe | Andina | …]
[Mes ▾]   [□ Solo Patrimonio de la UNESCO]
24 fiestas                                   [Quitar filtros]

┌ PRÓXIMA FIESTA ───────────────────────────────────────────┐
│ Festival de Luces de Villa de Leyva · 5–7 dic             │
│ Faltan 4 días (hora de Colombia)                          │
└───────────────────────────────────────────────────────────┘

DICIEMBRE DE 2026
┌──────────────────────┐ ┌──────────────────────┐
│ 5–7 dic              │ │ 25–30 dic            │
│ Festival de Luces de │ │ Feria de Cali        │
│ Villa de Leyva       │ │ Cali · Pacífica      │
│ Villa de Leyva·Andina│ │                      │
│ [+ Agregar a Mi viaje]│ │ [+ Agregar a Mi viaje]│
│ Fuente de las fechas │ │ Fuente de las fechas │
└──────────────────────┘ └──────────────────────┘
ENERO DE 2027
┌──────────────────────┐ ┌──────────────────────┐
│ 2–7 ene              │ │ 2–10 ene             │
│ Carnaval de Negros y │ │ Feria de Manizales   │
│ Blancos  [UNESCO]    │ │ [Fechas estimadas]   │
│ Edición del centenario│ │                      │
└──────────────────────┘ └──────────────────────┘
```

- Un `h2` por mes y una lista de tarjetas (`h3`) por mes; en el celular, una columna.
- Sin filtros se ven los doce meses (los vacíos lo dicen); con filtros, solo los que tienen fiestas.
- La ficha de cada fiesta agrega «Próxima edición: … · Faltan N días» debajo del resumen.
