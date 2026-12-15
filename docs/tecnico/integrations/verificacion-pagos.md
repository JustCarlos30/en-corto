# Verificación de pagos

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/02-como-funciona.md#e-ya-cayó-cómo-se-confirma-el-dinero)

Decisión del 2026-12-07. Objetivo: que el servidor autentique cada pago por sí mismo, sin confiar en capturas. El LLM nunca decide si un pago es real y la app solo muestra lo que el servidor verificó. Fuentes en [pey](pey.md) y [CEP](cep.md).

**Estado:** regla implementada y probada con simuladores y E2E; **sin verificar con dinero real** (no hay todavía un pago real verificado de punta a punta).

## Regla

Alcance: push o QR creados con pey. La transferencia SPEI enviada por fuera no genera ese webhook; su criterio de conciliación sigue abierto en el [registro del hackatón](../dudas-hackaton.md#evidencia-de-pago).

1. **Webhook firmado:** `codi.pn.payment_received` (push) o `codi.qr.payment_received` (QR) con firma Standard Webhooks válida y timestamp dentro de tolerancia. Dedupe por `webhook-id` y `transactionId`.
2. **Confirmación activa:** `GET /transaction/{transactionId}` devuelve `status=PAID` y `amount`, moneda `MXN`, método `CODI`, `payableType` (`API_CODI_PN` o `API_CODI_QR`, según el cobro) y `transactionId` coinciden con el cobro guardado al crearlo. Con 1 + 2 el cobro pasa a `verified` y solo entonces sale «¡Ya cayó!».
3. **CEP (solo interbancario):** con `metadata.trackingKey`, `metadata.bankCode` (emisor), nuestra CLABE, monto y fecha se adjunta el CEP. No es requisito: los pagos del mismo banco no generan CEP.
4. **Expiración propia:** pey no emite eventos de expirado ni rechazado. Si no hay webhook tras la expiración del cobro (≥360 s) más un margen, se consulta `GET /transaction/{id}` y, si sigue `PENDING`, el cobro pasa a `expirado`.

Estados del cobro en el código: `pending` → `verified` | `expired` | `rejected` (pey no aceptó crearlo) | `unknown` (no se sabe si llegó a pey). El evento firmado queda en `retry` (aún `PENDING` o sin cobro) o `review` (no coincide).

## Capturas de pantalla

1. Extraer clave de rastreo, monto y fecha.
2. Cruzar contra `metadata.trackingKey` y monto de las transacciones `PAID` de pey.
3. Sin match: consultar CEP.
4. Sin match o con CEP no disponible, mantener el cobro en revisión. El tiempo transcurrido no prueba que una captura sea falsa y no autoriza reenviar otro cobro automáticamente. Un sello inválido, una discrepancia y un servicio no disponible son resultados distintos.

Implementación actual: la conciliación con pey está implementada (`reconcile-payment.ts`) y el [adaptador CEP](cep.md#implementación-disponible) valida XML tipos 1/35/36 como evidencia adicional; un CEP no puede adjuntarse a dos cobros (índice único). No están implementados la consulta del CEP por clave, la atribución de un SPEI externo ni la lectura de capturas: la sección anterior es la regla a seguir, no código. `verified_evidence` no mueve un cobro a `verified`.

## Preguntas para pey

1. ¿`metadata.trackingKey` es la clave de rastreo SPEI válida para el CEP? ¿Qué trae en pagos del mismo banco?
2. ¿Cómo distinguir interbancario de mismo banco?
3. ¿Habrá eventos o estados de expirado, rechazado o cancelado? ¿Qué pasa con una transacción `PENDING` vencida?
4. ¿Política de reintentos del webhook y tolerancia recomendada de `webhook-timestamp`?
5. ¿Búsqueda por `codiId` o `numRef`?
6. ¿`amount` del webhook incluye `fee` y `tip`? ¿Qué campo se compara con el monto cobrado?
7. ¿Exponen el CEP o el aviso de procesamiento de Banxico?
8. ¿Habrá ambiente de pruebas?

## Demo

- Pago interbancario para que exista CEP; grabar entre 09:30 y 23:00.
- Tener un pago real con clave de rastreo y XML descargado de respaldo.
