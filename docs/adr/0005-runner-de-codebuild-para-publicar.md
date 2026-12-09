# ADR 0005 — Runner de CodeBuild para publicar desde GitHub Actions

- **Estado**: aceptado (2026-11-25); actualizado el 2026-11-26 (la aprobación en su propio job) y el
  2026-12-08 (un solo runner por ejecución)
- **Contexto**: la SCP del proyecto en la nueva experiencia de AWS bloquea la federación OIDC de
  GitHub, y la constitución prohíbe las llaves de larga duración. Además, el repositorio es público
  y cualquiera puede abrir un PR.

## Decisión

- **Compilar en GitHub:** en `ubuntu-24.04-arm`, gratis en repositorios públicos.
- **Publicar en un runner de CodeBuild:** el proyecto `viajacol-deploy` usa cómputo Lambda arm64 de
  2 GB y entra por la etiqueta `codebuild-viajacol-deploy-<run>-<intento>`. Las credenciales salen del
  rol del proyecto: son temporales y no salen de AWS.
- **Filtrar el webhook:** `WORKFLOW_JOB_QUEUED` + `ACTOR_ACCOUNT_ID` anclado (`^<id>$`), por el
  boletín 2026-002-AWS sobre filtros sin anclar.
- **Aprobar la publicación:** un job propio, `aprobar`, usa el entorno `production`, que exige la
  aprobación del responsable. Corre en un runner de GitHub, y los jobs de CodeBuild dependen de él
  (ver la actualización).
- **Secretos de despliegue:** los `DEPLOY_*` son nombres de recursos, no credenciales. Van como
  secretos del repositorio para que se enmascaren en los registros públicos.

## Alternativas descartadas

- **Llaves de IAM en secretos de GitHub:** viola el principio V.
- **Publicar siempre desde el PC del responsable:** sin trazabilidad y con riesgo de errores. Queda
  como respaldo documentado en el quickstart.
- **CodePipeline:** duplica la canalización fuera de GitHub y cuesta US$1 al mes por pipeline V1.

## Consecuencias

- ✅ Ni un fork ni un tercero pueden usar el runner.
- ✅ La evidencia de cada publicación queda en Actions: el resumen, el artefacto y la prueba de humo.
- ⚠️ El primer `apply` puede fallar por la propagación de IAM del rol (*«User is not authorized to
  access connection»*). Repetirlo lo resuelve.
- ⚠️ El webhook es una integración en el repositorio: se activa con `enable_deploy_runner` y con la
  aprobación del dueño.

## Actualización (2026-11-26): la aprobación en su propio job

### Incidente

En la primera publicación (ejecución 45760538715), el job de CodeBuild declaraba el entorno
`production`:

1. GitHub envió `workflow_job.queued` unos segundos antes de registrar que el job esperaba
   aprobación. CodeBuild arrancó el runner de inmediato.
2. El runner esperó sin trabajo hasta el límite del cómputo Lambda (15 minutos) y terminó por tiempo
   un minuto antes de la aprobación.
3. Al aprobar, GitHub envió otro `queued`. CodeBuild lo asoció al build ya terminado y no lanzó otro,
   así que el job quedó en cola sin runner.

Se resolvió cancelando y relanzando el job. En el segundo intento CodeBuild respondió *«Deployment
status is not 'queued'»* y esperó la aprobación, como debía: la falla depende del orden de los
eventos.

### Decisión

- **Aprobación aparte:** el job `aprobar` corre en un runner de GitHub y usa el entorno
  `production`.
- **Jobs de CodeBuild sin entorno:** `publicar` y `restaurar` dependen de `aprobar`. Se crean ya
  aprobados, así que su runner arranca solo cuando hay trabajo.
- **Secretos del repositorio:** los `DEPLOY_*` pasan del entorno al repositorio, porque los jobs que
  los usan ya no declaran el entorno.

### Consecuencias

- ✅ La aprobación puede tardar lo que haga falta (GitHub espera hasta 30 días) sin gastar minutos de
  CodeBuild.
- ✅ La aprobación se puede dar mientras compila el paquete.
- ⚠️ Volver a ejecutar solo los jobs fallidos reutiliza la aprobación del intento anterior. Solo el
  responsable puede hacerlo.
- ⚠️ Los secretos del repositorio también llegan a los PR de ramas propias, no a los de forks. No dan
  acceso a AWS: eso lo da el runner, que solo atiende jobs del responsable.

### Verificación

En la segunda publicación (ejecución 45907930371), el runner de CodeBuild arrancó 14 s después de la
aprobación y la versión quedó visible 53 s después de aprobar. Luego se borraron los `DEPLOY_*` del
entorno.

## Actualización (2026-12-08): un solo runner por ejecución

### Incidente

La cuota «Concurrently running builds for ARM Lambda/2GB» de la cuenta es 2, como la de los demás
tamaños de Lambda (la de EC2 ARM es 15). Con cómputo Lambda, CodeBuild no deja builds en cola. Si llega
el aviso de un runner de más, responde 400 (*«Cannot have more than 2 concurrent builds…»*) y GitHub no
reenvía la entrega rechazada.

1. En el lanzamiento de guías (spec 015, ejecución 47809857740), la matriz de tres zonas pidió tres
   runners a la vez. «Publicar guias» se quedó en cola hasta que se canceló.
2. `max-parallel: 2` (PR #53) no lo evitó. En la publicación de la spec 012 (ejecución 48189629977),
   GitHub avisó de los tres jobs al crear la matriz, aunque solo dejara correr dos, y CodeBuild rechazó
   el de web. Además, `max-parallel` soltó primero a web, que no tenía runner, y retuvo a guías, cuyo
   runner esperó un minuto sin trabajo. Con una zona más lenta, ese runner habría llegado al límite de
   15 minutos. Web esperó 1 h 35 min, hasta que se reenvió a mano la entrega del webhook.

### Decisión

- **Un solo job de CodeBuild por ejecución:** `publicar` y `restaurar` dejan de ser matrices.
  `scripts/deploy/deploy-zones.sh` recorre las zonas una tras otra en el orden del mapa. Web va primero
  porque ofrece servicios a las otras zonas, como el asistente.
- **Cada zona sigue aparte:** pasa por su prueba de humo, y si falla, las demás siguen y el job termina
  con error (FR-021 de la spec 014). Cada zona recibe una parte igual de 12 de los 15 minutos del runner,
  para que una zona colgada no deje sin tiempo a las demás.
- **Una etiqueta propia por job** (`publicar` y `restaurar`), como recomienda la guía de CodeBuild para
  que ningún job tome el runner de otro.
- **Paquetes:** se siguen compilando en una matriz en GitHub. El artefacto de cada zona guarda su carpeta,
  y el runner los junta en `dist/<zona>`.
- **Guarda:** `scripts/deploy/runner.test.mjs` falla si un job de CodeBuild vuelve a tener una matriz.

### Alternativas descartadas

- **Dos tandas encadenadas con `needs`:** CodeBuild cierra cada build 1–2 s después de que GitHub da el
  job por terminado, y GitHub crea los jobs siguientes en ese mismo segundo. La segunda tanda podía chocar
  otra vez con la cuota.
- **Runner en EC2:** ahí los builds sí esperan en cola, pero EC2 arranca más lento que Lambda y pone en
  riesgo restaurar en menos de un minuto (FR-018 de la spec 014).
- **Pedir más cuota:** depende de AWS y no cambia el mecanismo: si algún día hay más jobs que cuota, el
  aviso rechazado se sigue perdiendo. Queda como opción si las publicaciones en serie llegan a pesar.

### Consecuencias

- ✅ Nunca hay más de un runner por ejecución, y las ejecuciones de producción van de una en una
  (`concurrency`), así que la cuota de 2 alcanza con margen.
- ✅ Cancelar una ejecución tampoco deja a la siguiente sin runner. Con cómputo Lambda, CodeBuild no
  detiene el build de un job cancelado: sigue hasta los 15 minutos y ocupa un cupo. Con un runner por
  ejecución, queda libre el otro.
- ✅ Web, que ofrece servicios a las otras zonas, se publica antes que ellas.
- ⚠️ Publicar las tres zonas tarda la suma de las tres y no la más lenta: unos 2,5 minutos en lugar de 1,
  porque cada zona tarda de 50 a 65 s.
- ⚠️ Actions muestra un solo job, con un grupo por zona en el registro y una fila por zona en el resumen.
- ⚠️ Volver a ejecutar el job repite todas las zonas de la ejecución, con la aprobación del primer
  intento. Al publicar no cambia nada en las zonas que ya estaban bien: el mismo paquete da la misma
  versión de Lambda. Una restauración sin versión, en cambio, movería una versión más atrás a las zonas
  ya restauradas, así que `deploy-zones.sh` no la repite. Para repetir solo una zona, se lanza una
  ejecución manual con esa zona (y la versión, si es una restauración).

### Verificación

Pendiente: la primera publicación de las tres zonas después de fusionar este cambio. Como el cambio toca
`deploy.yml`, esa ejecución publica todas las zonas.
