# WhatsApp del paciente

> 🛠️ **Referencia técnica** · [Arquitectura](README.md) · Explicación sin tecnicismos: [el recorrido](../producto/02-recorrido.md)

WhatsApp es solo del paciente. Ahí recibe la invitación a apartar su cita, elige cómo pagar con CoDi, recibe su comprobante, confirma que va o pide otro horario. El paciente nunca inicia sesión ni tiene permisos de la profesional: solo elige entre opciones que ella fijó (anticipo o total, horarios libres). Todo lo que la profesional decide lo hace en la app o el dashboard. Si la profesional le escribe al bot, recibe una sola vez cada 24 h un mensaje con el enlace a la app y nada más (D16 del backend).

**Estado:** el flujo de cita está programado y probado con pruebas del backend y con el recorrido E2E `patient-flow` (simuladores). El cobro real con dinero **no se ha verificado**. Diseño en el [ADR 0019](decisiones/0019-flujo-paciente.md) (histórico; lo que dice del «Sí» de la operadora por WhatsApp está retirado). Estado general: [estado](../estado/README.md).

```mermaid
flowchart TD
    accTitle: Flujo del paciente por WhatsApp
    accDescr: El paciente recibe la invitación, elige monto, aprende a activar CoDi si hace falta, elige push o QR, paga y recibe comprobante y recordatorio; si pide cambio, la profesional aprueba el nuevo horario en la app.
    offer["offer<br/>invitación (plantilla)"] -->|Pagar ahora| amount["amount<br/>¿anticipo o total?"]
    offer -->|Necesito cambiar| reschedule
    amount --> codi{"codi<br/>¿tienes CoDi?"}
    codi -->|Enséñame| learn["learn<br/>cómo activarlo"] --> method
    codi -->|Sí| method{"method<br/>¿push o QR?"}
    method -->|push| phone["phone<br/>confirma su celular"] --> waiting
    method -->|QR| waiting["waiting<br/>cobro enviado"]
    waiting -->|pago verificado| paid["paid<br/>comprobante"]
    paid --> remind["remind<br/>día anterior (plantilla)"]
    remind -->|Ahí estaré| closed["closed"]
    remind -->|Necesito cambiar| reschedule["reschedule<br/>hasta 3 horarios"]
    reschedule --> moving["moving<br/>plan «Mover cita»<br/>que ella aprueba en la app"]
```

Si el paciente no tiene anticipo configurado, `offer` pasa directo a `codi`. Si escribe texto en lugar de elegir horario, pasa a `handoff` y la profesional responde por su cuenta.

## Plantillas o ventana de 24 h

WhatsApp solo deja escribirle libremente a alguien durante las 24 h siguientes a su último mensaje. Fuera de esa ventana solo salen plantillas aprobadas por Meta.

| Plantilla | Variable de entorno | A quién | Cuándo |
| --- | --- | --- | --- |
| Apartar cita | `KAPSO_TEMPLATE_CITA` | Paciente | Al aprobarse un cobro con `PATIENT_FLOW=on`. Variables: nombre, consultorio, fecha y pago; botones «Pagar ahora» y «Necesito cambiar». Sin plantilla se intenta como mensaje libre, que solo llega con la ventana abierta. |
| Recordatorio de cita | `KAPSO_TEMPLATE_CITA_RECORDATORIO` | Paciente | Día anterior a la cita, con consentimiento. Variables: nombre, consultorio y fecha; botones «Ahí estaré» y «Necesito cambiar». |
| Recordatorio de pago | `KAPSO_TEMPLATE_RECORDATORIO` | Paciente | Paso «Recordar» de un plan aprobado. Sin variables. Sin plantilla configurada el recordatorio no sale (salvo en simulación). |
| «¡Ya cayó!» | `KAPSO_TEMPLATE_YA_CAYO` | Profesional | Opcional, además del push y SSE, al verificarse un pago. Variables: alias e importe. |

Todo lo demás (preguntas del flujo, comprobante, horarios, «Listo, tu cita quedó…») es mensaje libre y solo sale dentro de la ventana, que abre el propio paciente al tocar un botón o escribir. Idioma de todas: `KAPSO_TEMPLATE_LANGUAGE` (por omisión `es_MX`). Las plantillas también se pueden revisar en el laboratorio de `preview` (recorrido E2E `templates`, ver [E2E](../desarrollo/e2e.md)).

## Pasos del flujo de cita (`PATIENT_FLOW=on`)

Con el flujo apagado, aprobar un cobro manda el push CoDi directo. Encendido, aprobarlo invita al paciente y el cobro sale cuando él termina de elegir. Pasos de [`patient-flow.ts`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/application/src/use-cases/patient-flow.ts):

| Paso | Qué ve el paciente | Siguiente |
| --- | --- | --- |
| `offer` | Invitación a apartar la cita: fecha y pago. | «Pagar ahora» → `amount` (si hay anticipo) o `codi`; «Necesito cambiar» → `reschedule` |
| `amount` | ¿Anticipo o total? | `codi` |
| `codi` | ¿Ya tienes CoDi en tu banco? | «Sí» → `method`; «Enséñame» → `learn` |
| `learn` | Cómo activar CoDi en tres pasos. | «Ya lo activé» → `method` |
| `method` | ¿Notificación al celular (push) o código QR? | push → `phone`; QR → `waiting` y se crea el QR |
| `phone` / `other_phone` | ¿Te lo mando al 55 •••• 0000 (enmascarado)? O escribe otro celular de CoDi. | `waiting` y se crea el push |
| `waiting` | «Ya te mandé tu cobro». Si venció o no salió, se le dice que el consultorio lo contactará; no hay reintento automático para no cobrar dos veces. | `paid` al verificarse el pago |
| `paid` | Comprobante: pago recibido y confirmado por el banco. | `remind` el día anterior |
| `remind` | Recordatorio de cita. | «Ahí estaré» → `closed` (asistencia confirmada); «Necesito cambiar» → `reschedule` |
| `reschedule` | Hasta 3 horarios libres del calendario conectado (uno por día, de lunes a sábado de 9 a 19 h, hora del centro); si no hay, que escriba qué día prefiere. | Horario → `moving`; texto → `handoff` |
| `moving` | «Le pedí al consultorio que confirme tu cambio». Se crea un plan «Mover cita» (`source: patient`) que la profesional aprueba en la app. | Aprobado: «Listo, tu cita quedó…». Rechazado o vencido (el plan vence a las 2 h): vuelve al paso anterior y se le avisa. |
| `handoff` | «Ya le pasé tu mensaje al consultorio». | La profesional responde por su cuenta. |
| `closed` | Sin más preguntas. | — |

Lo que la profesional debe saber le llega como `patient.alert` por SSE y push: cobro enviado, cobro no enviado, resultado desconocido, mensaje del paciente, pedido de cambio, cambio sin confirmar y asistencia confirmada. Desde la app también puede reagendar por su cuenta (paso `Mover`) y escribirle texto libre (paso `Mensaje`); los dos solo avisan al paciente con consentimiento, sin BAJA y con la ventana abierta (D17).

## Consentimiento y BAJA

- Cada paciente tiene consentimiento para cobros y recordatorios; la profesional lo marca al darlo de alta en la app o el dashboard. Sin consentimiento no salen recordatorios y el flujo se cierra sin contestar.
- El paciente puede escribir `BAJA` desde su número: bloquea envíos futuros. Con alta abierta (`BUSINESS_SIGNUP=on`) la baja aplica en todos los consultorios.
- «Confirmo», «ya pagué» o una captura nunca son un pago. Asistencia se registra aparte y nunca modifica el pago.
- Para homónimos se exige teléfono; nunca se elige un contacto por parecido.

## Configuración live del paciente

Variables en [`.env.example`](../../.env.example), distribución en [`compose.yaml`](../../compose.yaml) y despliegue en [infraestructura](../infraestructura/README.md).

- **Kapso:** `KAPSO_PHONE_NUMBER_ID` y `KAPSO_WEBHOOK_SECRET` (api, verifica la firma); `KAPSO_API_KEY` (solo worker, envía). Webhook del número en formato `kapso` v2, sin buffering, evento `whatsapp.message.received`, hacia `https://TU-ORIGEN/webhooks/kapso`. Detalle en [Kapso](integraciones/kapso.md).
- **Plantillas:** las de la tabla de arriba, con los nombres exactos aprobados.
- **Flujo:** `PATIENT_FLOW=on` en el worker. Los horarios libres salen del calendario conectado (Google por MCP); sin calendario se pide al paciente que escriba qué día prefiere.
- **pey:** `PAYMENTS_ENABLED=1` y `BUSINESS_ID`. Worker: `PEY_API_KEY`. Api: `PEY_WEBHOOK_SECRET` (Standard Webhooks). `PEY_API_KEY_ID` y `PEY_BANK_ACCOUNT_ID` son opcionales y deben ser iguales en api y worker. pey tiene un solo webhook por API key, hacia `https://TU-ORIGEN/webhooks/pey`; el api acepta `codi.pn.payment_received` (push) y `codi.qr.payment_received` (QR). Registro de la CLABE de cada consultorio: `BANK_REGISTRATION` (`off`, `manual` o `pey`) y `BANK_ROUTING=on` para cobrar a la cuenta propia ya activa. Ver [pey](integraciones/pey.md).
- **Asistente (opcional):** `LLM_API_KEY` y `LLM_MODEL` (un modelo de Claude elegido explícitamente) para el chat de la app.

Los secretos de firma van solo en el api y los de envío solo en el worker. API y worker comparten empresa, modo e IDs de pey.

## Conciliación y resultados inciertos

Un cobro solo pasa a `verified` con webhook firmado de la cuenta esperada **y** consulta activa a pey con `PAID`, mismo id, tipo CoDi (`API_CODI_PN` o `API_CODI_QR`), `MXN` e importe. Si la transacción aún está `PENDING` o no se encuentra el cobro, el evento queda en reintento; una diferencia (incluida una comisión o propina en el importe) va a revisión: no se adivina una política de netos. Regla completa: [verificación de pagos](integraciones/verificacion-pagos.md).

- Cada ejecución aprobada hace como máximo un POST a pey. Timeout, respuesta incompleta o caída al crear dejan el cobro `unknown` o `sending`; no se reintenta solo. Si después llega un evento firmado con correlación y la consulta lo confirma, se recupera sin reenviar.
- La conciliación tiene hasta 20 intentos separados por al menos un minuto; después, revisión.
- El cobro CoDi vence a los 10 minutos; el vencimiento local se comprueba un minuto después consultando `PENDING`. Un evento válido posterior puede acreditar un pago tardío. Vencido no significa dinero perdido, rechazo ni fraude.
- «¡Ya cayó!»: el aviso queda en cola en el mismo cambio atómico que marca el cobro `verified`; el worker lo reclama y publica `payment.verified` (SSE y push) y, si está configurada, manda la plantilla. Un cobro sin verificar nunca avisa. No se promete entrega exactamente una vez del proveedor.
- Los recordatorios se reclaman una vez y releen pago y consentimiento justo antes de enviar. Un pago que llegue después de esa lectura puede cruzarse con el envío; un mensaje aceptado por WhatsApp no se puede retirar. Hay un solo recordatorio de pago programado por cobro.
- Desde la app no hay todavía una forma de volver a encolar un evento en revisión; hoy se revisa con el proveedor.

## CEP

El CEP de Banxico sería evidencia adicional, nunca la prueba del pago. En backend `main` el XML solo se podía adjuntar por el WhatsApp de la operadora (retirado), y el PR de limpieza del backend borra esa vía y el paquete del validador. Hoy **no hay forma de adjuntar un CEP**; la propuesta es una ruta `/v1` (ver `docs/deuda.md` del backend). Investigación: [CEP](integraciones/cep.md).

Quedan fuera: descargar el CEP sorteando el CAPTCHA, acreditar un SPEI ajeno a pey con una captura o un XML aislados y devoluciones.

## Cómo probar

**Sintético, sin proveedores** (desde la raíz del repo padre):

```sh
pnpm e2e --flow patient-flow   # flujo de cita, Mover y Mensaje
pnpm e2e --flow payments       # cobro, webhook de pey, «¡Ya cayó!» y BAJA
```

El runner crea y borra su propio stack Docker y Mongo en `preview`, sin llamar a pey, Kapso, Expo ni al modelo; en `preview` no se le escribe a nadie. Detalle de cada recorrido en [E2E](../desarrollo/e2e.md). Las pruebas unitarias del flujo viven en el backend (`patient-flow.test.ts`).

**Recorrido manual con proveedores reales:** requiere un entorno con `API_V1=on`, plantillas aprobadas, un número de prueba propio y un paciente de prueba con consentimiento. **Sin verificar:** no hay registro de que este recorrido se haya hecho con dinero real.

1. Entra a la app o a la web con Google.
2. En Pacientes, da de alta al paciente de prueba con consentimiento.
3. Pide el cobro en el chat (o en la web, Nuevo → Cobrar). Revisa la propuesta en «Por aprobar» y apruébala.
4. Si `KAPSO_TEMPLATE_CITA` no está aprobada, primero escríbele al número del negocio desde el teléfono del paciente para abrir la ventana de 24 h.
5. Desde el teléfono del paciente: «Pagar ahora» → monto → CoDi → push o QR → celular.
6. Paga solo si es una prueba autorizada. «¡Ya cayó!» debe llegar solo tras el webhook firmado y la consulta a pey.
7. Para reagendar, toca «Necesito cambiar», elige un horario y aprueba «Mover cita».

En `compose.yaml` del padre, `PATIENT_FLOW`, `API_V1` y `BUSINESS_SIGNUP` vienen apagados por omisión, y las plantillas `KAPSO_TEMPLATE_CITA*` y `KAPSO_TEMPLATE_YA_CAYO` no se pasan: para probarlas en local hay que añadirlas a mano.

Los contactos y el registro financiero se conservan en Mongo sin TTL. Antes de operar con datos reales hay que definir la política de conservación, eliminación y respaldos; el M0 de prueba no reemplaza una estrategia de recuperación.
