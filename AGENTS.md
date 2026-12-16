# AGENTS.md

Briefing para agentes de código y personas que llegan a este repo. Es la **única** fuente de reglas de trabajo del repo padre; si otro archivo (por ejemplo un `CLAUDE.md`) aparece, debe ser solo un puntero a este.

## Qué es En Corto

Una nueva forma de cobrar con **CoDi**: le cobra a toda la agenda de una profesional independiente, cita por cita, y el pago aparta la cita. Ella pide y aprueba en la **app móvil** o la **web**; un equipo de agentes arma cada cobro y nada que toque a un paciente o a un cobro se ejecuta sin su «sí». El paciente usa solo **WhatsApp** y paga con CoDi desde la app de su banco; el dinero va directo a la cuenta de ella. Solo cuando el banco confirma, a ella le llega «¡Ya cayó!». Al escribir cualquier texto, primero el cobro y luego el equipo: [docs/marca.md](docs/marca.md). Producto en detalle: [docs/](docs/README.md). Estado real: [docs/estado/README.md](docs/estado/README.md).

## Mapa de repos

Este repo es el **padre**: une cinco submódulos y guarda lo que cruza entre ellos. Cada submódulo tiene su propio `README.md`, sus pruebas, su CI y su release. **No edites archivos dentro de un submódulo desde aquí**: abre el PR en su repo.

| Carpeta | Repo | Qué es | Stack | Docs propias |
| --- | --- | --- | --- | --- |
| `backend/` | en-corto-backend | api (HTTP) + worker (trabajo con proveedores) | Node 22, TypeScript, `node:http`, MongoDB 7, Turbo, Vitest, Claude vía `@anthropic-ai/sdk` | `docs/api/openapi.yaml`, `docs/api/DECISIONS.md` (D1–D35), `docs/deuda.md`, `packages/application/AGENTS.md` |
| `dashboard/` | en-corto-dashboard | Web de la profesional, servida en `/app/` | React 19, Vite, react-router, Vitest | `README.md`, `src/api/README.md` |
| `mobile/` | en-corto-mobile | App de la profesional | Expo (expo-router), React Native, Vitest | `README.md`, `docs/push.md` |
| `landing/` | en-corto-landing | Sitio público estático | Astro | `README.md` |
| `infra/` | en-corto-infra | AWS y MongoDB Atlas | Terraform (stacks `bootstrap`, `foundation`, `atlas`, `runtime`, `site`) | `docs/tecnico/aws.md` |

Lo que vive aquí: `docs/` (producto, arquitectura, infraestructura, estado, hackatón), `testing/e2e/` (recorridos de punta a punta), `scripts/e2e/` (selector por impacto), `contracts/` (pruebas entre repos, p. ej. colecciones del backend contra roles de Atlas), `compose.yaml`.

Los punteros de submódulos pueden ir **atrás** de `main` de cada repo. Para leer el código actual de una pieza, mira el `main` de su repo, no el puntero.

## Reglas de oro (invariantes)

1. **Propone → aprueba → ejecuta → verifica.** El modelo o un formulario propone; la profesional aprueba; el worker ejecuta; el servidor verifica. Ningún atajo.
2. **Un pago solo cuenta** con el webhook firmado de pey **y** una consulta `GET /transaction/{id}` que diga `PAID` con el mismo id, monto, `MXN`, `CODI` y tipo (push o QR). Una captura, un «ya pagué», un «Confirmo» o un botón nunca cuentan.
3. **El api nunca escribe cobros** (`payment_charges`). Solo el worker. `pnpm test:contracts` lo comprueba contra los roles de Atlas.
4. **Nadie borra** en Mongo: lo que vence lo purga un índice TTL.
5. **Nada al paciente sin consentimiento**, sin BAJA y, fuera de la ventana de 24 h, solo con plantilla aprobada.
6. **WhatsApp es solo del paciente.** La profesional usa la app y la web.
7. **El equipo es presentación:** por dentro hay un asistente con herramientas de solo lectura. El Banco no es IA.
8. **Los clientes no tienen reglas de negocio:** viven en `backend/packages/application` y `domain`.

## Seguridad y privacidad

- **Todos los repos son públicos.** Nunca subas secretos, tokens, teléfonos o correos reales, CLABE reales, URIs de Mongo, ids de cuenta, ARN, nombres de buckets ni dominios del despliegue. En docs se describen roles, no valores.
- Personas y montos de ejemplo son ficticios y se dicen ficticios.
- Gitleaks corre en el pre-commit (`pnpm setup:tools` lo instala en `.tools/bin`) y en cada PR. Si encuentra una credencial: primero revocarla, luego limpiar.
- Más: [SECURITY.md](SECURITY.md).

## Cómo se trabaja

- **Nunca hagas commit a `main`.** Todo entra por PR desde una rama `feature/`, `fix/`, `chore/`, `docs/`, `refactor/`, `test/`, `ci/`, `perf/`, `build/` o `hotfix/` (el workflow `promotion` rechaza otras; Dependabot usa `dependabot/`).
- **Commits convencionales en español, asunto en minúsculas**: `docs: reorganiza el índice`, `fix(e2e): espera 404 en /auth/me`.
- **commitlint rechaza `Co-Authored-By`** (regla propia en `commitlint.config.cjs` y un paso del workflow `pr`). No lo agregues.
- Un PR describe qué cambia, qué E2E lo cubre y cómo se verificó (plantilla en `.github/pull_request_template.md`).

### Qué pasa al integrar a `main`

| Repo | Workflow | Qué hace |
| --- | --- | --- |
| padre | — | Nada se despliega. `pr.yml` (lint, tipos, contratos, selector, enlaces, commitlint, gitleaks) y `e2e.yml` (recorridos por impacto en PR; todos cada noche) corren en cada PR. Dependabot abre a diario un PR por submódulo para subir su puntero. |
| backend | `release.yml` (environment `release-images`) | Construye las imágenes de api y worker, las sube a ECR y manda `images-published` a infra. No despliega: infra aplica runtime **con aprobación**. |
| dashboard | `release.yml` (`release-dashboard`) | `pnpm check`, build con base `/app/`, sube a S3 e invalida CloudFront. **Publica directo.** |
| landing | `release.yml` (`release-site`) | Build de Astro, sube a S3 e invalida CloudFront. **Publica directo.** |
| infra | `release.yml` | Planea `foundation` y `site`; aplica lo que cambió y `runtime` con imágenes, cada uno **con aprobación**. Atlas y `bootstrap` se aplican **a mano**. |
| mobile | — | Sin release automático; la APK se compila a mano y se publica como release de GitHub (`app-X.Y.Z`, archivo `en-corto.apk`). |

Detalle: [docs/infraestructura/README.md](docs/infraestructura/README.md).

## Comandos del repo padre

Verificados contra `package.json`. Requieren Node 22 y pnpm 9; los E2E, Docker Compose.

| Comando | Qué hace |
| --- | --- |
| `pnpm install` | Instala las herramientas del padre (el workspace solo incluye `testing/*`) e instala los hooks de lefthook |
| `pnpm sync` | `git submodule update --init --recursive`. **Hazlo antes de `pnpm check`**: las pruebas de contratos leen `backend/` e `infra/` y fallan si los submódulos están vacíos |
| `pnpm setup:tools` | Instala gitleaks verificado por SHA-256 (Linux x86_64) |
| `pnpm check` | `lint` + `typecheck` + `test:contracts` + `test:scripts` + `docs:check`. Lo mismo que el CI de cada PR, salvo commitlint y gitleaks |
| `pnpm test:contracts` | Contratos entre backend e infra (roles de Atlas) |
| `pnpm docs:check` | Enlaces rotos en `README.md`, `SECURITY.md` y `docs/**/*.md` (no revisa este archivo) |
| `pnpm e2e:plan` | Explica qué recorridos E2E selecciona tu cambio, sin contenedores |
| `pnpm e2e` | Ejecuta esa selección; también `--base main`, `--flow <id>` o `--all` |
| `pnpm secrets:scan` | Gitleaks sobre todo el historial |
| `pnpm test:templates` | Vista previa de plantillas en el laboratorio de `preview` |

Recorridos E2E: `templates`, `kapso-replies`, `app-v1`, `signup`, `payments`, `patient-flow`, `operator-pointer` ([docs/desarrollo/e2e.md](docs/desarrollo/e2e.md)). Cada submódulo se instala y prueba en su propio repo (`pnpm install && pnpm check` dentro de él); este repo no los instala.

## Vocabulario

Usa estas palabras en UI y docs; no inventes sinónimos.

| Di | No digas |
| --- | --- |
| **Por aprobar** | pendientes de autorización, cola de aprobación |
| **tu equipo** / **el equipo** | el bot, la IA, los agentes (para la profesional) |
| **«¡Ya cayó!»** | pago recibido (para la profesional) |
| **Van X de N** | progreso, X/N |
| **Aprobar**, **Aprobar todo** | autorizar, confirmar |
| **el alma de tu equipo** | personalidad, prompt |
| **la profesional** (en docs técnicos también «operadora») | usuario, cliente |
| **el paciente** | cliente final, usuario |

## Retirado: no reintroducir

- La **operadora por WhatsApp** (comandos, «Sí» por chat, sesión del chat). Hoy, si la profesional escribe al bot, recibe una vez «la app está en…» (D16).
- El **panel web viejo** (`/panel`, `/vincular`, `/conectar`).
- **Entrar con código por WhatsApp (OTP).** En `live` responde 410; queda solo en `preview` para el E2E.
- **Sesión web por cookie** (`/auth/me`, `/auth/logout`, modo cookie del dashboard). El PR #30 del backend la borró; sus rutas responden 404.

Lista con su estado: [docs/estado/deuda.md](docs/estado/deuda.md#en-retiro).

## Dónde mirar primero

| Tarea | Empieza en |
| --- | --- |
| Entender el producto | [docs/producto/](docs/producto/01-que-es.md) |
| Una regla de negocio o un endpoint | backend `packages/application`, `docs/api/DECISIONS.md` y `openapi.yaml` |
| Cobros y verificación de pagos | [docs/arquitectura/cobro.md](docs/arquitectura/cobro.md), backend `packages/domain/src/payments/` |
| WhatsApp del paciente | [docs/arquitectura/paciente-whatsapp.md](docs/arquitectura/paciente-whatsapp.md), backend `use-cases/patient-flow.ts` |
| Login | [docs/arquitectura/entrar-con-google.md](docs/arquitectura/entrar-con-google.md) |
| Una colección nueva de Mongo | [docs/arquitectura/datos.md](docs/arquitectura/datos.md), `infra/aws/atlas/users.tf`, `contracts/atlas-roles.test.mjs` (el permiso se aplica a mano en Atlas antes de desplegar) |
| Una pantalla | `dashboard/src/views/`, `mobile/src/app/`; la tabla del equipo en `src/lib/agents.ts` de cada cliente |
| Despliegue o AWS | [docs/infraestructura/README.md](docs/infraestructura/README.md), repo de infra |
| Un E2E | `testing/e2e/`, `scripts/e2e/impact.mjs`, [docs/desarrollo/e2e.md](docs/desarrollo/e2e.md) |
| Qué falta | [docs/estado/README.md](docs/estado/README.md) |
