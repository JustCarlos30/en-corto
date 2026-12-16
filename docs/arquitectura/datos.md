# Mapa de datos

> 🛠️ **Referencia técnica** · [Arquitectura](README.md) · Fuente de permisos: `aws/atlas/users.tf` del repo de infra (submódulo `infra/`, commit que fija este repo) · Prueba de contrato: [`contracts/atlas-roles.test.mjs`](../../contracts/atlas-roles.test.mjs)

**En una frase:** todo vive en una base MongoDB; el api y el worker entran con usuarios distintos, y cada uno solo puede escribir lo que le toca. Nadie tiene permiso de borrar: lo que vence lo purga un índice TTL.

```mermaid
flowchart LR
    accTitle: Quién escribe qué
    accDescr: El api escribe propuestas, sesiones, mensajes de chat, avisos de webhooks y la bandeja del paciente; el worker escribe cobros, conversación del asistente y memoria; los dos escriben pacientes, planes y eventos.
    api["api"]
    worker["worker"]
    subgraph soloapi["Solo el api escribe"]
        s1[("app_sessions<br/>business_soul<br/>app_rate_limits")]
    end
    subgraph cola["El api encola, el worker procesa"]
        c1[("payment_events<br/>patient_inbox<br/>operator_chat_commands<br/>app_charge_requests")]
    end
    subgraph ambos["Los dos escriben"]
        b1[("assistant_plans<br/>payment_patients<br/>chat_messages<br/>app_events · accounts")]
    end
    subgraph soloworker["Solo el worker escribe"]
        w1[("payment_charges<br/>assistant_conversations<br/>business_memory (alta)")]
    end
    api --> s1
    api --> c1 --> worker
    api --> b1
    worker --> b1
    worker --> w1
```

## Colecciones principales

| Colección | Qué guarda | Escribe el api | Escribe el worker |
| --- | --- | --- | --- |
| `payment_charges` | Cobros CoDi y su estado (`sent`, `verified`, …) | **No** (D11) | Sí |
| `payment_events` | Avisos firmados de pey, en cola | Inserta | Actualiza al conciliar |
| `payment_patients` | Pacientes: nombre, teléfono, consentimiento | Sí | Sí |
| `assistant_plans` | Propuestas y su aprobación | Sí | Sí |
| `assistant_conversations` | Contexto del asistente (30 min) | No (ni lo lee) | Sí |
| `business_memory` | Lo que la profesional aprobó recordar | Solo actualiza (para «Olvidar») | Inserta y actualiza |
| `business_soul` | Alma del equipo (voz, trato, presentación, reglas) | Sí | Solo lee |
| `chat_messages` | Conversación con el equipo (90 días) | Sí | Sí |
| `operator_chat_commands` | Cola de mensajes del chat para el worker | Inserta | Actualiza |
| `patient_inbox` | Mensajes del paciente en espera | Inserta | Actualiza |
| `app_sessions` | Huellas (SHA-256) de los tokens | Sí | No |
| `app_events` | Eventos para SSE y push (7 días) | Sí | Sí |
| `app_devices`, `app_notification_preferences` | Teléfonos para push y preferencias | Sí | Actualiza dispositivos |
| `app_charge_requests` | Pedidos de cancelar un cobro | Inserta | Actualiza |
| `accounts` | Consultorios y su cuenta bancaria | Sí | Sí |
| `oauth_connections` | Conexión de Google Calendar, cifrada | Sí | Sí |
| `web_login_requests`, `web_identities` | Login con Google y cuentas vinculadas | Sí | Inserta solicitudes, actualiza identidades |

Además hay colecciones de soporte (topes, contadores, laboratorio de plantillas). La lista completa por proceso está en `users.tf`.

## Retiradas que todavía tienen permiso

- `business_auth_requests` (sesión por cookie y grants del chat de la operadora) y `app_otp` en el worker: el PR de limpieza del backend (#30, integrado) dejó de usarlas y su `docs/deuda.md` dice que infra puede quitar esos permisos.

## Reglas que el contrato comprueba

`pnpm test:contracts` falla si:

- el worker no puede crear e indexar una colección que abre el adaptador de Mongo;
- el api puede escribir `payment_charges` o leer `assistant_conversations`;
- el api puede insertar en `business_memory`;
- alguno de los dos tiene permiso de borrar.

Un cambio de permisos se aplica **a mano en Atlas antes** de desplegar el código que lo necesita ([infraestructura](../infraestructura/README.md#pasos-a-mano)).
