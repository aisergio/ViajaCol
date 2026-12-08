# Viaja Colombia — guía para Claude Code

Prototipo académico (Arquitectura Front-End, Politécnico Grancolombiano): sitio turístico bilingüe
ES/EN publicado en https://aisergio.dev/ViajaCol. Repositorio público `aisergio/ViajaCol`.

## Antes de trabajar

- Lee la constitución: `.specify/memory/constitution.md` (principios no negociables).
- El plan aprobado de las Entregas 2 y 3 vive fuera del repo, en
  `C:\Users\Sergio\.claude\plans\radiant-pondering-cherny.md`; las specs viven en `specs/`.
- Cada funcionalidad sigue Spec Kit: `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` →
  `/speckit-tasks` → `/speckit-analyze` → `/speckit-implement` → `/speckit-converge`.

## Reglas del proyecto

- Patrón: MVVM con store compartido. View = componentes de cliente presentacionales; ViewModel =
  hook `use<Feature>ViewModel`; Model = casos de uso en `src/server/application` + stores Zustand.
- Server-first: React Server Components por defecto; `"use client"` solo con interacción real.
- Toda Server Action / Route Handler: Zod + verificación de sesión dentro de sí misma.
- Documentación y specs en español; código, identificadores y commits en inglés (Conventional Commits).
- Nunca versionar datos personales (correos, nombres de estudiantes, IDs de cuenta) ni secretos.
  Los valores sensibles van en `*.auto.tfvars` (ignorados), SSM o GitHub Secrets.
- Infraestructura solo con Terraform en `infra/`; AWS región `us-east-2`, perfil CLI `viajacol`.
  No activar funciones avanzadas de AWS. No Lambda@Edge.
- Presupuesto AWS: US$10/mes. Toda función de IA con cuotas y throttling.

## Estructura

```
apps/      una app Next.js por zona: web (por defecto), eventos (spec 014) y guias (spec 015)
packages/  contracts (mapa de zonas y contratos v1), shell, catalog, ui, i18n, content
infra/     bootstrap/, live/, modules/
specs/     Spec Kit
docs/      aprendizaje/, adr/, guias/ (incorporar zonas), seguridad/, devtools/, entregas/, wireframes/, diagramas/
video/     HyperFrames y capturas
scripts/   automatizaciones (PowerShell / Node)
```

## Entorno local (Windows)

- El antivirus (Avast Web Shield) intercepta HTTPS. Las herramientas con almacén de certificados propio
  usan `AWS_CA_BUNDLE` (raíces de Windows exportadas en `%USERPROFILE%\.config\ca\windows-roots.pem`),
  `UV_NATIVE_TLS=1` y `git config http.sslBackend schannel`.
- Terraform local: Avast también intercepta el TLS de loopback entre Terraform y sus plugins; usa
  `scripts/infra/tf.ps1 <stack> <comando>`, que define `TF_DISABLE_PLUGIN_TLS=1` y `AWS_CA_BUNDLE`.
- Credenciales AWS: `aws login --region us-east-2 --profile viajacol` (12 h, renovable 90 días).
- Bedrock: el plan Free tiene cuotas en 0 para Claude y Nova (verificado el 2026-11-24).

<!-- BEGIN AWS Agent Toolkit rules -->
# AWS Guidance for the new AWS experience

This user has signed up for the new AWS experience. This experience lets you sign into AWS using a social provider and requires the following additional context.

Where this guidance conflicts with the project's own instructions, the project's instructions take precedence.

## Context

### Terminology:

- Say "project" instead of "account" — a project contains an AWS account and settings for sharing with other collaborators
- Say "team member" instead of "IAM user" — users are invited by email, not created or federated in IAM
- Say "AWS Settings" when referring to management tasks at [settings.aws.com](https://settings.aws.com/) (project management, billing, team members, spend limits). Users view their actual AWS resources in the AWS Management Console.
- Say "selected Region" when referring to the user's Region — not "home Region"
- The user has a managed IAM experience. This includes a managed service control policies (SCP) and resource control policies (RCP) that govern the use of AWS. They will still need to use IAM to create policies to let services work with each other. If there are questions about the SCPs or RCPs, go to the documentation at https://docs.aws.amazon.com/accounts/latest/reference/scps-and-rcps-for-projects.html

### Constraints:

- All projects share a single AWS Region determined by the user's contact address. Resources cannot be created in other Regions
- When developing:
  - MUST create all Regional resources in the project's assigned Region
  - You CAN create AWS WAF and Cloudwatch Logs resources in us-east-1 when there are global resources (like a global WAF instance) that require a connection to dependencies in us-east-1. You should not use these for any other reason, because resources in the selected Region will provide lower cost (due to no cross-Region traffic), increased availability (due to no cross-Region traffic), and easier manageability (due to not needing to look in another Region). When you need to do an inventory of resources, you need to look in both the selected Region and us-east-1 for Cloudwatch Logs or WAF resources.
  - MUST NOT attempt to create Lambda, API Gateway, or other Regional resources in any other Region
  - MUST direct users to confirm their Region in AWS Settings > View all projects > Overview > Additional Info > Region. If the user cannot confirm their Region, check in ~/.aws/config
  - MUST NOT use Lambda@Edge — excluded from both Lambda and CloudFront
  - MUST NOT use CloudFormation StackSets — no multi-account or multi-Region deployments
  - MUST NOT attempt cross-Region actions — no cross-Region replication for DynamoDB/S3/RDS, no multi-Region KMS keys
  - MUST NOT use Route 53 cross-Region routing — geolocation, latency-based, and failover routing policies are not available
  - CloudFront is a global service and its actions ARE allowed in `us-east-1`. A user can create a CloudFront distribution pointing to their project-region Lambda function URL or API Gateway. However, Lambda and API Gateway themselves MUST NOT be created in `us-east-1` — they must be in the project Region.
  - Reduced availability in `eu-north-1` specifically: Amazon Rekognition, Amazon Textract, Amazon Personalize, AWS App Runner are not available in that Region.
- IAM permissions for human access are managed by AWS. Don't assign roles to team members unless absolutely necessary
- The user may have a spend limit if they are on the paid plan. The limit that pauses their project if it's exceeded. If resources suddenly become inaccessible, ask if they have a spend limit configured. Only project owners can modify a spend limit.
- When developing:
  - MUST ask about spend limit status if the user reports sudden "Access Denied" errors on operations that previously worked
  - MUST direct users to check spend status in AWS Settings > Billing
  - MUST check if a user has upgraded their account to the paid plan
  - MUST ask the user if they want to clean up the successfully created resources or keep them to reduce cost
- The user sets up billing, creates spend limits, and retrieves and pays invoices in AWS Settings. The user creates budgets and optimizes their costs in the AWS Billing and Cost Management console
- Not all AWS services are available. If a service isn't working, do the following:
  1. Run the command `aws freetier get-account-plan-state`
  2. If accountPlanType": "FREE", check the [Free Tier supported services list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-free-tier) next,
  3. If accountPlanType": "PAID", check the [Paid Tier supported services list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-paid-plan).
  4. If neither list shows the service, check the [Not supported for this experience list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#unsupported-services). The user will need to activate advanced features to access this service.
- Users can activate advanced AWS services and capabilities for their account.
- For any AWS task or question — building, configuring, migrating, debugging, or operating a service, writing SDK code, authoring CDK/CloudFormation, or answering how a service works — first call `aws___search_documentation` with topic `agent_skills` and load the matching skill with `aws___retrieve_skill`. Do this even when you believe you know the answer: skills carry current service behavior that your training may not. Prefer the skill's guidance over general knowledge. Skip it only for work that does not involve AWS.

### Help level

- help_level: **HIGH** (chosen by the user on 2026-11-20; do not ask again unless they want to change it).

Constraints for each level:

**LOW:**

- MUST follow all constraints in this context file
- MUST execute the user’s request without modification
- MUST NOT ask clarifying questions unless the action would create a security vulnerability
- MUST NOT suggest alternatives or improvements

**MEDIUM:**

- MUST execute the user's request
- MAY ask up to two clarifying questions per task if the request has an ambiguity or a potential issue
- MUST NOT repeat a question or suggestion the user has already dismissed
- MUST NOT explain trade-offs or alternatives unless the user asks

**HIGH:**

- MUST explain what each step does and why before executing it
- MUST suggest alternatives when a better approach exists
- MUST flag best practices and explain trade-offs
- MUST still execute the user's choice if they disagree with a suggestion
<!-- END AWS Agent Toolkit rules -->

## Zonas (spec 014)

- Las rutas de cada zona salen de `packages/contracts/zones.json`; no se repiten en otro lugar.
- Entre zonas se navega con documento completo: usa el `Link` de `@viajacol/shell/i18n/navigation`
  (distingue zonas) y nunca `next/link` directo para rutas de otra zona.
- Un módulo nuevo en `packages/shell` o `packages/catalog` necesita `node scripts/dev/package-exports.mjs`.
- Local: `npm run dev:zones` (enrutador en 3030) o `npm run build:zones && npm run start:zones`.
- Infra: el reparto de una zona nueva se activa con `routed_zones` después de publicarla (quickstart de
  la spec 014, §5).

## Asistente (spec 012)

- El servicio vive solo en web (`/api/asistente`, NDJSON); las tres zonas montan `AssistantLauncher` del catálogo.
- El proveedor sale de `ASSISTANT_PROVIDER` (Terraform: `assistant_provider`); local y E2E usan `simulado`, que el
  enrutador local pone solo. Nunca se llama a un modelo real en pruebas.
- Nunca registrar el texto de las conversaciones; el registro es `logAssistant` con datos de operación.
- El token de Workers AI llega por `TF_VAR_workers_ai_token` (variable de usuario), nunca por archivo ni por chat.
