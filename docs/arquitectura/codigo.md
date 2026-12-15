# Cómo está organizado el código del backend

> 🛠️ **Referencia técnica** · [Arquitectura](README.md)

El backend ([en-corto-backend](https://github.com/JustCarlos30/en-corto-backend)) es un monorepo TypeScript (Node 22, pnpm y Turbo) con dos procesos: **api** (HTTP con `node:http`, sin framework) y **worker** (todo lo que habla con proveedores). MongoDB es la única vía entre los dos. El modelo de IA es Claude, vía `@anthropic-ai/sdk`, y solo lo llama el worker; el nombre exacto del modelo se configura con `LLM_MODEL` en el entorno.

## Dependencias de código (Clean Architecture)

| Capa | Responsabilidad |
| --- | --- |
| [Domain](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/domain/src/index.ts) | Cobro y sus estados, pasos del flujo del paciente, regla de coincidencia del pago, sesión, OTP, dispositivo y evento de la app. No conoce HTTP, Mongo, proveedores ni variables de entorno. |
| [Application](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/application/src/index.ts) | Casos de uso (`use-cases/`: acceso de la app, alta, planes, cobros, chat, flujo del paciente, conciliación, push, registro de CLABE, conexiones) y los puertos que necesitan (`ports/`). |
| [Adaptadores](https://github.com/JustCarlos30/en-corto-backend/tree/main/packages/adapters) | Un paquete por proveedor: `mongo`, `kapso`, `pey`, `expo`, `google`, `mcp`, `llm`, `cipher` (y `cep` en `main`, que el PR de limpieza borra). Implementan los puertos. |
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

Las reglas de negocio que aún viven fuera de su capa están en [deuda de arquitectura](../estado/deuda.md).

## Local

En [Compose](../../compose.yaml) solo se publica la API en `127.0.0.1`; Mongo 7 y el worker se hablan por la red interna. Las imágenes de Node corren el código compilado como usuario no root. `pnpm e2e --all` levanta un stack aislado en `preview` sin proveedores; ver [E2E](../desarrollo/e2e.md).

**Archify:** [mapa de servicios](../archify/sistema.html) · [plan → aprobación → ejecución → verificación](../archify/plan.html) · [cobro](../archify/cobro.html) · [mensajería y plantillas](../archify/plantillas.html) · [origen y destino de cada dato](../archify/datos.html).
