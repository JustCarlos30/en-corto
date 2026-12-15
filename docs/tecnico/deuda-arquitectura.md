# Deuda de arquitectura

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/05-arquitectura.md#cómo-está-organizado-el-código)

Reglas de negocio que hoy viven en adapters o apps y deberían bajar a `application` o `domain`, más lo que quedó pendiente al mover la operación a la app y la web. Las primeras secciones se detectaron al partir los god files (9 dic 2026); se dejaron en su sitio para no cambiar comportamiento en el mismo cambio. Cada punto debería moverse con sus tests.

## En retiro

La documentación cuenta una sola forma de trabajar: la profesional en la app y el dashboard (API v1) y WhatsApp solo para el paciente. Lo siguiente sigue en el código y **producción lo sigue sirviendo** (corre con `API_V1=off`), pero no es una alternativa vigente:

- **La operadora por WhatsApp:** «Entrar» y la sesión del chat (grant de 8 h), comandos (`Ayuda`, `Uso`, `Cobrar`, `Aprobar`, `Salir`…), planes aprobados con «Sí» por WhatsApp, avisos de texto libre a la operadora y el modo `OPERATOR_WHATSAPP=full` (valor por omisión; la infra no define esa variable).
- **El panel web viejo:** `/panel` con «Entrar con Google», `/vincular`, `/conectar` y «Vincular Google» confirmado por WhatsApp ([ADR 0020](asistente/0020-login-google.md)). El enlace mágico `/acceso` y `POST /auth/exchange` ya no existen desde ese ADR.

Su código se está retirando en el PR de backend `refactor/un-solo-enfoque` (aún sin mergear). **Condición de retiro:** ese PR mergeado y desplegado junto con `API_V1=on` en producción (con los pasos previos de [AWS](aws.md): roles de Atlas, migración de teléfonos y plantilla del código aprobada por Meta). Hasta entonces producción atiende a la operadora por este camino. Los recorridos E2E que lo ejercitan están en [E2E](e2e.md).

## Deuda tras mover la operación a app y web

Verificado contra `origin/main` de cada repo el 15 dic 2026. Otros hallazgos por repo se añaden a esta misma tabla.

| Qué | Repo | Severidad | Condición de cierre |
| --- | --- | --- | --- |
| Producción corre con `API_V1=off`: la app y el dashboard no operan ahí y el camino viejo sigue siendo el único activo | infra, backend | Alta | `API_V1=on` en producción tras roles de Atlas, `pnpm migrate:phones` y plantilla `KAPSO_TEMPLATE_OTP` aprobada |
| No hay un pago real verificado de punta a punta (webhook firmado + `GET` PAID) | backend, infra | Alta | Un cobro real conciliado como `verified` en producción |
| La cobertura E2E de cobros, webhook de pey, conciliación, «¡Ya cayó!» y BAJA vive dentro del recorrido `business-access` (camino en retiro) | padre | Alta | Un recorrido v1 que la cubra antes de borrar `business-access` |
| `app-v1` prepara un borrador por el chat de WhatsApp de la operadora y, si corre solo, abre sesión con `business-access` | padre | Media | Crear el borrador con `POST /v1/plans` |
| Sin E2E del flujo de cita del paciente (`PATIENT_FLOW` no llega al stack), de `/v1/signup` ni de los pasos `Mover` y `Mensaje` | padre | Media | Recorridos v1 que los cubran |
| La infra no define `OPERATOR_WHATSAPP`: producción queda en `full` | infra, backend | Media | PR `refactor/un-solo-enfoque` desplegado (o la variable cableada si el modo sobrevive) |
| Sin ruta v1 para adjuntar un CEP: hoy el XML solo entra por el WhatsApp de la operadora | backend | Media | Ruta v1 o decisión explícita de retirar el CEP |
| Sin forma v1 de volver a encolar un evento de pago en revisión (antes «Verificar ID») | backend | Media | Ruta o tarea v1 |
| `operator_chat_commands` es a la vez cola del chat de la app (`channel: "app"`) y del camino viejo | backend | Baja | Separar o documentar la cola al retirar el camino viejo |
| `KAPSO_TEMPLATE_RECORDATORIO` tiene doble uso (laboratorio y recordatorio de pago) y `KAPSO_TEMPLATE_CONFIRMACION` solo sirve al laboratorio | backend | Baja | Retirar el laboratorio o separar variables |
| `compose.yaml` y `.env.example` del padre no pasan `PATIENT_FLOW`, `KAPSO_TEMPLATE_CITA*`, `KAPSO_TEMPLATE_YA_CAYO`, `BUSINESS_SIGNUP`, `BANK_*` ni las variables de v1 | padre | Baja | Añadirlas |
| `docs/tecnico/aws.md` de infra dice que el script de migración de teléfonos no está en backend `main` (ya está) | infra | Baja | Actualizar ese documento |
| El README del dashboard dice que Reagendar no se expresa con `POST /plans`; el código ya tiene el paso `Mover` | dashboard | Baja | Actualizar el README |
| `DECISIONS.md` D7 dice a la vez que `payment.verified` sale en la misma operación que marca `verified` y que sale del ciclo que reclama el aviso; el código hace lo segundo | backend | Baja | Corregir D7 |
| La sección «Operación de acceso» de `SECURITY.md` describe el camino en retiro | padre | Media | Reescribirla al retirar el camino viejo |
| El alma del equipo (`GET/PUT /v1/soul`) está en PR sin mergear (`feature/alma-del-equipo`) | backend, dashboard, mobile | Baja | PRs mergeados; luego pasar de «Propuesto» a «Implementado» en la documentación y el atlas |

## Hacia casos de uso (`application`)

- **Entrada de mensajes de WhatsApp** (`apps/api/src/http/routes/kapso-webhook.ts`): prioridad baja de paciente → comando de operadora (`entrar` encola login, el resto va a la cola de chat) → firma de entrega → respuestas de prueba.
- **Canje de enlace por sesión** (`apps/api/src/http/routes/auth.ts`, `apps/api/src/business-access.ts`): resultado inválido del límite como no disponible, 429 con espera, rol fijo «operator», revocación si la operadora ya no existe.
- **Métodos de enlace mágico sin uso** en `BusinessAuthStore` y su adaptador Mongo (`queueLogin`, `claimLogin`, `issueLink`, `exchangeLink`, `LOGIN_LINK_MS`): la web entra con Google ([ADR 0020](asistente/0020-login-google.md)); retirarlos junto con sus pruebas de contrato.
- **Política CEP** (`apps/worker/src/payments/cep-evidence.ts`): pie `CEP <id>`, cobro verificado con clave de rastreo y banco conocido, fecha de operación en America/Mexico_City, revalidar sesión antes de adjuntar.
- **Interpretación** (`apps/worker/src/payments/interpret.ts`): `preview` nunca envía datos a una IA externa; orden audio → transcripción e imagen → propuesta; mensajes al usuario.
- **Evento de pey** (`apps/api/src/main.ts`): mapeo a `rejected`/`ignored`/resultado y baja → `payments.optOut`.
- **Recordatorios** (`apps/worker/src/main.ts`, `payments/flows.ts`): requieren plantilla aprobada salvo simulación; destinatario `52` + teléfono.

## Hacia el dominio (`domain`)

- **Ciclo de vida del cargo** (`adapters/mongo/src/payments/`): aprobar solo borradores vigentes; `expiresAt = ahora + 10 min`; primera revisión a +11 min; gracia de 60 s; cancelar marca asistencia «cancelled»; estados que aceptan `settle` y `findEventCharge`.
- **Eventos de pago**: máximo 20 intentos con espera de 60 s; `retry` con 20 intentos pasa a `review`; `recheck` reencola `review`/`retry`.
- **Envío CoDi** (`adapters/pey/src/client.ts`): cuándo se puede enviar un cargo, vencimiento CoDi de 600 s, `numRef` derivado del id.
- **Pacientes**: teléfono `^\d{10}$`, alias de 1 a 80 caracteres y normalización sin acentos (`adapters/mongo`); baja «BAJA» y número 52 + 10 dígitos (`adapters/kapso/src/patient-opt-out.ts`).
- **Vocabulario de la operadora** (`adapters/kapso/src/operator-decoder.ts`): comandos, ventana de frescura (5 min atrás, 60 s adelante); el mismo conjunto se repite en `adapters/mongo/src/operator-chat/records.ts`.
- **CEP** (`adapters/cep/src/expected.ts`): cuenta beneficiaria CLABE (`TipoCuenta 40`) y formato de los datos esperados.

## Límites duplicados

- 16 operadoras: `config/business-access.ts` y `adapters/kapso/src/operator-directory.ts`.
- Audio 10 MB e imagen 5 MB: `adapters/kapso/src/media.ts` y `adapters/llm/src/interpreter.ts`.
- 4096 caracteres para texto y transcripciones en varios paquetes.
- Validación de modo y `businessId` repetida en `adapters/mongo/src/connect.ts`.

## Huecos conocidos

- `CEP_BANK_NAMES` con JSON inválido lanza `SyntaxError` en vez de «Revisa CEP_BANK_NAMES» (`config/src/payments.ts`).
- Los stores de pagos en Mongo no tienen tests propios; la división se cubrió solo con el compilador y los E2E.
