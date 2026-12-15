# Referencia técnica

> Para el equipo que lee o cambia el código. La versión para todos está en la [guía](../guia/01-que-es.md).

**Una sola forma de trabajar.** La profesional trabaja en la app móvil y en el dashboard web, los dos clientes de la API v1 (`/v1/*`). WhatsApp es solo del paciente: ahí le llegan la invitación a apartar su cita, el cobro CoDi, los recordatorios y los cambios de horario. A la profesional, WhatsApp solo le manda dos plantillas: el código para entrar y, si se configura, «¡Ya cayó!». Lo que todavía queda del canal anterior (la operadora por WhatsApp y el panel `/panel`) está en [En retiro](deuda-arquitectura.md#en-retiro).

**Estado real.** El código está en `main` de cada submódulo y probado con simuladores y E2E. Producción corre con `API_V1=off`, así que la app y el dashboard todavía no funcionan ahí, y sigue sirviendo el camino anterior hasta que se despliegue el cambio de backend `refactor/un-solo-enfoque` (sin mergear). No hay todavía un pago real verificado de punta a punta.

**El asistente son tres piezas:** memoria (lo que recuerda, `business_memory`), conexiones (calendario, banco y WhatsApp hacia pacientes) y alma (cómo trabaja y habla el equipo). El alma está **propuesta, en PR** (rama `feature/alma-del-equipo`, sin mergear) y no cambia aprobación, verificación de pagos, consentimiento ni plantillas. Ver [arquitectura](architecture.md#el-asistente-memoria-conexiones-y-alma).

En estos documentos se usan tres etiquetas: **Implementado** (en `main`, probado con simuladores o E2E), **Implementado, apagado en producción** (todo lo que depende de `API_V1=on`) y **Propuesto (sin verificar con dinero real)** (el cobro real de punta a punta).

## Arquitectura y datos

| Documento | Tema |
| --- | --- |
| [Arquitectura del código](architecture.md) | Superficies, capas, puertos y el camino plan → aprobación → worker → verificación |
| [Acceso de la profesional (API v1)](acceso-empresa.md) | Teléfono → código de 6 dígitos → tokens; alcances, topes y sesiones |
| [Modelos](modelos.md) | Colecciones, índices, estados y retención |
| [API v1: decisiones](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md) y [contrato OpenAPI](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/openapi.yaml) | El porqué y el contrato de cada ruta de `/v1` (repo del backend) |
| [Deuda de arquitectura](deuda-arquitectura.md) | Reglas por mover de capa y la sección [En retiro](deuda-arquitectura.md#en-retiro) |

## Decisiones (ADR, históricas)

Los ADR 0014–0020 registran cómo se llegó aquí y no se reescriben. Donde describen comandos de WhatsApp de la operadora o el panel `/panel`, describen el canal en retiro.

| ADR | Decisión | Nota |
| --- | --- | --- |
| [0014](asistente/0014-asistente-multiaccion.md) | Asistente con varias acciones y memoria aprobada | El planificador sigue y hoy lo usa el chat de la app; los comandos por WhatsApp son del canal en retiro. |
| [0015](asistente/0015-conexiones-oauth.md) | Conexiones OAuth | Hoy se conecta desde la app o el dashboard (D8 de la API v1). |
| [0016](asistente/0016-bot-conversacional-haiku.md) | Bot conversacional con un modelo pequeño | Describe el chat de la operadora por WhatsApp (en retiro). |
| [0017](asistente/0017-cuentas-y-alta.md) | Cuentas y alta | El alta hoy es por `/v1/signup`; el alta por chat es del canal en retiro. |
| [0018](asistente/0018-conexiones-mcp.md) | Google Calendar por MCP con lista fija de herramientas | Vigente. |
| [0019](asistente/0019-flujo-paciente.md) | Flujo del paciente: push o QR, confirmar o reagendar | Vigente para el paciente; el «Sí» de la operadora por WhatsApp es del canal en retiro. |
| [0020](asistente/0020-login-google.md) | Entrar con Google, atado al WhatsApp; panel por consultorio | Canal en retiro. |

## Integraciones

| Servicio | Documento |
| --- | --- |
| WhatsApp del paciente y plantillas | [Kapso](integrations/kapso.md) |
| Cobros CoDi y registro de CLABE | [pey](integrations/pey.md) |
| Comprobantes | [CEP de Banxico](integrations/cep.md) |
| Regla de pago | [Verificación de pagos](integrations/verificacion-pagos.md) |
| Calendario | [Google Calendar](integrations/google.md) |

## Probar y operar

| Documento | Tema |
| --- | --- |
| [WhatsApp del paciente](flujos-whatsapp.md) | Plantillas, ventana de 24 h, flujo de cita, BAJA y cómo probarlo |
| [Prueba de plantillas](prueba-plantillas.md) | Qué plantillas existen y qué se puede probar hoy |
| [E2E por impacto](e2e.md) | Qué recorridos corre cada cambio y cuáles quedarán obsoletos |
| [AWS y Terraform](aws.md) | Infraestructura, despliegues y cómo encender la API v1 |
| [Flujo Git](git-workflow.md) | Ramas, PR y releases |
| [Seguridad y CybOps](../../SECURITY.md) | Controles de CI y operación |
| [Dudas del hackatón](dudas-hackaton.md) | Registro histórico de decisiones del plan (7–8 dic 2026) |
| [Diagramas Archify](../archify/README.md) | Diagramas interactivos (HTML) |
