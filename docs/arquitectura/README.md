# Arquitectura

> **En una frase:** dos aplicaciones para la profesional (app y web) y WhatsApp para el paciente hablan con un servidor que tiene dos procesos: uno que **recibe** (api) y otro que **hace** (worker). Ninguno de los dos puede saltarse el «sí» de la profesional ni la confirmación del banco.

Primero los diagramas que se leen sin ser ingeniera; después, el detalle.

## 1. Quién habla con quién

```mermaid
flowchart LR
    accTitle: Contexto de En Corto
    accDescr: La profesional usa la app o la web; el paciente usa WhatsApp; En Corto habla con Google para entrar y para el calendario, con Kapso para WhatsApp, con pey para CoDi y con Expo para las notificaciones.
    prof(["👩‍⚕️ Profesional"])
    pac(["🧑 Paciente"])
    ec["En Corto"]
    google["Google<br/>entrar y calendario"]
    kapso["Kapso<br/>WhatsApp Business"]
    pey["pey<br/>cobros CoDi"]
    banco["Banco del paciente<br/>(red CoDi)"]
    expo["Expo<br/>notificaciones"]
    prof <-->|"app móvil o web"| ec
    pac <-->|WhatsApp| kapso <--> ec
    ec <--> google
    ec <-->|"crea cobros y<br/>confirma pagos"| pey
    pac -->|paga| banco --> pey
    ec -->|"«¡Ya cayó!»"| expo --> prof
```

## 2. Las piezas (contenedores)

```mermaid
flowchart TB
    accTitle: Contenedores de En Corto
    accDescr: La app móvil y la web llaman a la api; la landing es un sitio aparte. La api guarda en MongoDB y el worker toma de ahí el trabajo aprobado, habla con los proveedores y publica eventos.
    subgraph clientes["Clientes"]
        app["App móvil<br/>(Expo)"]
        web["Web / dashboard<br/>(React, en /app/)"]
        landing["Landing<br/>(Astro, sitio aparte)"]
    end
    subgraph servidor["Servidor (en-corto-backend)"]
        api["api<br/>recibe: /v1, webhooks"]
        worker["worker<br/>ejecuta lo aprobado"]
        db[("MongoDB Atlas")]
    end
    prov["Kapso · pey · Google · Claude · Expo"]
    app & web -->|"HTTPS /v1 + eventos en vivo"| api
    prov -->|"webhooks firmados"| api
    api -->|"guarda propuestas,<br/>aprobaciones y avisos"| db
    db -->|"trabajo en cola"| worker
    worker -->|"cobros, mensajes,<br/>pagos verificados"| db
    worker <--> prov
```

| Pieza | Qué hace | Qué **no** puede hacer |
| --- | --- | --- |
| **App móvil** | Cliente de la API v1 para la profesional. Guarda la llave de renovación en el almacenamiento seguro del teléfono. Android: APK en [Releases](https://github.com/JustCarlos30/en-corto-mobile/releases/latest/download/en-corto.apk). | Tener reglas de negocio |
| **Web (dashboard)** | Lo mismo en el navegador, servida en `/app/` del mismo origen que la API (en producción, `https://api.en-corto.com/app/`). Las dos usan las palabras del giro del negocio (paciente, cliente o alumno). | Tener reglas de negocio |
| **api** | Recibe `/v1/*` (con token), `/v1/events` (eventos en vivo, SSE), `/login/*` (Google), `/webhooks/kapso` y `/webhooks/pey` (verifica firmas). Guarda y encola. | Escribir cobros (`payment_charges`), mandar WhatsApp, crear cobros en pey, llamar al modelo |
| **worker** | Ejecuta pasos aprobados, crea cobros en pey, manda WhatsApp por Kapso, concilia pagos, manda push por Expo, llama a Claude y a Google Calendar (MCP con lista fija de herramientas). | Ejecutar algo que no esté aprobado |
| **MongoDB** | Colas, propuestas, cobros, pacientes, sesiones y eventos. Cada proceso entra con su propio usuario y rol. | — |

## 3. La regla de oro

**Propone → aprueba → ejecuta → verifica.** El modelo de IA o un formulario propone; la profesional aprueba; el worker ejecuta; el servidor verifica. Un pago solo cuenta con el webhook firmado de pey **y** una consulta a pey que diga `PAID` con el mismo id, monto y tipo. El api nunca escribe cobros: su rol de base de datos no tiene ese permiso, y una prueba de contrato en este repo lo comprueba (`contracts/atlas-roles.test.mjs`).

El equipo que ve la profesional (En Corto, La Agenda, El Recordatorio, Memoria, Quién es quién, El Banco) es la forma de presentar el trabajo en los clientes: por dentro hay un asistente con herramientas de solo lectura, y cada paso de su propuesta se muestra con un personaje. Ver [el equipo](../producto/03-equipo.md).

## Detalle

| Página | Qué explica |
| --- | --- |
| [El cobro, de la propuesta a «¡Ya cayó!»](cobro.md) | Secuencia completa y regla de verificación |
| [WhatsApp del paciente](paciente-whatsapp.md) | Pasos del flujo, plantillas, ventana de 24 h, BAJA, conciliación |
| [Entrar con Google](entrar-con-google.md) | Login de la web y de la app, tokens y sesiones |
| [Mapa de datos](datos.md) | Colecciones principales y quién puede escribirlas |
| [Código del backend](codigo.md) | Capas (dominio, casos de uso, adaptadores) y estructura de paquetes |
| [Infraestructura](../infraestructura/README.md) | Qué corre en AWS y cómo se despliega |
| Contrato de la API v1 | [openapi.yaml](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/openapi.yaml) y [DECISIONS.md](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md) (decisiones D1–D35) en el backend |

### Integraciones

| Servicio | Documento |
| --- | --- |
| WhatsApp (Kapso) | [kapso.md](integraciones/kapso.md) |
| Cobros CoDi y registro de CLABE (pey) | [pey.md](integraciones/pey.md) |
| Regla de pago | [verificacion-pagos.md](integraciones/verificacion-pagos.md) |
| Comprobante de Banxico (CEP) | [cep.md](integraciones/cep.md) (investigación; hoy no hay forma de adjuntarlo) |
| Google Calendar por MCP | [google.md](integraciones/google.md) |

### Decisiones históricas (ADR)

Registran cómo se llegó aquí y no se reescriben. Las decisiones vigentes de la API v1 están en `DECISIONS.md` del backend.

| ADR | Decisión | Hoy |
| --- | --- | --- |
| [0014](decisiones/0014-asistente-multiaccion.md) | Asistente con varias acciones y memoria aprobada | El planificador sigue; lo usa el chat de la app y la web. Los comandos por WhatsApp de la operadora están retirados. |
| [0015](decisiones/0015-conexiones-oauth.md) | Conexiones OAuth | Hoy se conecta desde la app o la web (D8). |
| [0016](decisiones/0016-bot-conversacional-haiku.md) | Bot conversacional con un modelo pequeño | Describía el chat de la operadora por WhatsApp (retirado). |
| [0017](decisiones/0017-cuentas-y-alta.md) | Cuentas y alta | El alta hoy es por `/v1/signup` después de entrar con Google. |
| [0018](decisiones/0018-conexiones-mcp.md) | Google Calendar por MCP con lista fija de herramientas | Vigente. |
| [0019](decisiones/0019-flujo-paciente.md) | Flujo del paciente: push o QR, confirmar o reagendar | Vigente para el paciente; el «Sí» por WhatsApp de la operadora está retirado. |
| [0020](decisiones/0020-login-google.md) | Entrar con Google, atado al WhatsApp; panel por consultorio | Superada por D19: se entra solo con Google, sin panel ni vinculación por WhatsApp. |

## Atlas visual (Archify)

Vistas interactivas en HTML: [índice](../archify/index.html) · [cómo actualizarlas](../archify/README.md).

> **Varias vistas están desactualizadas** (se generaron antes de entrar con Google y del chat primero). Los diagramas Mermaid de esta carpeta mandan. Lista y motivo en [el README de Archify](../archify/README.md#vistas-desactualizadas).
