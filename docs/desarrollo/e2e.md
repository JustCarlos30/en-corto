# E2E por recorrido

> 🛠️ **Referencia técnica** · [Índice](../README.md) · [Desarrollo](../../AGENTS.md#cómo-se-trabaja)

**Decisión de producto:** la profesional trabaja solo en la app y la web por la API v1 (`/v1`, bearer; en live se entra con Google y en estos E2E con el código de `preview`, que solo existe ahí; [decisiones](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md)). WhatsApp es solo del paciente: si la profesional le escribe al bot, recibe una vez cada 24 h «la app está en…» y nada más (D16). Los E2E recorren eso: todo lo de la profesional por `/v1`, todo lo del paciente por webhooks firmados de Kapso, los pagos por webhooks firmados de pey.

**Cada cambio de comportamiento señala un recorrido que lo cubre.** Primero reutiliza un E2E y comprueba el resultado visible para el usuario. Añade otro solo si cambia la experiencia o el que existe puede seguir pasando con el comportamiento nuevo roto. Validaciones de campos, variantes de firma y errores de transporte se prueban en dominio o adaptador; no necesitan un arranque de Docker por caso.

| Recorrido | Stack | Qué comprueba de extremo a extremo |
| --- | --- | --- |
| `templates` | `lab` | Laboratorio HTTP de plantillas en `preview` sin empresa: catálogo, trabajo encolado y vista previa que escribe el worker. |
| `kapso-replies` | `lab` | Dos entregas concurrentes del mismo mensaje firmado producen un único registro, consultable en el diagnóstico HTTP del laboratorio con Bearer. |
| `app-v1` | `app` | Código por WhatsApp con `testCode` de preview, tokens que rotan y reúso del refresh que revoca la familia, `GET /v1/me`, SSE (`plan.created`, `plan.updated`, `charge.updated`, `chat.message`), plan desde la app → aprobación → el worker crea el cobro (el perfilador de Mongo comprueba que solo la IP del worker escribe `payment_charges`), cancelación de un borrador (200/202 → `cancelled`; un cobro ya enviado da 409), dispositivo y preferencias de push (push simulado en preview, nunca a Expo) y chat guardado, idempotente y respondido. |
| `signup` | `app` | Alta de una profesional nueva: código a un número sin cuenta → sesión `signup` (403 `signup_required` fuera de `/signup`) → borrador validado (CLABE con dígito verificador) → confirmar crea su consultorio propio y promueve la misma sesión a `operator`, sin cobros de otros. |
| `payments` | `app` | Cobro de punta a punta por `/v1`: plan «Cobrar» con anticipo → aprobar → el worker ofrece la cita → el paciente (botones firmados, entrega duplicada deduplicada, firma falsa 401) elige anticipo y notificación → cobro CoDi con pey simulado → `patient.alert` `payment_sent` → recordatorio programado → webhook firmado de pey (firma inválida 401, reentrega `duplicate`) + consulta PAID → `verified`/`verifiedAt`, `/v1/payments`, `payment.verified` y `charge.updated` por SSE, push «¡Ya cayó!» en preview y comprobante al paciente → asistencia sin tocar el pago → BAJA firmada que retira el consentimiento (un cobro nuevo da 422). Después, la suite de concurrencia del store de pagos con Mongo real (CAS, dedupe, pago tardío, evidencia única). |
| `patient-flow` | `app` | El paciente pide cambio y escribe (`patient.alert` `patient_message`); la profesional mueve la cita (`Mover`: fecha nueva, cobro intacto; al pasado da 422) y le escribe con la ventana de 24 h abierta (`Mensaje`); sin ventana o a un número que no es paciente, 422. Luego el paciente elige el total, aprende a activar CoDi y paga con QR. |
| `operator-pointer` | `app` | La profesional le escribe al bot: una sola respuesta con `BUSINESS_PUBLIC_ORIGIN/app/` (leída del buzón privado de preview del worker), sin comandos ni asistente; lo siguiente, incluido «Entrar», no recibe respuesta ni abre sesión (`/auth/me` y `/v1/me` 401). |

| Cambia | E2E seleccionado |
| --- | --- |
| Un recorrido (`testing/e2e/<recorrido>.mjs`) | Ese recorrido |
| Acceso de la operadora (`business-access*`, `operator-chat*`, decodificador o directorio de operadoras) | `app-v1`, `operator-pointer` |
| Flujo de cita, `Mover`/`Mensaje`, bandeja de pacientes o adaptador de pey | `payments`, `patient-flow` |
| Recepción y persistencia de respuestas de prueba | `kapso-replies` |
| Submodule `backend`, worker, receptor de Kapso, configuración, Compose, lockfile, scripts o código sin mapa | Todos |
| Solo Markdown, artefactos de `docs/archify/` o ningún cambio | Ninguno |

```sh
pnpm e2e:plan                     # Qué selecciona el cambio local y por qué; sin contenedores
pnpm e2e                          # Ejecutar esa selección
pnpm e2e --base main              # Incluir lo ya commiteado en la rama desde su ancestro común
pnpm e2e --flow payments          # Iterar sobre un solo recorrido
pnpm e2e --all                    # Regresión completa
```

## Dos stacks, en orden

Desde la raíz, con Node ≥22, pnpm 9 y Docker Compose, ejecuta **`pnpm e2e --all`** sin levantar Compose antes. El runner arranca **un stack por perfil**, en orden, y lo elimina antes del siguiente:

1. **`lab`** (`templates → kapso-replies`): `preview` sin empresa. Es el único modo con diagnósticos HTTP de plantillas y respuestas; con empresa no hay consultas operativas por HTTP ni por el chat de la operadora.
2. **`app`** (`app-v1 → signup → payments → patient-flow → operator-pointer`): empresa con `API_V1=on`, cobros (`PAYMENTS_ENABLED=1`), flujo de cita (`PATIENT_FLOW=on`), alta propia (`BUSINESS_SIGNUP=on`) y cuatro operadoras fijas de México, una por recorrido, para que cada uno entre con su propio código sin chocar con el tope de un código por minuto por teléfono.

**Backend anterior al retiro del WhatsApp de la operadora.** El stack `app` pone además `OPERATOR_WHATSAPP=pointer`. El backend que ya retiró la bandera (y el modo `full`) la ignora porque `pointer` es su único comportamiento; el backend anterior la necesita para comportarse igual. Con ella la misma suite pasa contra los dos. Sin ella, el backend anterior queda en `full` y `operator-pointer` falla (la operadora vuelve a tener comandos por WhatsApp). Se quita cuando ningún backend soportado tenga la bandera. El backend tiene que tener la API v1 con `patient.alert`, `Mover`/`Mensaje` (D16, D17) y `OPERATOR_WHATSAPP` o su retiro: con un backend más viejo `payments`, `patient-flow` y `operator-pointer` fallan.

**Simuladores.** No hay llamadas a WhatsApp, pey ni Expo: los mensajes del paciente y de la operadora son webhooks de Kapso firmados con un secreto efímero; el pago es un webhook de pey firmado (Standard Webhooks) y la consulta `PAID` la contesta el gateway de `preview` del worker; los envíos al paciente quedan simulados (`preview` no escribe a nadie) y se observan por el estado del cobro, el paso del flujo en Mongo y los `patient.alert`; la respuesta a la operadora la escribe el worker en un buzón privado (archivo `0600` en el `tmpfs` del worker) que el runner lee sin imprimir; el push queda en el log del worker («Push (preview): …»). El borrador que cancela `app-v1` se siembra con el store de pagos dentro del contenedor del worker, porque por `/v1` un cobro aprobado nunca queda en borrador (solo el asistente con LLM los crea). Nada de esto acredita la entrega real de un proveedor.

**Qué no cubren.** La plantilla aprobada «¡Ya cayó!» (`KAPSO_TEMPLATE_YA_CAYO`) solo sale en live; en `preview` el aviso llega por el outbox (SSE y push). El cobro directo sin flujo de cita (`PATIENT_FLOW` apagado: aprobar manda el cobro a pey sin preguntarle al paciente), el recordatorio del día anterior, el «Mover cita» que pide el paciente con calendario conectado, Entrar con Google y conectar el calendario necesitan un proveedor real o reloj controlado: los cubren las pruebas de casos de uso, rutas y contrato con Mongo del backend.

El [selector](../../scripts/e2e/impact.mjs) incluye archivos staged, no staged, nuevos, borrados y ambos nombres de un renombre. Si Git no puede calcular la base, falla explícitamente. En un [PR](../../.github/workflows/e2e.yml) usa el SHA de la base; el control nocturno y la ejecución manual corren todos los recorridos para detectar omisiones del mapa. Los checks rápidos del monorepo siguen siendo independientes.

**Costo y aislamiento.** Cada stack es un proyecto Compose propio, con la unión de los servicios necesarios (Mongo es dependencia de los servicios), puerto y volumen propios, modo `preview` y secretos efímeros (incluidos `APP_OTP_SECRET` y `APP_RATE_SECRET` en `app`). Lee la disponibilidad real de la API y separa el tiempo de arranque del tiempo de cada flujo. Al terminar cada stack elimina proyecto, volúmenes e imágenes locales; ante fallos también intenta limpiar. Las imágenes del segundo stack salen de la caché de construcción del primero. En CI la etapa de dependencias de Docker se comparte entre ambas imágenes y usa la caché de GitHub Actions.

**Cuando se añade una funcionalidad:** en el PR nombrar el recorrido y la aserción que fallaría con la regresión. Si es nuevo, registrarlo con su ruta, servicios mínimos y stack en `flows`, asociar sus archivos en el selector y añadir un caso de selección. Las pruebas del selector detectan un script E2E que quedó sin registrar. Datos sintéticos para CI; una prueba real de proveedores se acredita aparte.

[Ver la selección por impacto en Archify](../archify/e2e.html) (vista anterior al retiro del WhatsApp de la operadora).

Una prueba con WhatsApp de verdad se describe en [WhatsApp del paciente](../arquitectura/paciente-whatsapp.md#cómo-probar). El resultado sintético no acredita ese envío ni una integración de pagos.
