# Modelos: ciclo de vida, índices y seguridad

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/04-seguridad.md#qué-datos-guardamos-y-por-cuánto-tiempo)

La profesional trabaja en la app y el dashboard sobre la API v1; WhatsApp es solo del paciente. Aquí están las colecciones de MongoDB que eso usa, con su ámbito, estados, índices y cuándo se borran. Nombres verificados contra el [adaptador de Mongo](https://github.com/JustCarlos30/en-corto-backend/tree/main/packages/adapters/mongo/src) del backend. Las colecciones de v1 existen en `main` pero en producción no se usan mientras corra con `API_V1=off`.

**Ámbito.** Los datos operativos van por **`businessId` + `mode`** (`preview` o `live`). El servidor fija el `businessId` al resolver a la operadora (fija de la configuración → consultorio de la plataforma; cuenta activa → su propio consultorio); nunca sale del cuerpo de la petición. Algunas colecciones de v1 son de plataforma (sesiones, códigos, dispositivos, outbox) y llevan `businessId` en cada documento, porque un mismo proceso atiende a todos los consultorios del modo.

## Convención

- Para entidades mutables usamos **`status`, `createdAt`, `updatedAt`** (camelCase). Las fechas se escriben como BSON `Date` y la API las representa en UTC ISO 8601. `createdAt` no cambia; `updatedAt` registra una transición efectiva, no una lectura o un reintento. No hay un segundo campo de ciclo de vida que pueda contradecir a `status`.
- Para un evento inmutable guardamos **cuándo ocurrió y cuándo se recibió**, sin estado editable. No se guardan métricas derivadas en documentos con contadores.
- Lo que caduca lleva un índice TTL (casi siempre sobre `purgeAt`). La purga de Mongo es asíncrona: el código compara la vigencia por fecha y no espera a que se borre el documento.

## API v1: acceso, eventos y avisos

| Colección | Qué guarda y estados | Índices y retención |
| --- | --- | --- |
| [`app_sessions`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/app/sessions.ts) | Una familia por inicio de sesión: `operatorId`, teléfono, alcance (`signup` u `operator`), etiqueta del dispositivo y **solo digests SHA-256** del access y del refresh vigentes; los últimos refresh canjeados en `usedRefresh` para detectar reúso (D1). | Únicos por `accessHash` y `refreshHash`; índice por `usedRefresh`. TTL: la familia se borra cuando vence su último refresh. |
| [`app_otp`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/app/otp.ts) | Un documento por teléfono y modo (`_id` `modo:teléfono`); un pedido nuevo reemplaza al anterior. Solo el HMAC del código (`APP_OTP_SECRET`), intentos y vigencia (D2). | Único por `requestId`; cola por `(mode, status, createdAt)`. TTL: nada queda más de un día. |
| [`app_rate_limits`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/app/limiter.ts) | Contador por ventana fija de cada tope (D3). La llave va como HMAC, nunca en claro. | TTL sobre `purgeAt`. |
| [`app_events`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/events/outbox.ts) y `app_counters` | Outbox de eventos para SSE y push (D4): `seq` creciente de un contador en `app_counters` (no el `ObjectId`), tipo y solo IDs y estados; nunca teléfonos ni CLABE. Tipos: `plan.created`, `plan.updated`, `charge.updated`, `chat.message`, `payment.verified`, `patient.alert`, `bank.updated`. | Único por `(mode, seq)`; consulta por `(mode, businessId, seq)`. TTL de 7 días; un `Last-Event-ID` más viejo recibe `event: reset`. |
| [`app_devices`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/app/devices.ts) | Token de Expo Push por dispositivo, con operadora, consultorio y sesión. Quitar un dispositivo (cierre de sesión, token inválido) lo marca con `removedAt`; nadie lo borra a mano (D5). | Único por `(mode, expoToken)`; por operadora y por sesión. TTL: se purga 7 días después de quitarlo. |
| `app_notification_preferences` | Qué avisos push recibe cada operadora (`_id` `modo:operatorId`): `paymentVerified`, `planCreated`, `chatMessage`, `patientAlert` (todos sí por omisión). | Por `_id`. Sin TTL. |
| [`chat_messages`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/chat/history.ts) | Historial durable del chat profesional↔asistente (D6): texto de cada lado, canal y `clientId` de idempotencia. De un audio, foto o archivo solo queda «(nota de voz)», «(foto)» o «(archivo)». Cada mensaje se recorta a 8000 caracteres. | Por `(businessId, mode, operatorId, _id ↓)`; único por `clientId` del mismo consultorio y operadora. TTL de 90 días (`CHAT_RETENTION_DAYS`). |
| [`operator_chat_pointers`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/operator-chat/store.ts) | Solo con `OPERATOR_WHATSAPP=pointer` (D16): cuándo se le contestó a un remitente «la app está en…», con id opaco y hora, para contestar una vez cada 24 h. Solo la escribe el worker. Esa variable no está cableada en infra. | TTL sobre `purgeAt`, creado en el primer uso. |

## Planes, asistente y cobros

| Colección | Qué guarda y estados | Índices y retención |
| --- | --- | --- |
| [`assistant_plans`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/assistant/store.ts) | Plan con sus pasos y su historia (D10): `source` (`assistant` = chat, `app` = formulario, `patient` = «Mover cita» que pidió un paciente), `pending`, `queued`, `approved`, `results`, `rejectedAt`, `supersededAt`, `missing`, `expiresAt`. El estado sale de esos campos: `pending`, `approved` o `partially_approved` (la app ve `done`), `rejected`, `expired`. Un plan nuevo solo reemplaza a los de su carril. | Por `(businessId, mode, operatorId, createdAt ↓)`; parciales por `queuedAt` (aprobaciones en cola para el worker) y `expiryWatch` (vencimientos por avisar). TTL: un día después de `expiresAt`. |
| `assistant_conversations` | Contexto corto del modelo (8 turnos, 30 min). Independiente del historial de `chat_messages`. | TTL sobre `expiresAt`. |
| [`business_memory`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/assistant/memory.ts) | Hechos que la profesional aprobó recordar; olvidarlos deja `forgottenBy`. | Por `(businessId, mode, status, subjectKey, approvedAt ↓)`. Sin TTL. |
| Alma del equipo | Propuesta, en PR (`feature/alma-del-equipo`, sin mergear): `GET/PUT /v1/soul`. Sin colección documentada hasta que se mergee. | — |
| [`payment_charges`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/payments/indexes.ts) | Cobro CoDi: `draft → offered → sending → pending → verified`, o `expired`, `rejected`, `unknown`, `cancelled`. Monto en centavos, paciente, cita, asistencia (`scheduled`, `attended`, `missed`, `cancelled`), ids de pey, recordatorio, aviso «¡Ya cayó!», huellas del CEP y el paso del flujo del paciente (`flow.step`). **El api no tiene INSERT ni UPDATE aquí** (D11). | Únicos parciales por `transactionKey` y `evidenceKey` (un CEP no se adjunta a dos cobros); por estado y siguiente revisión, por recordatorio, por aviso, por fecha de cita (lista de `/v1/charges`) y por teléfono del flujo abierto. Sin TTL. |
| `payment_events` | Webhook firmado de pey ya verificado: `transactionId`, importe, cuenta, fecha del pago, clave de rastreo; estado de conciliación (`retry`, `review`, `done`) con hasta 20 intentos. | Por `(businessId, mode, status, dueAt)` y por `transactionId`. Sin TTL. |
| `payment_patients` | Paciente: alias, teléfono a 10 dígitos, consentimiento, recordatorios y `publicId` opaco que expone la API (D9); el `_id` interno lleva el teléfono y no se expone. | Por `(businessId, mode, aliasKey)`. Sin TTL. |
| [`app_charge_requests`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/payments/charge-requests.ts) | Pedido de la app sobre un cobro (hoy, cancelar). El api lo encola; el worker lo reclama con arrendamiento de 60 s, cancela en `payment_charges` y lo cierra. | Único parcial `openKey` (un pedido abierto por cobro); cola por `(status, claimUntil)`. TTL de 7 días. |
| [`patient_inbox`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/patient-inbox.ts) | Mensajes de pacientes con cita abierta que el api recibe por el webhook de Kapso; el worker los atiende uno a uno. El último mensaje por teléfono y consultorio define la ventana de 24 h de los pasos `Mensaje` (el api solo lo lee). | Por `(mode, businessId, phone, receivedAt ↓)` y cola por `(mode, status, receivedAt)`. TTL de 7 días sobre `receivedAt`. |

## Cuentas y conexiones

| Colección | Qué guarda y estados | Índices y retención |
| --- | --- | --- |
| [`accounts`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/accounts/store.ts) | Cuenta de la plataforma (`_id` = `operatorId`): teléfono tal como lo usa WhatsApp, estado (`prospecto` o `activa`), `businessId`, borrador y perfil del alta. **`bank`** (D13, D15): `status` (`por-registrar → registrando → pendiente → activa`, o `rechazada`, `pendiente-manual`), `codiStatus` de pey, `peyId`, `reason` (código corto, nunca CLABE ni nombres), intentos y próxima consulta; el reclamo del worker vive dentro de `bank` y se quita antes de exponerlo en `GET /v1/me`. | Por `(mode, status)` y por `(mode, status, bank.status)`. Sin TTL. |
| `accounts_daily` | Contador diario de mensajes de un prospecto (tope del alta). | TTL sobre `purgeAt`. |
| [`oauth_requests`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/connections/store.ts) | Solicitud de conexión de un uso (D8): `issued → started → returned → done`. Con bearer queda ligada a la operadora **y** a su sesión, con vuelta fija (`web`, `app`, `app-link`), digest del `binding` y, al volver de Google, digest del `ticket` y el código sellado. Vence a los 10 min (5 min más tras volver). | Único parcial por `(businessId, mode, stateHash)`; TTL sobre `purgeAt` (un día tras vencer). |
| `oauth_connections` | Conexión de Google Calendar por consultorio, con el refresh token cifrado (la API solo tiene la llave pública). Estados `active`, `closing`, `invalid`, `disconnected`. | Por `_id` (consultorio, modo y proveedor). Sin TTL. |

Nunca se guardan el access token de Google, el código de autorización en claro, el client secret ni el refresh token en claro. Ver [Google](integrations/google.md).

## Comandos y grants de operadora

**En retiro.** Estas colecciones pertenecen al canal anterior (operadora por WhatsApp, `/panel` y «Entrar con Google») y se dejarán de escribir con el retiro; ver [En retiro](deuda-arquitectura.md#en-retiro). No se describe aquí su uso operativo.

| Colección | Nota |
| --- | --- |
| `business_auth_requests` | Sesiones y grants del canal anterior. La cookie del panel que el dashboard aún acepta en `/v1` como compatibilidad sale de aquí. |
| `web_login_requests`, `web_identities` | Vínculo y login con Google del panel ([ADR 0020](asistente/0020-login-google.md)). |
| `business_exchange_limits` | Cuota de canje del acceso anterior. |
| `operator_chat_commands` | **Compartida.** Es también la cola del chat de la app: sus tareas llevan `channel: "app"` y `grantId: null`, y el procesador de WhatsApp las excluye (D6). Las entradas con canal de WhatsApp son del canal en retiro. TTL: creación + 24 h. |
| `tenant_template_jobs`, `tenant_test_replies` | Pruebas de plantillas pedidas por la operadora en el chat. |

`template_jobs` y `test_replies` son del laboratorio de plantillas en `preview` sin empresa ([prueba de plantillas](prueba-plantillas.md)); no se mezclan con datos de un consultorio.

## Controles que aplica el backend

- **Webhooks:** HMAC sobre los bytes recibidos (Kapso) y Standard Webhooks con ventana de 5 min (pey), comparación en tiempo constante y deduplicación. Un paciente que escribe «Confirmo» no obtiene sesión, no paga ni autoriza cobros.
- **API v1:** tokens opacos de 256 bits guardados como SHA-256; código de acceso como HMAC; revalidación de la operadora en cada petición; topes por teléfono, IP, operadora y sesión; el api abre los stores de pagos en modo de solo lectura (salvo dar de alta pacientes) y su rol de Atlas no puede escribir `payment_charges`.
- **Datos sensibles:** los eventos de `app_events` y los push no llevan teléfonos ni CLABE; las listas de la API usan ids opacos. Solo el worker tiene las llaves de envío (Kapso, pey, Expo) y la llave privada de las conexiones.
- **Arranque:** si el rol de Mongo no tiene permisos en una colección de v1, el api no se cae: `/v1` responde 503 `unavailable` y los webhooks, la conciliación y los cobros siguen (D14).

**Límite actual:** el aislamiento es de la aplicación, no permisos por fila impuestos por Mongo. En `live` el cliente rechaza Mongo sin TLS verificado y autenticación SCRAM; el Mongo de Compose es de desarrollo. Usuarios de mínimo privilegio, cifrado, restauración de respaldos y plazos de retención son responsabilidad del despliegue. Las reglas se validan en código e índices; no hay validadores `$jsonSchema`. Los pacientes, cobros y cuentas no tienen TTL: falta definir la política de conservación y eliminación antes de operar con datos reales.

Para cada modelo nuevo, el PR debe declarar: ámbito, mutabilidad, estados y transiciones, origen de cada fecha, claves de idempotencia, índices ligados a consultas, quién puede leer y escribir y cuándo se borra. Antes de encender v1 en producción, los roles de Atlas deben cubrir las colecciones nuevas y hay que migrar los `operatorId` con `pnpm migrate:phones` del backend ([AWS](aws.md#encender-la-api-v1)).

[Explorar en Archify el origen y destino de cada dato](../archify/datos.html).

## Cobertura de pruebas

| Riesgo | Qué se comprueba | Límite de la evidencia |
| --- | --- | --- |
| Escalamiento de privilegios | Las pruebas de rutas de v1 (`apps/api/src/http/v1/*.test.ts`) y de stores (`v1-resources.test.ts`, `v1-integration.test.ts`) comprueban que una sesión revocada o una operadora retirada no conserva acceso, que el cliente no elige consultorio y que el api no escribe cobros (`contract.test.ts`). | Hoy solo hay un rol: `operator`. |
| Sesiones y códigos | [`app-stores.test.ts`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/app-stores.test.ts) cubre rotación, reúso del refresh, código de un uso, topes y dispositivos con Mongo real. | La cuota se aplica a intentos con formato válido, no a todo el tráfico de red. |
| Inyección NoSQL | Los valores escalares rechazan estructuras y los adaptadores filtran por ID y ámbito del servidor, no con el cuerpo HTTP. | Cubre las rutas revisadas; un filtro nuevo debe traducirse desde una lista permitida y probarse. |
| Migración de teléfonos | [`migrate-phones.test.ts`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/migrate-phones.test.ts) cubre ids en `_id`, campos y llaves compuestas, colisiones e idempotencia. | No sustituye correr el dry-run contra la base real. |

El [E2E `app-v1`](e2e.md) recorre la API v1 en un stack sintético. La [CI de CybOps](https://github.com/JustCarlos30/en-corto-backend/blob/main/.github/workflows/cybops.yml) corre las suites que necesitan Mongo efímero. Ver [política y límites de estos controles](../../SECURITY.md).
