# Prueba de plantillas

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/07-demo-hackaton.md)

Las plantillas son los únicos mensajes que WhatsApp deja mandar fuera de la ventana de 24 h. En Corto usa cinco en el producto (tres al paciente y dos a la profesional) y una más solo en el laboratorio. Aquí está qué hace cada una y qué se puede probar hoy con el código, sin inventar pasos que no existen.

## Catálogo

| Plantilla | Variable | A quién | Variables y botones | Dónde se usa |
| --- | --- | --- | --- | --- |
| Apartar cita | `KAPSO_TEMPLATE_CITA` | Paciente | Nombre, consultorio, fecha y pago; «Pagar ahora» y «Necesito cambiar» | Flujo de cita al aprobarse un cobro (`PATIENT_FLOW=on`) |
| Recordatorio de cita | `KAPSO_TEMPLATE_CITA_RECORDATORIO` | Paciente | Nombre, consultorio y fecha; «Ahí estaré» y «Necesito cambiar» | Día anterior a la cita |
| Recordatorio de pago | `KAPSO_TEMPLATE_RECORDATORIO` | Paciente | Sin variables | Paso «Recordar» de un plan aprobado |
| «¡Ya cayó!» | `KAPSO_TEMPLATE_YA_CAYO` | Profesional | Alias e importe | Opcional, al verificarse un pago (además de push y SSE) |
| Código de acceso | `KAPSO_TEMPLATE_OTP` | Profesional | Código de 6 dígitos, categoría *Authentication* con botón «copiar código» | `POST /v1/auth/otp` |
| Confirmación | `KAPSO_TEMPLATE_CONFIRMACION` | Destinatario de prueba | Sin variables | **Solo laboratorio** de plantillas |

Todas usan el idioma `KAPSO_TEMPLATE_LANGUAGE` (por omisión `es_MX`). Meta tiene que aprobarlas antes de usarlas en live; mientras `KAPSO_TEMPLATE_OTP` no esté aprobada, entrar a la app en live responde 503. El laboratorio reutiliza `KAPSO_TEMPLATE_RECORDATORIO` con el texto fijo «PRUEBA: …» del [catálogo local](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/domain/src/templates.ts); en WhatsApp sale el texto que aprobó Meta. Cuándo sale cada mensaje del paciente: [WhatsApp del paciente](flujos-whatsapp.md).

## Recorrido del usuario

```mermaid
flowchart TD
    accTitle: Qué prueba de plantillas usar
    accDescr: Según lo que se quiera comprobar, el laboratorio en preview, las pruebas del backend o un despliegue live con la API v1 encendida.
    goal["¿Qué quieres comprobar?"] --> what{"¿Texto local o envío real?"}
    what -->|Texto local| lab["Laboratorio HTTP en preview sin empresa: pnpm test:templates"]
    what -->|Parámetros del paciente| unit["Pruebas del backend: patient-flow.test.ts"]
    what -->|Envío real| live{"¿Despliegue live con API_V1=on?"}
    live -->|Sí| app["Desde la app: código de acceso, cobro aprobado, recordatorio"]
    live -->|No, como producción hoy| retiro["Solo por el canal en retiro"]
```

## 1. Laboratorio HTTP en preview, sin credenciales

Con Node ≥ 20, pnpm 9 y Docker Compose, y con `BUSINESS_ID`, `BUSINESS_OPERATOR_PHONES` y `BUSINESS_PUBLIC_ORIGIN` sin configurar:

```sh
docker compose up --build --wait
pnpm test:templates            # testing/e2e/preview-templates.mjs
curl http://127.0.0.1:3000/templates
docker compose down
```

`pnpm test:templates` pide `recordatorio` y `confirmacion` a `POST /template-tests`, espera a que el worker las deje `previewed` y comprueba que el texto coincide con el catálogo. Si cambias `API_PORT`, ajusta `TEMPLATE_TEST_BASE_URL`. Estas rutas solo existen en `preview` y sin empresa; con una empresa configurada responden 404. No manda nada a WhatsApp ni prueba las plantillas del paciente con sus variables: solo comprueba que la cola y el worker funcionan.

**Código de acceso en preview.** Con `API_V1=on` y `TEMPLATE_TEST_MODE=preview`, `POST /v1/auth/otp` no manda plantilla: el api devuelve el código en `testCode` y lo escribe en el log con el teléfono enmascarado. Así lo usa el E2E `app-v1`.

**Parámetros del paciente.** Qué variables y botones lleva cada plantilla del paciente lo comprueban las pruebas de `patient-flow.ts` en el [backend](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/application/src/use-cases/patient-flow.ts). En `preview` el flujo de cita no le escribe a nadie.

## 2. Verlas en WhatsApp de verdad

Hace falta un número de producción en Kapso (el [sandbox](https://docs.kapso.ai/docs/how-to/whatsapp/use-sandbox-for-testing.md) no envía plantillas), las plantillas `APPROVED` en el idioma elegido y un despliegue `live` con Mongo con TLS y SCRAM. Con `API_V1=on` y `PAYMENTS_ENABLED=1`:

| Plantilla | Cómo dispararla hoy |
| --- | --- |
| Código de acceso | Pide el código en la pantalla de entrar de la app o del dashboard. |
| Apartar cita | Con `PATIENT_FLOW=on`, da de alta un paciente de prueba con consentimiento, propón un cobro (Nuevo → Cobrar o el chat) y apruébalo. Si la plantilla falta, el mensaje sale como texto libre y solo llega si el paciente escribió en las últimas 24 h. |
| Recordatorio de pago | Propón y aprueba un paso «Recordar» con una hora futura para un cobro de ese paciente. |
| Recordatorio de cita | Sale solo el día anterior a una cita con flujo de cita; no hay forma de forzarlo desde la app. |
| «¡Ya cayó!» | Solo sale después de un pago verificado por pey (webhook firmado y consulta). Todavía no hay un pago real verificado de punta a punta. |
| Confirmación | No se puede mandar en vivo desde la app: el laboratorio solo corre en `preview` y la única forma de pedirla en live es el comando de la operadora por WhatsApp, que es del canal en retiro. |

**Hoy en producción:** corre con `API_V1=off`, así que la app y el dashboard no funcionan ahí y nada de la tabla se puede disparar desde ellos. Mientras tanto, probar plantillas en vivo en producción depende del canal en retiro (la operadora pidiéndolas por WhatsApp); ver [En retiro](deuda-arquitectura.md#en-retiro).

Usa siempre un paciente de prueba propio, con consentimiento y distinto del número de la profesional. No pegues números reales en issues ni en el repo.

## 3. Interpretar el resultado

`queued` y `processing` son estados internos de un trabajo del laboratorio; `previewed` acredita solo texto local. Que Kapso acepte un envío significa aceptación del proveedor, no entrega ni lectura: compruébalo en el teléfono. Ante un rechazo, revisa nombre exacto, aprobación e idioma antes de repetir. Ante un resultado incierto o un trabajo detenido tras un corte, revisa primero el teléfono y el historial de Kapso: no hay reenvío automático.

Ver [arquitectura](architecture.md), [modelos](modelos.md) y [E2E](e2e.md).
