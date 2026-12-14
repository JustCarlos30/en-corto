# En Corto

**Cobra las citas de tu consultorio por WhatsApp con CoDi. «¡Ya cayó!» llega solo cuando el banco confirma.**

```mermaid
flowchart LR
    accTitle: En Corto en una línea
    accDescr: La profesional pide, la IA propone, ella aprueba, el paciente paga con CoDi y el banco confirma.
    A["👩‍⚕️ Pide por WhatsApp"] --> B["🧠 La IA propone"] --> C["👍 Ella aprueba"] --> D["📱 El paciente paga<br/>con CoDi"] --> E["🏦 Doble verificación"] --> F["✅ «¡Ya cayó!»"]
```

## En 30 segundos

- **Para quién:** profesionales independientes que agendan y cobran por WhatsApp (nutriólogas, psicólogos, fisioterapeutas…).
- **El problema:** pasar la CLABE a mano y creer en capturas de pantalla de «ya te pagué».
- **La solución:** un asistente en WhatsApp que entiende texto, voz y fotos, propone cobros CoDi, los manda **solo con aprobación** y confirma cada pago **dos veces** con el proveedor.
- **Lo diferente:** la IA propone, la persona decide y el servidor verifica. Una captura nunca cuenta como pago.

## Documentación

| Para todos | Para el equipo técnico |
| --- | --- |
| [1 · Qué es](docs/guia/01-que-es.md) | [Índice técnico](docs/tecnico/README.md) |
| [2 · Cómo funciona](docs/guia/02-como-funciona.md) | [Arquitectura del código](docs/tecnico/architecture.md) |
| [3 · El asistente y su loop](docs/guia/03-asistente.md) | [Decisiones (ADR)](docs/tecnico/README.md#decisiones-adr) |
| [4 · Seguridad y datos](docs/guia/04-seguridad.md) | [Seguridad y CybOps](SECURITY.md) |
| [5 · Arquitectura](docs/guia/05-arquitectura.md) | [AWS y Terraform](docs/tecnico/aws.md) |
| [6 · Tareas (YC-01 a YC-12)](docs/guia/06-tareas.md) | [Integraciones](docs/tecnico/README.md#integraciones) |
| [7 · Demo del hackatón](docs/guia/07-demo-hackaton.md) | [Flujos de WhatsApp](docs/tecnico/flujos-whatsapp.md) |

## Estado

| | |
| --- | --- |
| Asistente por WhatsApp y portal web | ✅ Desplegado en AWS |
| App móvil y dashboard web (API v1) | 🟡 Programados y probados de punta a punta con simuladores; se encienden con `API_V1` |
| Cobro CoDi (push y QR) y doble verificación | 🟡 Programado y probado con simuladores |
| Primer pago real de punta a punta | ⏳ Pendiente de la cuenta CoDi productiva |

Detalle: [tareas del proyecto](docs/guia/06-tareas.md).

---

## Para desarrolladores

Este repo es el **repo padre**: une con git submodules un repo por app y guarda lo que cruza entre ellas (documentación, recorridos E2E y contratos).

```text
backend/     → en-corto-backend    api + worker + núcleo (domain, application, config, adapters)
landing/     → en-corto-landing    sitio estático (Astro)
infra/       → en-corto-infra      Terraform: bootstrap, foundation, atlas, runtime, site
dashboard/   → en-corto-dashboard  web para la operadora (React)
mobile/      → en-corto-mobile     app móvil (Expo)
contracts/   pruebas entre repos (p. ej. colecciones de Mongo ↔ roles de Atlas)
testing/e2e/ recorridos completos con simuladores (levanta backend con Docker Compose)
docs/        guia/ (para todos) · tecnico/ (referencia) · archify/ (diagramas HTML)
```

Cada app se desarrolla, prueba y despliega en **su** repo; aquí solo se fija qué versión de cada una va junta. Las reglas de negocio viven una sola vez en `backend/packages/application`: dashboard, mobile y WhatsApp solo muestran estado y mandan órdenes a la API.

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
