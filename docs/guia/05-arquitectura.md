# 5 · Arquitectura

> **En una frase:** dos clientes para la profesional (app móvil y dashboard web) que hablan con la **API v1**; dos programas en la nube de AWS (uno que **recibe** y otro que **trabaja**), una base de datos, y los servicios externos: WhatsApp para el paciente, pagos CoDi, Banxico, Claude, Google Calendar y avisos al celular.

## El mapa completo

```mermaid
flowchart LR
    accTitle: Mapa del sistema En Corto
    accDescr: La profesional usa la app móvil y el dashboard contra la API v1; el paciente usa WhatsApp vía Kapso. La API en AWS recibe y encola; el worker procesa y habla con pey, Claude, Google, Banxico, Kapso y el servicio de avisos de Expo. Todo se guarda en MongoDB Atlas.
    subgraph Personas
      P["👩‍⚕️ Profesional"]
      C["🧑 Paciente"]
    end
    subgraph Clientes["Clientes de la profesional"]
      MOB["App móvil<br/>(Expo)"]
      DASH["Dashboard web<br/>(React, en /app/)"]
    end
    subgraph Externos["Servicios externos"]
      K["Kapso<br/>(WhatsApp Business)"]
      PEY["pey<br/>(cobros CoDi)"]
      AI["Claude<br/>(IA de Anthropic)"]
      G["Google Calendar<br/>(servidor MCP)"]
      BX["Banxico CEP<br/>(comprobantes)"]
      EXPO["Expo Push<br/>(avisos al celular)"]
    end
    subgraph AWS["AWS · us-east-2"]
      CF["CloudFront + firewall"]
      API["API<br/>recibe y encola<br/>(/v1 y webhooks)"]
      WK["Worker<br/>procesa"]
      SM["Secrets Manager<br/>(llaves)"]
    end
    DB[("MongoDB Atlas<br/>datos, filas de trabajo<br/>y eventos")]
    P --> MOB & DASH
    MOB & DASH -->|API v1 + eventos en vivo| CF --> API
    C <--> K
    K -->|mensajes del paciente firmados| CF
    PEY -->|avisos de pago firmados| CF
    API --> DB
    WK <--> DB
    WK --> K
    WK <--> PEY
    WK <--> AI
    WK <--> G
    WK <--> BX
    WK --> EXPO --> MOB
    SM -.-> API & WK
```

> **Estado:** la API v1 está **implementada, apagada en producción**: producción corre con `API_V1=off`, así que `/v1` responde 404 y la app y el dashboard no funcionan ahí todavía. Producción sigue sirviendo el camino anterior de la operadora mientras se retira ([En retiro](../tecnico/deuda-arquitectura.md#en-retiro)).

Vista interactiva: [arquitectura](../archify/sistema.html).

## Las piezas, explicadas sin tecnicismos

| Pieza | Analogía | Qué hace |
| --- | --- | --- |
| **App móvil** | La oficina de bolsillo | La pantalla principal de la profesional (Expo). No tiene reglas de negocio: muestra estado y manda órdenes a la API v1. Tiene modo demo sin servidor |
| **Dashboard web** | El escritorio | Lo mismo en el navegador (React), servido desde un bucket privado en `/app/` del mismo dominio de la API. Tiene simulador sin servidor |
| **API** | La recepción | Atiende la API v1 (sesiones, planes, chat, pacientes, cobros, eventos en vivo), recibe mensajes de pacientes y avisos de pago, revisa que sean auténticos y los anota en la fila. **Nunca crea cobros** ni manda mensajes: no tiene llaves para eso |
| **Worker** | El equipo de atrás | Toma cada trabajo de la fila: habla con la IA, ejecuta los planes aprobados, crea cobros, verifica pagos, manda WhatsApp al paciente y avisos al celular |
| **MongoDB Atlas** | El archivero | Guarda pacientes, cobros, planes, sesiones, filas de trabajo y eventos. Borra solo lo temporal |
| **Kapso** | El conmutador de WhatsApp | Conecta con WhatsApp Business para hablar con el **paciente**: plantillas, botones y mensajes. También entrega el código de acceso de la profesional |
| **pey** | La caja | Registra la CLABE de la profesional para CoDi, crea los cobros CoDi (al celular o con QR) y avisa cuando se pagan |
| **Claude** | El asistente | Entiende lo que pide la profesional en el chat y propone planes. Modelo configurable (Haiku o Sonnet) |
| **Google Calendar (MCP)** | La agenda de la profesional | Se conecta por **MCP** (Model Context Protocol), el estándar abierto para conectar agentes de IA con herramientas. Se lee para ofrecer horarios y se escribe solo con aprobación |
| **Expo Push** | El timbre | Lleva los avisos al celular: «¡Ya cayó!», planes nuevos, respuestas y avisos de pacientes |
| **Banxico CEP** | El comprobante oficial | Respaldo para transferencias entre bancos |
| **CloudFront + WAF** | La puerta con guardia | Entrada única con HTTPS y firewall |
| **Secrets Manager** | La caja fuerte | Guarda las llaves de cada servicio |

## Una orden de punta a punta

1. La profesional escribe en el **Chat** de la app: «Cóbrale a Valeria lo del jueves».
2. La app lo manda a la **API v1** con su llave de sesión.
3. La API revisa la sesión y el tope de mensajes, lo anota en la **fila** y contesta «recibido».
4. El **worker** lo toma y llama a **Claude** con las herramientas permitidas.
5. Claude consulta lo que necesita y propone un plan. El worker lo guarda y publica el evento: la app lo muestra al instante y llega un aviso al celular.
6. Ella toca **Aprobar**. La API deja los pasos en cola.
7. El worker ejecuta: crea el cobro en **pey** y le escribe al paciente por **Kapso**.
8. Cuando pey avisa el pago y la consulta lo confirma, el worker publica **«¡Ya cayó!»**.

```mermaid
sequenceDiagram
    accTitle: Recorrido de una orden por el sistema
    accDescr: La orden sale de la app, la API la encola, el worker la procesa con Claude, la profesional aprueba, el worker cobra con pey, le escribe al paciente por Kapso y avisa en vivo cuando el pago se verifica.
    actor P as Profesional (app)
    participant A as API v1
    participant D as Fila (Mongo)
    participant W as Worker
    participant AI as Claude
    participant PEY as pey
    participant K as Kapso
    actor C as Paciente
    P->>A: «Cóbrale a Valeria» + sesión
    A->>D: Encola
    A-->>P: Recibido
    W->>D: Toma el trabajo
    W->>AI: Mensaje + herramientas
    AI-->>W: Plan propuesto
    W-->>P: Plan (en vivo + aviso)
    P->>A: [Aprobar]
    A->>D: Pasos en cola
    W->>PEY: Crea el cobro CoDi
    W->>K: Invitación al paciente
    K->>C: 📱
    PEY->>A: Aviso de pago firmado
    W->>PEY: ¿Está PAGADO?
    W-->>P: «¡Ya cayó!»
```

Vista paso a paso del ciclo completo: [recorrido E2E](../archify/e2e.html) · [proponer → aprobar → ejecutar → verificar](../archify/plan.html).

## Cómo está organizado el código

El código sigue **Clean Architecture**: las reglas del negocio están en el centro y no dependen de WhatsApp, de la base de datos ni de AWS. Así se puede cambiar un proveedor sin tocar las reglas (por ejemplo, el calendario se conecta por MCP detrás del mismo «enchufe» que usaría cualquier otro proveedor). La app y el dashboard viven en sus propios repos y no repiten reglas: solo usan la API v1.

```mermaid
flowchart TB
    accTitle: Capas del código
    accDescr: La app y el dashboard usan la API v1; las apps del backend usan adaptadores; los adaptadores implementan los puertos de la capa de aplicación; el dominio está en el centro sin dependencias.
    CLI["mobile/ y dashboard/<br/>clientes de la API v1, sin reglas"] -->|HTTP /v1| APPS
    APPS["apps/ · api, worker<br/>arman todo"] --> ADP["packages/adapters/ · kapso, pey, cep,<br/>llm, google, mongo, cipher"]
    APPS --> APP
    ADP --> APP["packages/application/ · casos de uso y puertos"]
    APP --> DOM["packages/domain/ · reglas puras<br/>(cobros, dinero, citas, sesiones)"]
```

| Carpeta | Contenido |
| --- | --- |
| `backend/apps/api` | Servidor web: API v1 (`/v1`), eventos en vivo, webhooks de Kapso y pey y regreso de Google (el dashboard se sirve desde un bucket privado bajo `/app/` del mismo dominio) |
| `backend/apps/worker` | El proceso de fondo |
| `backend/packages/domain` | Reglas del negocio, sin conexión a nada |
| `backend/packages/application` | Casos de uso: planes, cobrar, verificar, el asistente, el flujo del paciente, sesiones de la app |
| `backend/packages/adapters/*` | Un adaptador por servicio externo |
| `backend/docs/api` | Contrato de la API v1 (`openapi.yaml`) y sus decisiones (`DECISIONS.md`) |
| `mobile/` | App móvil (Expo), cliente de la API v1 |
| `dashboard/` | Dashboard web (React), cliente de la API v1 |
| `landing/` | La landing (Astro) |
| `infra/aws` | La nube descrita como código (Terraform), incluido el interruptor `api_v1` |
| `testing/e2e` | Recorridos completos con simuladores |

## Cómo se publica un cambio

1. Se crea una rama y un *pull request* en el repo de la app.
2. Corren las pruebas y los controles de seguridad.
3. Se integra a `main`, y el repo padre sube el puntero del submódulo.
4. Se construyen las imágenes, el dashboard y la landing.
5. Para producción, una persona **aprueba** el despliegue en GitHub.
6. AWS reemplaza los contenedores sin apagar el servicio.

Que el código esté en `main` no significa que esté encendido: la API v1 depende del interruptor `api_v1` de infra, que hoy está en `off` en producción.

```mermaid
flowchart LR
    accTitle: De un cambio a producción
    accDescr: Rama, pruebas, integración a main, construcción de imágenes, aprobación manual y despliegue en AWS; la API v1 además depende de su interruptor.
    B["Rama + PR"] --> T["Pruebas y<br/>seguridad"] --> M["main"] --> I["Imágenes, dashboard<br/>y landing"] --> A{"👤 Aprobación"} --> D["AWS ECS<br/>despliega"] --> S{"api_v1<br/>on / off"}
```

Detalle técnico: [arquitectura del código](../tecnico/architecture.md) · [AWS y Terraform](../tecnico/aws.md).

Siguiente: [tareas →](06-tareas.md)
