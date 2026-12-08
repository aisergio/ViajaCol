# ADR 0016: Asistente de viaje con IA detrás de un puerto de proveedor

- **Estado**: aceptado (2026-12-07), spec 012.
- **Contexto**:
  - La E3 suma un dominio de IA: un asistente que responde sobre el catálogo y ayuda a armar Mi viaje, en un
    botón flotante de las tres zonas.
  - Las cuotas de tokens por minuto de Claude y de Nova en Bedrock están en 0 en la cuenta. Subirlas exige una
    solicitud a AWS sin plazo garantizado, y la entrega es al día siguiente.
  - La constitución exige cuotas y throttling para todo lo que consuma IA, costo menor a US$10 al mes, secretos
    en SSM y ningún dato personal en los registros.

## Decisión

- **Puerto de proveedor con adaptadores:**
  - `ModelProvider` entrega fragmentos de texto;
  - hay adaptadores para Workers AI (Cloudflare), Amazon Nova 2 Lite (Bedrock) y uno simulado;
  - `ASSISTANT_PROVIDER` y `ASSISTANT_MODEL`, que fija Terraform, eligen el proveedor;
  - cambiarlo no toca el código.
- **Workers AI mientras Bedrock siga en 0:**
  - modelo `@cf/google/gemma-4-26b-a4b-it` por el endpoint compatible con OpenAI;
  - el token (solo Workers AI) vive en SSM SecureString;
  - con unas 26 neuronas por mensaje, el tope de 250 mensajes diarios cabe en las 10.000 neuronas gratuitas.
- **El servicio vive en web:**
  - `POST /api/asistente` responde NDJSON (`delta`, `cards`, `done`, `error`);
  - lo usan las tres zonas por el mismo origen, con la sesión de Mi viaje;
  - eventos y guías no suman código de servidor.
- **Respuestas ancladas:**
  - el servidor elige hasta 14 candidatos del catálogo y los numera;
  - el modelo cita `[n]` y el servidor convierte solo esas citas en tarjetas, como máximo 4;
  - el modelo no tiene herramientas: no puede escribir en Mi viaje, y agregar siempre es un clic de la persona.
- **Límites:**
  - 6 mensajes por minuto y 30 por día por visitante, y 250 por día en el sitio;
  - contadores atómicos en DynamoDB con TTL;
  - el visitante es un HMAC de la IP con sal diaria, sin cookies.
- **Privacidad:**
  - la conversación vive en `sessionStorage` de la pestaña;
  - el registro guarda una línea de datos de operación por mensaje, sin texto, que lee un gráfico de Logs
    Insights.

## Desviaciones aceptadas

1. **Modelo fuera de AWS.** El modelo corre en Cloudflare, que ya es parte de la plataforma (el Worker del
   borde). La vuelta a Bedrock es configuración: `assistant_provider = "bedrock"` cuando AWS apruebe la cuota y
   el SDK esté instalado.
2. **La UI no está en el shell.** El botón «del shell» vive en `@viajacol/catalog`: el shell no puede importar
   las tarjetas ni «Agregar a Mi viaje», porque el catálogo depende del shell. Cada zona lo monta en su layout,
   como `WebVitalsReporter`.

## Alternativas descartadas

- **Llamadas a herramientas del modelo para agregar a Mi viaje:** dependen de la calidad del modelo y le dan
  capacidad de actuar.
- **Embeddings y un índice vectorial:** un recurso más para 96 fichas.
- **AI Gateway con Bedrock:** guardaría llaves de AWS de larga duración en Cloudflare.
- **Límites en memoria:** no valen entre instancias.

## Consecuencias

- El asistente se demuestra sin depender de la aprobación de AWS, y el informe puede justificar el puerto como
  decisión de arquitectura.
- Si el día se agota la asignación gratuita, el plan Free de Workers falla en vez de cobrar, y el asistente se
  muestra como no disponible.
- El panel es una isla de cliente cargada por intención. El botón no participa en LCP ni en CLS.
