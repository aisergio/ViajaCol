# Quickstart: validar el asistente (spec 012)

## 1. Local, con el proveedor simulado

Sin `ASSISTANT_PROVIDER`, el asistente usa el proveedor simulado (respuestas fijas con citas `[1]` y `[2]`).

```bash
npm run dev:zones        # las tres zonas: http://localhost:3030/ViajaCol
```

- Abrir `/ViajaCol/sitios/valle-de-cocora`, `/ViajaCol/calendario` y `/ViajaCol/guias/pacifica`.
- En cada una, pulsar el botón del asistente, preguntar algo y ver el texto progresivo y las tarjetas.
- `Esc` cierra el panel y el foco vuelve al botón.

## 2. Pruebas

```bash
npm run test:coverage    # contrato, casos de uso, adaptadores, store y ViewModel (≥ 80 %)
npm run e2e              # incluye apps/web/e2e/asistente.spec.ts con axe en las tres zonas
npm run test:scripts     # pipeline y prueba de humo
```

## 3. Infraestructura (con `aws login` del usuario)

1. Hacer el plan guardado con `-target` de `aws_dynamodb_table.assistant_limits`, `aws_ssm_parameter.workers_ai_token`,
   `aws_iam_role_policy.web_assistant`, `module.web` y `aws_cloudwatch_dashboard.rum`; revisarlo y aplicarlo.
   Terraform crea el parámetro con el relleno `sin-token` e ignora los cambios posteriores de su valor.
2. El usuario crea el token de Workers AI («Use REST API» → «Create a Workers AI API Token») y lo pega en la consola
   de Parameter Store (us-east-2, editar `/viajacol/web/workers-ai-token`), sin pasarlo por el chat, por archivos ni
   por variables de entorno. Así el token no queda en el plan ni en el estado de Terraform. Con el relleno, el
   asistente responde «no disponible»; cada instancia relee el token cada 10 minutos.
3. Pedir la cuota de Nova 2 Lite con Service Quotas (con el OK del usuario) y anotar el número de solicitud en la
   evidencia. El valor pedido debe superar el valor por defecto de la cuota (8.000.000 de tokens por minuto).

## 4. Producción

- `curl https://aisergio.dev/ViajaCol/api/asistente` responde `{"status":"ok","zone":"web","provider":"workers-ai"}`.
- La prueba de humo de web pasa (salud, 400 y 403).
- **US1**: preguntar desde una página de cada zona; las tarjetas abren páginas existentes.
- **US2**: con la cuenta de prueba y el viaje «Pacífico» (25 sep – 2 oct 2027), pedir recomendaciones y agregar las
  Fiestas de San Pacho desde una tarjeta («Coincide con tus fechas»).
- **US4**: 7 mensajes en un minuto: el séptimo recibe el aviso de límite. En el registro de web no aparece el texto
  de los mensajes.
- **US5**: el gráfico del asistente en `viajacol-rum` muestra los mensajes por zona y proveedor en menos de 5 minutos.
- **SC-003 y SC-004**: correr las 20 preguntas del catálogo y las 20 de fuera de tema o de instrucciones, y
  registrar los resultados en `evidencia.md`.
