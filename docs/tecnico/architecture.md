# Arquitectura de En Corto

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/05-arquitectura.md)

La profesional (en los ejemplos, Mariana, nutrióloga ficticia) trabaja en la app móvil y en el dashboard web. Los dos son clientes de la API v1 y no tienen reglas de negocio. WhatsApp es solo del paciente. El backend es un monorepo TypeScript con pnpm y Turbo: un proceso **api** que recibe peticiones y webhooks, un proceso **worker** que hace todo lo que habla con proveedores y MongoDB como única vía entre los dos.

**Estado:** todo lo de `/v1` está **implementado, apagado en producción** (`API_V1=off`; con `off`, `/v1` responde 404). Producción todavía sirve el canal anterior hasta desplegar el cambio de backend `refactor/un-solo-enfoque` ([En retiro](deuda-arquitectura.md#en-retiro)). El cobro real de punta a punta está **propuesto (sin verificar con dinero real)**.

## Superficies

| Superficie | Qué es | Dónde vive |
| --- | --- | --- |
| App móvil | Expo (expo-router). Entrar con código, alta, Hoy, Planes, Chat, Cobros, Pacientes y Ajustes; «¡Ya cayó!» a pantalla completa. Cliente de `/v1` y modo demo sin backend. | [en-corto-mobile](https://github.com/JustCarlos30/en-corto-mobile/blob/main/README.md) |
| Dashboard web | React, servido en `/app/` del mismo origen que la API (bucket privado detrás de CloudFront). Hoy, Nuevo (formularios que arman `POST /v1/plans`), Planes, Chat, Cobros, Pagos, Pacientes, Avisos, Equipo, Ajustes y la puesta a punto `/listo`. | [en-corto-dashboard](https://github.com/JustCarlos30/en-corto-dashboard/blob/main/README.md) |
| Landing | Sitio estático en Astro, publicado aparte por infra (`site`). No toca la API. | [en-corto-landing](https://github.com/JustCarlos30/en-corto-landing) |
| api | HTTP: `/v1/*` (solo JSON, con bearer), `/v1/events` (SSE), `/webhooks/kapso`, `/webhooks/pey`, `/oauth/callback`, `/health`. No tiene credenciales para enviar mensajes ni para crear cobros. | [`apps/api`](https://github.com/JustCarlos30/en-corto-backend/blob/main/apps/api/src/main.ts) |
| worker | Ejecuta planes aprobados, crea cobros en pey, manda WhatsApp por Kapso (plantillas y mensajes al paciente), concilia pagos, manda push por Expo, registra la CLABE en pey y llama a Google Calendar por MCP. | [`apps/worker`](https://github.com/JustCarlos30/en-corto-backend/blob/main/apps/worker/src/main.ts) |
| MongoDB | Atlas M0 en producción. Colas, outbox de eventos, sesiones, cobros y pacientes. Ver [modelos](modelos.md). | — |
| Kapso | WhatsApp del paciente (plantillas y mensajes dentro de la ventana de 24 h) y las dos plantillas a la profesional: código de acceso y «¡Ya cayó!». Ver [Kapso](integrations/kapso.md). | Proveedor |
| pey | Cobro CoDi por push o QR, webhook firmado del pago y registro de la CLABE de cada consultorio. Ver [pey](integrations/pey.md). | Proveedor |
| Google Calendar | Se conecta desde la app (D8) y el worker lo usa por MCP con una lista fija de herramientas ([ADR 0018](asistente/0018-conexiones-mcp.md)). Ver [Google](integrations/google.md). | Proveedor |
| Expo Push | Avisos a la profesional: `payment.verified` («¡Ya cayó!»), `plan.created`, `chat.message`, `patient.alert`, cada uno con su preferencia. En preview no sale nada a Expo. | Proveedor |
| SSE | `/v1/events` lee el outbox `app_events` con sondeo de ~1 s; ping cada 25 s y corte a los 10 min. Los eventos llevan solo IDs y estados. | api |

«Tu equipo» en la app y el dashboard (En Corto, La Agenda, El Recordatorio, Memoria, Quién es quién, El Banco) son personajes de presentación que el cliente asigna según el tipo de paso ([`src/lib/agents.ts`](https://github.com/JustCarlos30/en-corto-dashboard/blob/main/src/lib/agents.ts)). Por dentro hay **un solo asistente** que planea con herramientas; El Banco no es inteligencia artificial, es la regla de verificación.

### El asistente: memoria, conexiones y alma

| Pieza | Qué es | Estado |
| --- | --- | --- |
| Memoria | Lo que recuerda: hechos que la profesional aprobó, en `business_memory` (`/v1/memory`). | Implementado, apagado en producción |
| Conexiones | Con qué trabaja: calendario (Google por MCP), banco (pey) y WhatsApp hacia pacientes. | Implementado, apagado en producción |
| Alma | Cómo trabaja y habla el equipo. Contrato propuesto `GET/PUT /v1/soul` con `voice` (`cercana`, `formal` o `directa`), `treatment` (`tu` o `usted`), `introduction` (hasta 160 caracteres), `rules` (hasta 600) y `updatedAt`; el planificador la usaría para redactar y proponer. No cambia la aprobación, la verificación de pagos, el consentimiento, la ventana de 24 h ni las plantillas fijas de WhatsApp. | **Propuesto / en PR** (rama `feature/alma-del-equipo` en backend, dashboard y mobile, sin mergear) |

## Plan → aprobación → worker → verificación

Nada que mueva dinero o le escriba a un paciente sale sin un plan aprobado. El chat de la app y los formularios del dashboard solo **proponen**; el toque en «Aprobar» es la aprobación; el worker ejecuta; el servidor verifica el pago.

```mermaid
flowchart TD
    accTitle: Camino de un cobro desde la app
    accDescr: El chat o un formulario propone un plan, la profesional lo aprueba, el worker lo ejecuta y el pago solo cuenta con webhook firmado y consulta a pey.
    propose["App o dashboard: chat (POST /v1/chat/messages) o formulario (POST /v1/plans)"] --> plan[("assistant_plans: pending")]
    plan --> approve["Profesional: Aprobar todo, algunos pasos o rechazar (POST /v1/plans/{id}/approve)"]
    approve --> queue["api reclama los pasos y los deja en cola; espera hasta 4 s"]
    queue --> worker["worker: runPlanSteps"]
    worker --> flow{"¿PATIENT_FLOW=on?"}
    flow -->|Sí| offer["WhatsApp al paciente: invitación a apartar (plantilla o mensaje libre)"]
    offer --> choose["El paciente elige monto, push o QR y celular"]
    flow -->|No| create
    choose --> create["worker: un solo POST a pey (push o QR)"]
    create --> webhook["pey → POST /webhooks/pey (firma Standard Webhooks)"]
    webhook --> verify{"¿GET /transaction/{id} PAID, mismo id, monto, MXN, CODI y tipo?"}
    verify -->|Sí| verified["Cobro verified + payment.verified en el outbox"]
    verify -->|No o incierto| review["Revisión o reintento; nunca se acredita"]
    verified --> notify["«¡Ya cayó!» por SSE y push (y plantilla opcional)"]
```

- `POST /v1/plans` pasa cada paso por `parseOperation` y la misma lista permitida que el asistente; un paso inválido rechaza todo (422). El api solo escribe `assistant_plans` (D10).
- **El api nunca escribe cobros** (D11): su rol de Atlas no tiene INSERT ni UPDATE en `payment_charges` y `contract.test.ts` lo exige. Cancelar deja un pedido en `app_charge_requests` que atiende el worker.
- Estados del plan: `pending`, `approved`/`done`, `partially_approved`, `rejected`, `expired`. Hay dos carriles: el de la profesional (`assistant` y `app`) y el «Mover cita» que pide un paciente (`patient`), que se aprueba en la app.
- Pasos `Mover` y `Mensaje` (D17): reagendar por cuenta de la profesional sin tocar el cobro, y texto libre a un paciente solo con consentimiento, sin BAJA y con la ventana de 24 h abierta. Ambos se revisan al proponer y otra vez al ejecutar.
- La regla de pago completa está en [verificación de pagos](integrations/verificacion-pagos.md). Una captura o un «ya pagué» nunca cuenta.

## Dependencias de código (Clean Architecture)

| Capa | Responsabilidad |
| --- | --- |
| [Domain](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/domain/src/index.ts) | Cobro y sus estados, pasos del flujo del paciente, regla de coincidencia del pago, sesión, OTP, dispositivo y evento de la app. No conoce HTTP, Mongo, proveedores ni variables de entorno. |
| [Application](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/application/src/index.ts) | Casos de uso (`use-cases/`: acceso de la app, alta, planes, cobros, chat, flujo del paciente, conciliación, push, registro de CLABE, conexiones) y los puertos que necesitan (`ports/`). |
| [Adaptadores](https://github.com/JustCarlos30/en-corto-backend/tree/main/packages/adapters) | Un paquete por proveedor: `mongo`, `kapso`, `pey`, `expo`, `google`, `mcp`, `llm`, `cep`, `cipher`. Implementan los puertos. |
| [api](https://github.com/JustCarlos30/en-corto-backend/blob/main/apps/api/src/main.ts) y [worker](https://github.com/JustCarlos30/en-corto-backend/blob/main/apps/worker/src/main.ts) | Puntos de composición: leen la [configuración](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/config/src/index.ts), crean adaptadores e inyectan los puertos. La API v1 vive en [`apps/api/src/http/v1/`](https://github.com/JustCarlos30/en-corto-backend/tree/main/apps/api/src/http/v1): un archivo por recurso en `routes/` y [`router.ts`](https://github.com/JustCarlos30/en-corto-backend/blob/main/apps/api/src/http/v1/router.ts) que autentica y da forma a los errores. |

**Regla para cada servicio:** las dependencias de código apuntan hacia dentro. `domain` no importa otras capas; `application` usa el dominio y define sus puertos. HTTP, bases de datos y SDK de proveedores quedan fuera de ambas capas. Los adaptadores implementan los puertos y cada `apps/*/src/main.ts` elige qué inyectar. Así un caso de uso se prueba sin arrancar Docker (hay fakes en memoria en `application/src/testing/`).

### Estructura de cada paquete

Un archivo por responsabilidad (orientativo: menos de 200 líneas) e `index.ts` solo reexporta.

| Paquete | Carpetas |
| --- | --- |
| `domain` | `templates.ts`, `access.ts`, `time.ts`, `payments/` (cobro, evento, dinero, regla de coincidencia), `app/` (sesión, OTP, dispositivo, evento, mensaje de chat). Sin E/S ni `node:`. |
| `application` | `ports/` (una interfaz por puerto), `use-cases/` (un caso de uso por archivo), `operations/` (tipo, `parse`, `execute` y `handlers/` de cada paso de un plan). |
| `adapters/*` | Un archivo por pieza: cliente HTTP, firma de webhook, mapeo, decodificadores; en Mongo, `documents`, `indexes` y operaciones por agregado (`payments/`, `app/`, `assistant/`, `chat/`, `events/`, `accounts/`, `connections/`, …). |
| `apps/api` | `http/` (cuerpo, respuestas, bearer, IP del cliente), `http/routes/` y `http/v1/`; `main.ts` es el único punto de composición. |
| `apps/worker` | `tasks/` y `payments/` por flujo; `main.ts` es el único punto de composición. |

Las reglas de negocio que aún viven fuera de su capa están en [deuda de arquitectura](deuda-arquitectura.md).

## WhatsApp del paciente

**Implementado** (`PATIENT_FLOW=on`). El webhook `POST /webhooks/kapso` verifica la firma HMAC sobre los bytes recibidos, responde 200 rápido y guarda el mensaje del paciente con cita abierta en `patient_inbox`; el worker lo atiende uno a uno con [`patient-flow.ts`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/application/src/use-cases/patient-flow.ts). Lo que la profesional debe saber le llega como `patient.alert` por SSE y push. Detalle de pasos, plantillas y BAJA en [WhatsApp del paciente](flujos-whatsapp.md).

## Local

En [Compose](../../compose.yaml) solo se publica la API en `127.0.0.1`; Mongo 7 y el worker se hablan por la red interna. Las imágenes de Node corren el código compilado como usuario no root. `pnpm e2e --all` levanta un stack aislado en `preview` sin proveedores; ver [E2E](e2e.md).

**Archify:** [mapa de servicios](../archify/sistema.html) · [plan → aprobación → ejecución → verificación](../archify/plan.html) · [cobro](../archify/cobro.html) · [mensajería y plantillas](../archify/plantillas.html) · [origen y destino de cada dato](../archify/datos.html).
