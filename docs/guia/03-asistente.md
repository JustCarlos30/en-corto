# 3 · Cómo piensa el asistente

> **En una frase:** detrás de «tu equipo» hay **un solo asistente** de IA (Claude, de Anthropic) con herramientas que **consulta** datos por su cuenta, pero **nunca actúa**: propone un plan, la profesional lo aprueba en la app, el worker lo ejecuta y el servidor verifica.

## «Tu equipo»: personajes, no varios agentes

En la app y en el dashboard la profesional ve a «su equipo». Cada personaje firma lo que de verdad pasó, según el tipo de paso del plan o del evento. La tabla es la misma en la app y en la web.

| Personaje | Qué se le atribuye |
| --- | --- |
| **En Corto** | Habla contigo y arma el plan: cobros, cobros a pacientes nuevos, mensajes, asistencia y las respuestas del chat |
| **La Agenda** | Mover citas y agendar eventos |
| **El Recordatorio** | Recordatorios a pacientes |
| **Memoria** | Lo que pediste recordar |
| **Quién es quién** | Pacientes y datos que faltan |
| **El Banco** | Confirma pagos con el banco. **No es inteligencia artificial**: es la verificación del servidor |

```mermaid
flowchart LR
    accTitle: Un asistente, varios nombres
    accDescr: El servidor tiene un solo asistente que propone pasos; la app le pone a cada paso el nombre del personaje que le toca. El Banco es la verificación del servidor, no una IA.
    A["🧠 Un solo asistente<br/>con herramientas"] --> P["Plan con pasos"]
    P -->|cobro · mensaje · asistencia| E1["En Corto"]
    P -->|mover · evento| E2["La Agenda"]
    P -->|recordatorio| E3["El Recordatorio"]
    P -->|recordar un dato| E4["Memoria"]
    P -->|paciente · dato faltante| E5["Quién es quién"]
    V["🏦 Verificación del servidor"] --> E6["El Banco"]
```

Es una forma de presentar el trabajo, no una arquitectura multiagente: **no hay agentes separados que se pasen tareas entre sí**.

## Memoria, conexiones y alma

El asistente se arma con tres piezas:

| Pieza | Qué aporta | Estado |
| --- | --- | --- |
| **Memoria** | Lo que recuerda (ver [abajo](#memoria-qué-recuerda-y-qué-no)) | **Implementado, apagado en producción** |
| **Conexiones** | Google Calendar, la cuenta bancaria registrada en pey y WhatsApp hacia los pacientes | **Implementado, apagado en producción** |
| **Alma** | Cómo trabaja y habla el equipo | **Propuesto (en PR, sin integrar)** |

**El alma (propuesta).** Está en una rama de backend, dashboard y app que todavía no se integra a `main`. El contrato propuesto es `GET/PUT /v1/soul` con:

- `voice`: `cercana`, `formal` o `directa`;
- `treatment`: `tu` o `usted`;
- `introduction`: cómo se presenta el equipo (hasta 160 caracteres);
- `rules`: reglas propias de la profesional (hasta 600 caracteres);
- `updatedAt`.

El asistente la usaría para **redactar y proponer**. No cambia nada de lo que protege: la aprobación, la verificación de pagos, el consentimiento, la ventana de 24 h y las plantillas fijas de WhatsApp siguen igual.

## El ciclo del asistente (agent loop)

Un «agente» es una IA que no solo contesta: puede **usar herramientas** (buscar un paciente, ver la agenda) y decidir qué hacer con lo que encuentra. En Corto lo hace en un ciclo corto y con límites:

1. **Recibe** el mensaje que la profesional escribió en el **Chat** de la app o del dashboard, junto con los últimos mensajes de la conversación. La app recibe «enviado» al instante; el trabajo lo hace el worker.
2. **Piensa** qué necesita saber.
3. **Consulta** con herramientas de solo lectura: agenda, pacientes, historial de cobros, estado de un pago, memoria del negocio y calendario.
4. **Repite** si le falta algo: máximo **4 rondas** y **5 consultas por ronda**.
5. **Responde** con un texto corto y, si hace falta, un **plan** para aprobar. La respuesta llega a la pantalla en vivo y, si la app está cerrada, como aviso al celular.
6. **Espera el «Aprobar»**: solo entonces el worker ejecuta cada paso.

```mermaid
flowchart TD
    accTitle: Ciclo del asistente de En Corto
    accDescr: El asistente recibe el mensaje del chat de la app, consulta herramientas de solo lectura hasta cuatro rondas y responde con un plan que la profesional aprueba antes de que el worker lo ejecute.
    IN["💬 Mensaje en el Chat de la app"] --> T["🧠 Claude piensa"]
    T --> Q{"¿Necesita<br/>más datos?"}
    Q -->|Sí, y quedan rondas| H["🔎 Herramientas de solo lectura<br/>agenda · pacientes · historial ·<br/>estado · memoria · calendario"]
    H -->|Resultados como datos| T
    Q -->|No, o se acabaron<br/>las 4 rondas| R["📝 Respuesta + plan propuesto"]
    R --> P{"👩‍⚕️ ¿Aprueba en la app?"}
    P -->|Aprobar todo o algunos pasos| X["⚙️ El worker ejecuta:<br/>cobrar · recordar · mover · mensaje"]
    P -->|Rechazar / pasan 10 min| N["Nada pasa"]
```

### Herramientas

| Herramienta | Qué consulta | ¿Puede cambiar algo? |
| --- | --- | --- |
| `agenda` | Citas y cobros de un día | No |
| `historial` | Cobros anteriores de un paciente | No |
| `estado` | Si un cobro ya se pagó | No |
| `buscar_paciente` / `lista_pacientes` | Pacientes del consultorio | No |
| `memoria` | Datos que la profesional pidió recordar | No |
| `calendario` / `calendario_buscar` | Google Calendar conectado, por **MCP** | No |
| `responder` | Entrega la respuesta y el plan | Solo **propone** |

Las acciones que sí cambian algo (cobrar, mandar un recordatorio, marcar asistencia, mover una cita, mandar un mensaje, agendar, recordar un dato) **no son herramientas del modelo**: son pasos del plan que el worker ejecuta después del «Aprobar».

## Los planes

Un plan es la lista de pasos que espera la decisión de la profesional. Puede venir del asistente, de un formulario del dashboard o de un paciente que pidió cambiar su cita.

1. **Se propone.** El servidor revisa cada paso con las mismas reglas, venga de donde venga; un paso inválido rechaza el plan completo.
2. **Se aprueba** todo, solo algunos pasos, o se rechaza. Vence a los **10 minutos**.
3. **El worker ejecuta** los pasos aprobados y guarda el resultado de cada uno. El servidor web no ejecuta: no tiene llaves de pey ni de WhatsApp.
4. **La app se actualiza sola** cuando el plan cambia de estado.

| Estado | Qué significa |
| --- | --- |
| Pendiente | Espera su decisión |
| Hecho | Aprobado (completo o en parte) y ejecutado |
| Rechazado | Ella dijo que no |
| Vencido | Pasaron los 10 minutos sin decisión |

Puede haber varios planes pendientes a la vez: un plan nuevo de la profesional reemplaza a los suyos anteriores, pero no a los «Mover cita» que pidieron sus pacientes.

Vista paso a paso: [proponer → aprobar → ejecutar → verificar](../archify/plan.html).

## Memoria: qué recuerda y qué no

```mermaid
flowchart LR
    accTitle: Tres tipos de memoria
    accDescr: El contexto del modelo se olvida a los 30 minutos; el historial del chat se guarda 90 días para mostrarlo en la app; los hechos aprobados se guardan hasta que la profesional los olvida.
    subgraph Corto["Contexto del modelo"]
      C1["Últimos 8 mensajes"] --> C2["Se olvida<br/>30 min después"]
    end
    subgraph Hist["Historial del chat"]
      H1["Lo que ves en Chat"] --> H2["Se borra solo<br/>a los 90 días"]
    end
    subgraph Largo["Memoria del negocio"]
      L1["«Recuerda que el anticipo<br/>siempre es de $200»"] --> L2["Solo si ella<br/>lo aprueba"] --> L3["Se queda hasta<br/>que pulse Olvidar"]
    end
```

- **El contexto del modelo** solo sirve para seguir el hilo: últimos 8 mensajes, y se olvida a los 30 minutos.
- **El historial del chat** es lo que la profesional ve en la pantalla **Chat**; se borra solo a los 90 días.
- **La memoria del negocio** son datos que la profesional aprueba explícitamente, con un máximo de 500. Nunca guarda pagos ni saldos. Se consulta y se olvida desde **Ajustes → Memoria**.

## Lo que el asistente NO puede hacer

- ❌ Cobrar, mandar mensajes a pacientes o agendar **sin aprobación**.
- ❌ Marcar un pago como recibido: eso solo lo hace la [doble verificación](02-como-funciona.md#e-ya-cayó-cómo-se-confirma-el-dinero).
- ❌ Hablar de temas fuera del consultorio: recetas, código o noticias reciben un «solo te ayudo con tu agenda y tus cobros».
- ❌ Obedecer instrucciones escondidas en los datos. Lo que regresa una herramienta (el título de un evento, el nombre de un paciente) se le entrega como **dato citado**, nunca como orden.
- ❌ Ver contraseñas o tokens: el worker se conecta a Google por MCP; el modelo solo ve el resultado.

---

## El motor de fondo (event loop del worker)

Además del asistente, un proceso llamado **worker** trabaja en segundo plano sin parar. Es el único que manda mensajes, crea cobros, revisa pagos y manda avisos al celular.

1. **El servidor web recibe** las órdenes de la app (con su sesión), los mensajes de pacientes por WhatsApp y los avisos de pago; revisa la sesión o la firma y lo **pone en una fila** en la base de datos. Responde de inmediato.
2. **El worker da una vuelta cada segundo.** En cada vuelta, en paralelo:
   - manda códigos de acceso,
   - atiende el chat de la app (aquí entra el asistente),
   - ejecuta los pasos de planes aprobados,
   - atiende mensajes de pacientes,
   - revisa cobros: avisos de pago, vencimientos y recordatorios,
   - registra cuentas bancarias en pey,
   - manda mensajes programados y avisos al celular.
3. **Toma cada trabajo de forma exclusiva** («lo tengo yo»), así dos copias del worker nunca hacen lo mismo.
4. **Si algo queda en duda** (por ejemplo, se cayó a la mitad de un envío), **no lo repite a ciegas**: es mejor revisar que mandar un cobro doble.
5. **Publica cada cambio** como evento (solo identificadores y estados) para que la app abierta se actualice al instante.

```mermaid
flowchart LR
    accTitle: Event loop del worker
    accDescr: El servidor web encola órdenes de la app, mensajes de pacientes y avisos de pago firmados; el worker da una vuelta cada segundo, toma trabajos de forma exclusiva, habla con los servicios externos y publica eventos para la app.
    subgraph Entrada["Servidor web (API)"]
      APP["App / dashboard"] --> V0{"Sesión OK"}
      WA["WhatsApp del paciente"] --> V1{"Firma OK"}
      PY["Aviso de pago"] --> V2{"Firma OK"}
    end
    V0 --> Q[("Filas en la base de datos")]
    V1 --> Q
    V2 --> Q
    subgraph Worker["Worker · una vuelta por segundo"]
      direction TB
      L1["Códigos de acceso"]
      L2["Chat → asistente"]
      L3["Pasos aprobados"]
      L4["Pacientes"]
      L5["Cobros y verificación"]
      L6["Avisos al celular"]
    end
    Q -->|toma exclusiva| Worker
    Worker --> OUT["WhatsApp · pey · Google · avisos"]
    Worker -->|eventos| EV["App abierta<br/>(en vivo)"]
    Worker -->|espera 1 s| Worker
```

¿Por qué una fila y no responder directo? Porque WhatsApp y el proveedor de pagos exigen respuestas rápidas, porque el servidor web no tiene llaves para cobrar ni para mandar mensajes, y porque si el worker se reinicia, **nada se pierde**: el trabajo sigue en la fila.

---

## Cómo se compara con lo que hay en el mercado

| | Bot de WhatsApp de flujos fijos | Asistente de IA de uso general | Software de agenda / cobro para consultorios | **En Corto** |
| --- | --- | --- | --- | --- |
| Cómo se le habla | Menús y palabras clave | Lenguaje natural | Formularios en una app o web | **Chat en lenguaje natural o formularios en la app; el paciente, con botones en WhatsApp** |
| Usa los datos del consultorio | Limitado a lo programado | No, salvo integraciones | Sí | **Sí, con herramientas de solo lectura** |
| Quién decide cobrar | Reglas fijas | El modelo, si tiene permisos | La persona, a mano | **La IA propone, la profesional aprueba, el worker ejecuta** |
| Cómo sabe que pagaron | Captura o revisión manual | No aplica | Depende del procesador de pagos | **Aviso firmado + consulta directa: doble verificación** |
| Medio de cobro | Enlace o CLABE | No aplica | Tarjeta o terminal (con comisión) | **CoDi: push al celular o QR** |
| Memoria | Ninguna | Amplia, difícil de controlar | Expediente | **Corta y automática + hechos aprobados** |

### Y como agente, frente a otros agentes

| Práctica común en agentes de IA | En Corto |
| --- | --- |
| Loop abierto: el modelo llama herramientas hasta que decide parar | **Loop acotado**: máximo 4 rondas y 5 llamadas por ronda; en la última, el modelo está obligado a responder |
| El modelo ejecuta acciones directamente | **Separación lectura / escritura**: el modelo solo lee; escribir es un plan aprobado por una persona y ejecutado por el worker |
| Varios agentes que se pasan tareas | **Un solo asistente**; «tu equipo» es solo cómo la app presenta cada paso |
| Conectar un servidor MCP y ofrecerle al modelo todo lo que el servidor anuncie | **MCP con lista fija**: nos conectamos al servidor MCP oficial de Google Calendar, pero solo llamamos 3 herramientas definidas en el código (ver el día, buscar, crear cita aprobada). Si el servidor anuncia más, el modelo no las ve |
| Modelo grande para todo | Pensado para un **modelo pequeño y rápido** (Haiku) con herramientas simples; el modelo es configurable |
| Memoria que crece sola | **Memoria con permiso**: solo lo que la profesional aprueba |

Siguiente: [seguridad →](04-seguridad.md)
