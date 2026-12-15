# pey (CoDi)

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/02-como-funciona.md#e-ya-cayó-cómo-se-confirma-el-dinero)

Investigado el 2026-12-07 contra `https://docs.pey.mx`. **[V]** verificado, **[I]** inferido.

## Webhook `codi.pn.payment_received`

- **[V]** Payload: `amount`, `apiKeyId`, `bankAccountId` (si se envió al crear), `concept`, `datePaid` (unix s), `numRef`, `transactionId` (ULID), `type`, `metadata`. ([pn](https://docs.pey.mx/docs/webhooks/codi/pn/))
- **[V]** `metadata`: CLABE del pagador, `bankCode` (5 dígitos, banco del pagador), `accountType`, `description`, `trackingKey`, `externalMetadata`. ([metadata](https://docs.pey.mx/docs/types/metadata-response/))
- **[V]** Únicos webhooks: pago recibido QR, pago recibido push, cambio de estado de link de pago, cuenta bancaria actualizada. **No hay** expirado ni rechazado. ([webhooks](https://docs.pey.mx/docs/category/webhooks/))
- **[V]** Firma Standard Webhooks: headers `webhook-id` (idempotencia), `webhook-timestamp`, `webhook-signature` (`v1,<base64>`); HMAC-SHA256 sobre `id.timestamp.body` con secreto `whsec_…`. En Node: `new Webhook(secret).verify(rawBody, headers)` del paquete `standardwebhooks`. Un webhook por API key; secreto rotable; "Webhook Logs" en el portal. ([intro](https://docs.pey.mx/docs/webhooks/introduction/), [spec](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md))
- **[—]** Política de reintentos no documentada.

## API (`https://api.pey.mx`, [OpenAPI](https://docs.pey.mx/openapi.json))

- **[V]** `POST /codi/pn` → `transactionId`, `codiId` (folio CoDi de Banxico, 20 dígitos). `numRef` opcional, ≤7 dígitos, default `"0"`. Teléfono del pagador de 10 dígitos; expiración mínima 360 s; máximo $1,000,000 MXN.
- **[V]** `GET /transaction/{id}`, `GET /transaction/api-key` (páginas de 80), `GET /transaction/bank-account/{id}`, `GET /transaction/codi/qr/{id}`.
- **[V]** La transacción trae `status` (`PENDING` | `PAID`), `amount`, `amountBreakdown`, `payableType` (`API_CODI_PN`), `payableId`, `datePaid`, `metadata` (con `trackingKey`). Sin búsqueda por `numRef`, sin enlace a CEP.

## Banxico y mismo banco

- **[V]** Interbancario: la orden CoDi viaja por SPEI con clave de rastreo. Mismo banco: transferencia interna y "aviso de procesamiento" a Banxico ≤6 s; no hay orden SPEI. ([Circular 14/2017 mod. 1/2022](https://www.banxico.org.mx/marco-normativo/normativa-emitida-por-el-banco-de-mexico/circular-14-2017/%7BB7A348C0-BD88-34CD-14B6-69F1D310BD55%7D.pdf))
- **[I]** Mismo banco → sin CEP; no hay consulta pública del estado del mensaje de cobro.

## Implementación en el repositorio

**Implementado y probado con simuladores; sin verificar con dinero real.** [`packages/adapters/pey`](https://github.com/JustCarlos30/en-corto-backend/tree/main/packages/adapters/pey) implementa:

- **Cobro CoDi por push o QR.** Solo el worker crea cobros, después de un plan aprobado en la app (con `PATIENT_FLOW=on`, cuando el paciente eligió monto y forma de pago). El intento incierto de creación no se reintenta.
- **Webhook (D14).** pey tiene un solo webhook por API key, sin elegir eventos, hacia `https://<api>/webhooks/pey`; su secreto `whsec_…` va en `PEY_WEBHOOK_SECRET` del api. Se aceptan `codi.pn.payment_received` (push) y `codi.qr.payment_received` (QR); cualquier otro tipo firmado responde 200 `ignored`. Firma Standard Webhooks sobre los bytes originales, ventana de 5 min. Con `PEY_BANK_ACCOUNT_ID`, el `bankAccountId` firmado debe ser esa cuenta o la cuenta propia activa del consultorio dueño del cobro (leída de Mongo, nunca del aviso). Un QR sin metadata de vuelta se encuentra por su IDC solo mientras no tiene pago.
- **Conciliación.** El worker consulta `GET /transaction/{id}` y solo con `PAID`, mismo id, importe, `MXN`, `CODI` y tipo (`API_CODI_PN` o `API_CODI_QR`) marca el cobro `verified`. Ver [verificación de pagos](verificacion-pagos.md).
- **Registro de la CLABE de cada consultorio (D13, D15).** `BANK_REGISTRATION=pey` registra con `POST /bank-account` y sondea `GET /bank-account/{id}` hasta que CoDi queda activo; `manual` deja la revisión a la plataforma. El estado se ve en `GET /v1/me` y se reintenta con `POST /v1/me/bank/retry`. Con `BANK_ROUTING=on` los cobros nuevos van a la cuenta propia ya activa; si no, a la de la plataforma.

IDs de cuenta y API key son configuración del servidor y deben ser iguales en api y worker. Recorrido, política conservadora de importes con comisiones o propinas y simulación aislada en [WhatsApp del paciente](../flujos-whatsapp.md#conciliación-y-resultados-inciertos).
