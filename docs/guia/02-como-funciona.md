# 2 · Cómo funciona, paso a paso

> **En una frase:** la profesional hace todo en la app o el dashboard (que hablan con la API v1), el paciente responde por WhatsApp, y cada acción sigue la misma regla: **se propone → ella aprueba → el worker ejecuta → el servidor verifica**.

Ocho recorridos cubren todo el producto. Cada uno tiene sus pasos y un diagrama.

- [A. Darse de alta](#a-darse-de-alta) (incluye cuenta bancaria y Google Calendar)
- [B. Entrar (iniciar sesión)](#b-entrar-iniciar-sesión)
- [C. Pedir un cobro](#c-pedir-un-cobro)
- [D. El paciente paga](#d-el-paciente-paga)
- [E. «¡Ya cayó!»: cómo se confirma el dinero](#e-ya-cayó-cómo-se-confirma-el-dinero)
- [F. El paciente necesita cambiar la cita](#f-el-paciente-necesita-cambiar-la-cita)
- [G. Reagendar o escribirle a un paciente desde la app](#g-reagendar-o-escribirle-a-un-paciente-desde-la-app)
- [H. El día a día: Hoy, avisos y memoria](#h-el-día-a-día-hoy-avisos-y-memoria)

> **Estado:** todo lo de la app y el dashboard es **Implementado, apagado en producción**: está en `main` y probado con simuladores y E2E, pero producción corre con `API_V1=off`. El cobro real es **Propuesto (sin verificar con dinero real)**. Los nombres, montos y horarios de esta página son ejemplos ficticios.

---

## A. Darse de alta

El alta se hace en la app móvil o en el dashboard. No hay correo ni contraseña: **tu número es tu cuenta**.

1. Escribe tu número de celular. Te llega por WhatsApp un **código de 6 dígitos** (ver [B](#b-entrar-iniciar-sesión)).
2. Con el código verificado y sin cuenta todavía, la app abre el **alta**: nombre, consultorio, precio de la consulta, anticipo (opcional), CLABE y titular.
3. La app revisa la CLABE con su **dígito de control** antes de mandarla; el servidor la vuelve a revisar.
4. Ves un **resumen** y lo confirmas. Solo entonces el servidor crea tu cuenta, con su propio consultorio.
5. Después, el dashboard te ofrece **«Deja lista tu cuenta»**: cuenta bancaria y calendario. Se puede saltar y hacerlo luego en **Ajustes**.

```mermaid
sequenceDiagram
    accTitle: Alta de una profesional en la app
    accDescr: La profesional verifica su número con un código, llena sus datos, el servidor los valida y crea la cuenta solo cuando ella confirma el resumen.
    actor P as Profesional
    participant App as App o dashboard
    participant S as API v1
    P->>App: Su número
    App->>S: Pide código
    S-->>P: Código de 6 dígitos por WhatsApp
    P->>App: Código
    App->>S: Verifica → sesión de alta
    P->>App: Nombre, consultorio, precio, anticipo, CLABE
    App->>S: Borrador del alta
    S-->>App: Datos válidos (o cuál falta corregir)
    App->>P: Resumen
    P->>App: Confirmar
    App->>S: Confirma el alta
    S-->>App: Cuenta creada · sesión de operadora
```

### La cuenta bancaria (CLABE y CoDi)

Para que los cobros CoDi lleguen a **su** cuenta, la CLABE se registra con pey:

1. La profesional guarda o cambia su CLABE en **Ajustes → Cuenta bancaria**. El servidor la revalida con el dígito verificador.
2. El **worker** la registra en pey (el servidor web no tiene llaves de pey).
3. La app muestra el estado del registro y del CoDi, y se actualiza sola cuando cambia. Si el registro falla y se puede reintentar, aparece el botón **Reintentar**.

Cobrar a la CLABE propia ya activa depende de un interruptor del servidor que por omisión está apagado. **Propuesto (sin verificar con dinero real).**

### Google Calendar

Conectar el calendario sirve para ofrecer horarios libres a los pacientes y para agendar las citas aprobadas.

1. En **Ajustes** (o en «Deja lista tu cuenta») toca **Conectar Google Calendar**.
2. Google te pide autorizar. El enlace sirve **una vez** y vence en 10 minutos, y está atado a tu sesión.
3. Al volver, la app termina la conexión desde la misma sesión. El permiso se guarda **cifrado**.
4. **Desconectar** revoca el permiso y borra la conexión.

El worker lee y escribe en el calendario con una lista fija de herramientas; en el calendario solo puede **crear** eventos.

---

## B. Entrar (iniciar sesión)

No hay contraseñas ni enlaces mágicos. Se entra con el número y un código.

1. Escribe tu número en la app o en el dashboard.
2. Te llega por WhatsApp un **código de 6 dígitos**, con una plantilla de autenticación que trae un botón para copiarlo.
3. El código vence en **5 minutos** y aguanta **5 intentos**. Si pides otro, el anterior deja de servir.
4. Con el código correcto se abre la sesión. Se renueva sola mientras uses la app.
5. En **Ajustes → Sesiones** ves tus sesiones abiertas y puedes cerrar cualquiera. **Salir** cierra la de ese dispositivo.

```mermaid
sequenceDiagram
    accTitle: Entrar con número y código
    accDescr: La app pide un código, el worker lo manda por una plantilla de WhatsApp, la profesional lo escribe y la API abre una sesión que se renueva sola.
    actor P as Profesional
    participant App as App o dashboard
    participant API as API v1
    participant W as Worker
    participant WA as WhatsApp
    P->>App: Su número
    App->>API: Pedir código
    API-->>App: Recibido (siempre la misma respuesta)
    W->>WA: Plantilla con el código de 6 dígitos
    WA->>P: Código
    P->>App: Código
    App->>API: Verificar
    API-->>App: Sesión (llave corta + llave de renovación)
    Note over App,API: La llave de renovación sirve una sola vez:<br/>si alguien reusa una vieja, se cierran todas
```

- La respuesta a «pedir código» es igual exista o no la cuenta: así nadie puede averiguar qué números están registrados.
- Hay topes de intentos por número y por red: no se puede probar mil veces.
- Cada profesional ve **solo su consultorio**: pacientes, agenda, cobros, conexiones y memoria.
- El código de acceso usa una plantilla que **Meta debe aprobar**; sin esa aprobación, pedir código responde «no disponible».

Vista paso a paso: [secuencia de acceso](../archify/acceso.html).

---

## C. Pedir un cobro

La profesional tiene dos formas de pedir lo mismo. Las dos terminan en un **plan** que ella aprueba.

1. **Por chat:** en **Chat** escribe como habla: «Cóbrale a Valeria su consulta del jueves a las 5, anticipo de 200».
2. **Por formulario:** en el dashboard, **Nuevo → Cobrar** (o Nueva cita). El formulario arma el mismo plan; nunca crea un cobro directo.
3. **El asistente revisa** (si fue por chat): busca a Valeria entre los pacientes, mira la agenda y lo que le pidieron recordar.
4. **Aparece el plan** en **Planes** y en el chat, y llega un aviso al celular: «Cobrar $550 a Valeria (anticipo $200) · jue 17:00».
5. **Ella decide:** **Aprobar** todo, aprobar algunos pasos o **Rechazar**. El plan vence a los **10 minutos** si no decide.
6. **El worker ejecuta** los pasos aprobados: crea el cobro y le escribe al paciente. La pantalla espera unos segundos el resultado; si tarda más, se actualiza sola cuando termina.

```mermaid
sequenceDiagram
    accTitle: Del pedido de la profesional a la invitación al paciente
    accDescr: La profesional pide en el chat o un formulario, el servidor guarda un plan, ella lo aprueba en la app, el worker crea el cobro y le escribe al paciente por WhatsApp.
    actor P as Profesional (app)
    participant API as API v1
    participant A as Asistente
    participant W as Worker
    actor C as Paciente (WhatsApp)
    P->>API: «Cóbrale a Valeria lo del jueves» (o formulario)
    API->>A: Consulta pacientes, agenda y memoria
    A-->>API: Plan propuesto
    API-->>P: Plan en Planes + aviso
    P->>API: [Aprobar]
    API->>W: Pasos en cola
    W->>C: «Tu cita es el jueves 17:00. Para apartarla, paga con CoDi»
    W-->>P: Resultado de cada paso, en vivo
```

> **Regla de oro:** ni el asistente ni la pantalla cobran o le escriben a un paciente por su cuenta. Todo pasa por el **Aprobar** de la profesional, y el cobro lo crea siempre el **worker**: el servidor web no puede escribir cobros.

Un cobro que todavía no sale se puede **cancelar** desde **Cobros**: la app deja el pedido y el worker lo atiende.

Vista paso a paso: [proponer → aprobar → ejecutar → verificar](../archify/plan.html).

---

## D. El paciente paga

El paciente solo elige entre opciones que fijó la profesional; nunca escribe montos ni inicia sesión.

WhatsApp tiene una regla: a quien no te ha escrito en las últimas **24 horas** solo se le puede mandar una **plantilla** aprobada. Dentro de esa ventana se pueden mandar mensajes libres con botones.

1. **Invitación (plantilla):** «Tu cita en *Consultorio Dra. López* es el jueves 17:00. Para apartarla, paga con CoDi». Botones: **Pagar ahora** · **Necesito cambiar**.
2. Si hay anticipo, elige: **Anticipo $200** o **Total $550**.
3. «¿Ya tienes CoDi en tu banco?» → **Sí** o **Enséñame a activarlo** (son unos pasos dentro de su app del banco, una sola vez).
4. Elige cómo pagar: **notificación al celular** o **código QR**.
5. Confirma el celular registrado en CoDi (u otro).
6. Paga desde la app de su banco.
7. Cuando el servidor verifica el pago, recibe «✅ Pago recibido, tu cita quedó apartada».
8. **Un día antes (plantilla):** «Te esperamos mañana. ¿Vienes?» → **Ahí estaré** · **Necesito cambiar**.

```mermaid
flowchart TD
    accTitle: Pasos del paciente para apartar su cita
    accDescr: El paciente recibe la invitación por plantilla, elige monto, si tiene CoDi, el método y el celular; paga en su banco y recibe la confirmación cuando el servidor verifica el pago.
    O["Invitación por plantilla"] -->|Pagar ahora| M{"¿Hay anticipo?"}
    O -->|Necesito cambiar| R["Reagendar (ver F)"]
    M -->|Sí| M2["Anticipo o total"] --> K
    M -->|No| K{"¿Tiene CoDi?"}
    K -->|Enséñame| L["Mini guía para activarlo"] --> Q
    K -->|Sí| Q["¿Notificación o QR?"]
    Q --> T["Confirma su celular"] --> W["Paga en la app de su banco"]
    W --> V["✅ Pago verificado:<br/>cita apartada"]
```

| Mensaje al paciente | Tipo |
| --- | --- |
| Apartar cita (nombre, consultorio, fecha y pago) | Plantilla |
| Recordatorio de la cita, un día antes | Plantilla |
| Recordatorio de pago | Plantilla |
| Botones del pago, ayuda de CoDi, recibo, horarios para reagendar | Mensaje libre dentro de la ventana de 24 h |
| Mensaje que escribe la profesional desde la app (ver [G](#g-reagendar-o-escribirle-a-un-paciente-desde-la-app)) | Mensaje libre, solo con la ventana abierta; nunca plantilla |

Si toca dos veces un botón, **no se cobra dos veces**: cada paso solo avanza una vez. «Confirmo» o «Ahí estaré» registran una respuesta; **no son un pago**. Con **BAJA**, el paciente deja de recibir cobros y recordatorios de todos los consultorios.

Vista paso a paso: [mensajería y plantillas](../archify/plantillas.html).

---

## E. «¡Ya cayó!»: cómo se confirma el dinero

Es lo más importante del producto: **un pago solo cuenta si se comprueba dos veces.**

1. **Aviso firmado:** el proveedor de cobros (pey) avisa «este cobro se pagó». En Corto revisa la firma digital del aviso y que sea reciente (menos de 5 minutos): si no, se descarta.
2. **Pregunta de confirmación:** En Corto le pregunta directamente a pey «¿este cobro está PAGADO?» y compara el ID, el monto, la moneda (pesos), que sea CoDi y el tipo (push o QR) con el cobro original.
3. Solo si **las dos cosas coinciden**, el cobro queda **verificado** y la profesional recibe **«¡Ya cayó!»**: al instante en la pantalla abierta (eventos en vivo) y como aviso en su celular («Valeria pagó $200»). Si está configurada, también puede llegarle por una plantilla de WhatsApp.

```mermaid
flowchart TD
    accTitle: Doble verificación de cada pago
    accDescr: Un pago cuenta solo si el aviso firmado de pey y la consulta directa coinciden en ID, monto, moneda y tipo; entonces sale «¡Ya cayó!» por la app y como aviso al celular.
    W["Llega aviso de pago de pey"] --> F{"¿Firma auténtica<br/>y reciente?"}
    F -->|No| X["Se descarta"]
    F -->|Sí| G["En Corto pregunta a pey:<br/>¿está PAGADO?"]
    G --> C{"¿PAGADO y coinciden<br/>ID, monto, moneda y tipo?"}
    C -->|Sí| OK["✅ Verificado → «¡Ya cayó!»<br/>en la app y como aviso"]
    C -->|Todavía no| P["Sigue pendiente;<br/>se vuelve a revisar"]
    C -->|No coincide| R["A revisión humana"]
    S["📸 Captura de pantalla<br/>«ya te pagué»"] -.->|nunca basta| R
```

**Ni la IA, ni un botón, ni una captura de pantalla pueden marcar un pago como recibido.** Como respaldo, en transferencias entre bancos se puede adjuntar el comprobante oficial de Banxico (CEP). En **Pagos** solo aparecen los cobros verificados.

> **Estado:** **Propuesto (sin verificar con dinero real).** La verificación está programada y probada con simuladores; todavía no hay un pago real verificado de punta a punta.

Vista paso a paso: [cobro CoDi](../archify/cobro.html).

---

## F. El paciente necesita cambiar la cita

1. El paciente pulsa **Necesito cambiar** en WhatsApp.
2. Si la profesional conectó su Google Calendar, En Corto busca huecos libres y le ofrece **hasta 3 horarios**.
3. El paciente elige uno.
4. A la profesional le llega a la app un plan **«Mover cita»** (con aviso al celular): «Mover la cita de Valeria al viernes 10:00».
5. Con su **Aprobar**, el worker mueve la cita, la agenda en su calendario y le avisa al paciente.
6. Si lo rechaza o no lo aprueba a tiempo, el worker deja el cobro como estaba y le dice al paciente que el cambio no se hizo y qué puede hacer.

```mermaid
sequenceDiagram
    accTitle: Reagendar con aprobación de la profesional
    accDescr: El calendario propone horarios, el paciente elige por WhatsApp y la profesional aprueba en la app antes de mover la cita.
    actor C as Paciente (WhatsApp)
    participant E as En Corto
    participant G as Google Calendar
    actor P as Profesional (app)
    C->>E: [Necesito cambiar]
    E->>G: ¿Qué horas están libres?
    G-->>E: Vie 10:00 · Lun 12:00 · Mar 16:00
    E->>C: Elige un horario
    C->>E: Vie 10:00
    E->>P: Plan «Mover cita al viernes 10:00» + aviso
    P->>E: [Aprobar]
    E->>G: Crea el evento
    E->>C: «Listo, te esperamos el viernes 10:00»
```

Sin calendario conectado, a la profesional le llega un **aviso de paciente** (pedido de cambio) en la app para que ella decida.

---

## G. Reagendar o escribirle a un paciente desde la app

La profesional también puede mover una cita o mandarle un mensaje a un paciente por iniciativa propia. Son pasos de un plan, como todo lo demás: se proponen (desde el chat o con los formularios **Reagendar** y **Mensaje** del dashboard), ella los aprueba y el worker los ejecuta.

| Paso | Qué hace | Candados |
| --- | --- | --- |
| **Mover** una cita | Cambia la fecha y hora de la cita | Nunca toca el cobro. Al paciente solo se le avisa si la ventana de 24 h está abierta y dio su consentimiento |
| **Mensaje** a un paciente | Manda un texto libre de 1 a 250 caracteres | Solo a pacientes con consentimiento, sin BAJA y con la ventana de 24 h abierta; máximo 3 por plan; nunca como plantilla |

Los dos se revisan **al proponer** y **otra vez al ejecutar**: si la ventana se cerró o el paciente pidió BAJA entre una cosa y otra, no sale nada.

```mermaid
flowchart LR
    accTitle: Mensaje libre de la profesional a un paciente
    accDescr: El mensaje se propone, se revisa la ventana de 24 horas y el consentimiento, la profesional aprueba, el worker vuelve a revisar y solo entonces lo manda.
    A["Propuesta:<br/>Mensaje a Valeria"] --> B{"¿Consentimiento, sin BAJA<br/>y ventana de 24 h abierta?"}
    B -->|No| X["Se rechaza al proponer"]
    B -->|Sí| C["👍 Ella aprueba"] --> D{"El worker revisa otra vez"}
    D -->|Sigue abierta| E["📱 Sale por WhatsApp"]
    D -->|Ya no| Y["No sale; el resultado lo dice"]
```

---

## H. El día a día: Hoy, avisos y memoria

| Pantalla | Qué ve y qué puede hacer |
| --- | --- |
| **Hoy** | «Van X de Y · $ confirmado»: las citas del día y cuánto ya verificó el banco, en vivo. Puede moverse entre días. Acciones rápidas: cobrar, recordar, asistencia |
| **Planes** | Lo que espera su aprobación; aprobar todo, algunos pasos o rechazar |
| **Chat** | La conversación con «su equipo»; las propuestas se pueden aprobar ahí mismo |
| **Cobros** | Cada cobro con su estado; cancelar uno que no ha salido |
| **Pagos** | Solo los verificados, con CEP si lo hay: **quién pagó** |
| **Pacientes** | Búsqueda, detalle y alta de pacientes |
| **Avisos** | Lo que pasó con sus pacientes: cobro enviado o no enviado, resultado desconocido, mensaje del paciente, pedido de cambio, cambio sin confirmar, asistencia confirmada |
| **Ajustes** | Perfil, cuenta bancaria, Google Calendar, avisos al celular, sesiones, memoria y salir |

- **Asistencia y recordatorios** también son pasos de un plan: se proponen, se aprueban y los ejecuta el worker. Los recordatorios al paciente salen por plantilla.
- **Memoria:** lo que ella aprobó que el asistente recuerde, con un botón **Olvidar** por dato.
- **Avisos al celular:** «¡Ya cayó!», planes nuevos, respuestas del asistente y avisos de pacientes. Cada tipo se puede apagar en Ajustes.

En el dashboard la pantalla **Equipo** presenta a los personajes de «su equipo» ([qué son](03-asistente.md)).

---

Siguiente: [cómo piensa el asistente →](03-asistente.md)
