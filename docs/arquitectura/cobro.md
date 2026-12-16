# El cobro, de la propuesta a «¡Ya cayó!»

> 🛠️ **Referencia técnica** · [Arquitectura](README.md) · Fuente: decisiones D7, D10, D11, D14 y D29–D35 en [DECISIONS.md del backend](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md) · Regla completa: [verificación de pagos](integraciones/verificacion-pagos.md)

**Propone → aprueba → ejecuta → verifica.** Ningún paso se salta, y cada uno lo hace una pieza distinta.

```mermaid
sequenceDiagram
    accTitle: Un cobro de punta a punta
    accDescr: El chat o un formulario propone un plan; la profesional lo aprueba; el worker invita al paciente y crea el cobro en pey; pey avisa con firma; el worker consulta la transacción y solo si coincide marca el cobro verificado y avisa «¡Ya cayó!».
    actor P as Profesional (app o web)
    participant A as api
    participant DB as MongoDB
    participant W as worker
    actor C as Paciente (WhatsApp)
    participant Pey as pey
    P->>A: POST /v1/chat/messages o POST /v1/plans
    A->>DB: Formulario: propuesta pending<br/>Chat: mensaje en cola
    Note over W: Si vino del chat, el worker<br/>arma la propuesta con Claude
    DB-->>P: Evento plan.created (SSE y push)
    P->>A: POST /v1/plans/{id}/approve
    A->>DB: Pasos aprobados en cola
    W->>DB: Toma los pasos
    W->>C: Invitación a apartar la cita
    C->>W: Elige monto y push o QR
    W->>Pey: Crea el cobro CoDi (un solo POST)
    W->>DB: payment_charges: sent
    C->>Pey: Paga desde su banco
    Pey->>A: POST /webhooks/pey (firma Standard Webhooks)
    A->>DB: Encola el aviso (payment_events)
    W->>Pey: GET /transaction/{id}
    Pey-->>W: PAID, id, monto, MXN, CODI, tipo
    W->>DB: Cobro verified + payment.verified
    W-->>P: «¡Ya cayó!» por SSE y push
    W->>C: Comprobante
```

## Quién hace cada paso

| Paso | Quién | Dónde queda |
| --- | --- | --- |
| Proponer | El modelo (desde el chat) o un formulario | `assistant_plans` con estado `pending`. Un paso inválido rechaza toda la propuesta (422). |
| Aprobar | La profesional: todo, algunos pasos o rechazar | `approved`, `partially_approved` o `rejected`. Si nadie decide, `expired`. |
| Ejecutar | Solo el worker | Crea el cobro en pey y escribe `payment_charges`. El api no tiene permiso de escribir cobros (D11). |
| Verificar | El worker, después del webhook | El cobro pasa a `verified` solo si todo coincide. |
| Avisar | El worker | Evento `payment.verified` por SSE, push por Expo y la plantilla de WhatsApp `pago_confirmado` («¡Ya cayó!» con «van X de N» cobros de hoy pagados, D34). |

## Regla de verificación

Un pago cuenta **solo** si se cumplen las dos cosas:

1. **Webhook firmado** de pey a `/webhooks/pey`: firma HMAC-SHA256 válida, con menos de 5 minutos, de tipo `codi.pn.payment_received` (push) o `codi.qr.payment_received` (QR), hacia una cuenta esperada.
2. **Consulta a pey** `GET /transaction/{id}` con `status PAID`, mismo id de transacción, `MXN`, `CODI`, tipo `API_CODI_PN` o `API_CODI_QR` y el mismo monto en cobro, evento y transacción.

Si la transacción sigue `PENDING`, se reintenta. Si algo no coincide (incluida una comisión o propina en el monto), queda en revisión. Ni el modelo, ni un botón, ni una captura, ni un «Confirmo» del paciente pueden marcar un pago. Detalle de reintentos y vencimientos: [conciliación](paciente-whatsapp.md#conciliación-y-resultados-inciertos).

## Cuando algo no sale a la primera

| Qué pasa | Qué hace En Corto |
| --- | --- |
| pey rechaza el push (por ejemplo, el celular no tiene CoDi) | Reabre el mismo cobro y le ofrece al paciente QR u otro número. No se crea un segundo cobro (D33) |
| pey no contesta claro al crear | El cobro queda `unknown`; si no llega el pago, vence solo y sigue el aviso de vencido (D31) |
| El cobro CoDi vence sin pagarse | Un aviso antes, uno al vencer con «Mandar otro código» (máximo 2 por cobro, después de revisar en pey que el anterior no se pagó) y un solo recordatorio; luego, aviso a la profesional (D29) |
| La profesional corrige la cita en el chat | El cobro del plan corregido se cancela si es del mismo paciente y no tiene nada creado en pey (D32) |

> **Estado:** todo esto está probado con simuladores (recorrido E2E `payments`) y corre en producción. **No hay registro en los repos de un pago real verificado con pey** ([estado](../estado/README.md)).
