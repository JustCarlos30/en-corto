# En Corto

**La profesional organiza sus citas y cobros en la app y el dashboard; el paciente paga con CoDi desde WhatsApp. «¡Ya cayó!» llega solo cuando el banco confirma.**

```mermaid
flowchart LR
    accTitle: En Corto en una línea
    accDescr: La profesional pide en la app o el dashboard, el asistente propone, ella aprueba, el worker ejecuta, el paciente paga con CoDi por WhatsApp y el servidor verifica el pago.
    A["👩‍⚕️ Pide en la app<br/>o el dashboard"] --> B["🧠 El asistente propone"] --> C["👍 Ella aprueba"] --> D["⚙️ El worker ejecuta"] --> E["📱 El paciente paga<br/>con CoDi (WhatsApp)"] --> F["🏦 El servidor verifica"] --> G["✅ «¡Ya cayó!»"]
```

## En 30 segundos

- **Para quién:** profesionales independientes que agendan y cobran a sus pacientes (nutriólogas, psicólogos, fisioterapeutas…).
- **El problema:** pasar la CLABE a mano y creer en capturas de pantalla de «ya te pagué».
- **La solución:** una **app móvil** y un **dashboard web** donde la profesional platica con su asistente, aprueba planes, crea y cobra citas y ve quién pagó. Al paciente le llega todo por **WhatsApp**: apartar la cita, pagar con CoDi, recordatorios y cambios.
- **Lo diferente:** el asistente propone, la profesional aprueba, el worker ejecuta y el servidor verifica. Un pago cuenta solo con el aviso firmado de pey **y** una consulta que lo confirma como pagado. Una captura nunca cuenta.

## Documentación

| Para todos | Para el equipo técnico |
| --- | --- |
| [1 · Qué es](docs/guia/01-que-es.md) | [Índice técnico](docs/tecnico/README.md) |
| [2 · Cómo funciona](docs/guia/02-como-funciona.md) | [Arquitectura del código](docs/tecnico/architecture.md) |
| [3 · El asistente y su loop](docs/guia/03-asistente.md) | [Decisiones (ADR)](docs/tecnico/README.md#decisiones-adr) |
| [4 · Seguridad y datos](docs/guia/04-seguridad.md) | [Seguridad y CybOps](SECURITY.md) |
| [5 · Arquitectura](docs/guia/05-arquitectura.md) | [AWS y Terraform](docs/tecnico/aws.md) |
| [6 · Tareas (YC-01 a YC-12)](docs/guia/06-tareas.md) | [Integraciones](docs/tecnico/README.md#integraciones) |
| [7 · Demo del hackatón](docs/guia/07-demo-hackaton.md) | [WhatsApp del paciente](docs/tecnico/flujos-whatsapp.md) |
| [Vistas interactivas (Archify)](docs/archify/index.html) | [Contrato de la API v1](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/openapi.yaml) |

## Estado

| | Estado |
| --- | --- |
| App móvil y dashboard web sobre la API v1 (alta, acceso con código, chat, planes, cobros, pacientes, memoria, Google Calendar, avisos) | **Implementado, apagado en producción.** El código está en `main` y probado con simuladores y E2E; producción corre con `API_V1=off`, así que hoy `/v1` responde 404 y ni la app ni el dashboard funcionan ahí |
| WhatsApp del paciente (apartar cita, pagar, recordatorios, reagendar) | **Implementado** y probado con simuladores |
| Cobro CoDi (push y QR) con verificación doble | **Propuesto (sin verificar con dinero real).** Programado y probado con simuladores; todavía no hay un pago real verificado de punta a punta |
| «Alma» del equipo (cómo trabaja y habla: voz, trato, presentación y reglas) | **Propuesto (en PR, sin integrar)**; no cambia la aprobación ni la verificación de pagos |
| Camino anterior de la operadora | Producción todavía lo sirve mientras se retira: [En retiro](docs/tecnico/deuda-arquitectura.md#en-retiro) |

Para encender la API v1 en producción faltan pasos previos (roles de Atlas, migración de teléfonos, secretos y la aprobación de la plantilla del código de acceso). Detalle: [tareas del proyecto](docs/guia/06-tareas.md) y [AWS y Terraform](docs/tecnico/aws.md).

---

## Para desarrolladores

Este repo es el **repo padre**: une con git submodules un repo por app y guarda lo que cruza entre ellas (documentación, recorridos E2E y contratos).

```text
backend/     → en-corto-backend    api + worker + núcleo (domain, application, config, adapters)
landing/     → en-corto-landing    sitio estático (Astro)
infra/       → en-corto-infra      Terraform: bootstrap, foundation, atlas, runtime, site
dashboard/   → en-corto-dashboard  dashboard web de la profesional (React), cliente de la API v1
mobile/      → en-corto-mobile     app móvil de la profesional (Expo), cliente de la API v1
contracts/   pruebas entre repos (p. ej. colecciones de Mongo ↔ roles de Atlas)
testing/e2e/ recorridos completos con simuladores (levanta backend con Docker Compose)
docs/        guia/ (para todos) · tecnico/ (referencia) · archify/ (diagramas HTML)
```

Cada app se desarrolla, prueba y despliega en **su** repo; aquí solo se fija qué versión de cada una va junta. Las reglas de negocio viven una sola vez en `backend/packages/application`: la app y el dashboard solo muestran estado y mandan órdenes a la API v1; WhatsApp es el canal del paciente.

**Requisitos:** Node 22, pnpm 9 y Docker Compose.

```sh
git clone --recursive https://github.com/JustCarlos30/en-corto.git
cd en-corto
pnpm install && pnpm setup:tools
pnpm check             # lint, contratos entre repos, selector E2E y enlaces de docs
pnpm e2e --all         # demo sintética completa: sin mensajes ni dinero reales
```

| Comando | Qué hace |
| --- | --- |
| `pnpm sync` | Baja los submodules en el commit que fija este repo |
| `git submodule update --remote <app>` | Mueve una app a lo último de su `main` (luego commit + PR aquí) |
| `pnpm check` | Lo mismo que el CI de cada PR |
| `pnpm test:contracts` | Contratos entre backend e infra |
| `pnpm e2e:plan` / `pnpm e2e` | Explica / ejecuta los recorridos E2E que toca el cambio |
| `pnpm docs:check` | Verifica los enlaces de la documentación |
| `pnpm secrets:scan` | Busca secretos en todo el historial |

**Flujo de un cambio:** PR en el repo de la app → merge → Dependabot (o tú, con `git submodule update --remote`) abre aquí el PR que sube el puntero → e2e y contratos corren contra esa combinación.
