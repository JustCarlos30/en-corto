# 7 · Demo para el hackatón

> **En una frase:** en 3 minutos mostramos a Mariana pidiendo y aprobando un cobro en la app, al paciente pagando con CoDi desde WhatsApp, y el «¡Ya cayó!» que llega solo cuando el servidor verifica el pago.

> **Antes de todo:** en producción hoy la API v1 está **apagada** (`API_V1=off`), así que la app y el dashboard no funcionan ahí. La demo se hace con el **modo demo / simulador** de la app y el dashboard (sin servidor, datos de ejemplo) o en un **entorno con `API_V1=on`**. Mariana, los pacientes y los montos son ficticios.

## Guion (3 minutos)

| Tiempo | Qué se ve | Qué se dice |
| --- | --- | --- |
| 0:00–0:20 | Chat lleno de «ya te pagué» y capturas | «Mariana cobra sus consultas a mano. Cada cobro es pasar su CLABE y creerle a una captura.» |
| 0:20–0:45 | App de Mariana, pantalla **Hoy**: «Van X de Y · $ confirmado». En **Chat** escribe *«cóbrales el anticipo a los de mañana»* | «Con En Corto, Mariana trabaja en su app y le habla a su equipo como a una persona.» |
| 0:45–1:10 | Aparece el plan en **Planes**, firmado por «En Corto»; Mariana toca **Aprobar** | «Detrás de "su equipo" hay un solo asistente. Propone; nada sale sin su aprobación, y lo ejecuta el worker.» |
| 1:10–1:50 | Teléfono del paciente, en WhatsApp: invitación por plantilla → anticipo → CoDi → notificación → paga en su banco | «El paciente no instala nada: elige entre botones y paga desde su banco con CoDi.» |
| 1:50–2:20 | En la app de Mariana, **«¡Ya cayó!»** a pantalla completa y como aviso; **Hoy** sube el contador | «Solo llega cuando pey firma el aviso **y** confirmamos directamente que está pagado. Una captura nunca cuenta.» |
| 2:20–2:40 | El paciente pulsa «Necesito cambiar»; le llegan horarios; en la app de Mariana aparece «Mover cita» y lo aprueba | «Reagendar también pasa por ella.» |
| 2:40–3:00 | Diagrama: propone → aprueba → ejecuta → verifica + cierre | «El asistente propone, la profesional aprueba, el worker ejecuta, el banco confirma. **En Corto.**» |

Si se usa el modo demo de la app o el simulador del dashboard, el teléfono del paciente no recibe mensajes reales: la parte de WhatsApp se muestra con un entorno con `API_V1=on` o como conversación simulada, **marcada como tal**.

## Antes de grabar

- [ ] Decidir dónde corre: **modo demo / simulador** (sin dinero ni mensajes reales) o **entorno con `API_V1=on`**. Producción hoy no sirve para esto.
- [ ] Si es con `API_V1=on`: plantilla del código de acceso aprobada por Meta (en modo de prueba el código sale en el registro, nunca en vivo).
- [ ] Sesión de «Mariana» abierta en la app y en el dashboard.
- [ ] Cuenta bancaria registrada y Google Calendar conectado en **Ajustes**.
- [ ] Plantillas del paciente (apartar cita y recordatorio de cita) aprobadas en WhatsApp.
- [ ] Teléfono del «paciente» con CoDi activo en su banco y consentimiento registrado.
- [ ] Para mostrar un pago real: cuenta CoDi productiva activa y un cobro pequeño consentido. **Hoy no existe un pago real verificado**: si no se logra, decirlo y mostrar el simulador.
- [ ] Pago **interbancario** si queremos mostrar el comprobante de Banxico (CEP).
- [ ] Personas y montos de ejemplo marcados como ficticios.

## Ensayo sin dinero

- `pnpm e2e --all` recorre el sistema completo con simuladores, incluido el recorrido `app-v1`: no manda mensajes reales ni mueve dinero.
- El **modo demo** de la app móvil y el **simulador** del dashboard funcionan sin servidor, con datos de ejemplo; en el dashboard, el «banco» confirma pendientes solo y llegan «¡Ya cayó!» en vivo.

Sirven para ensayar, **no** como prueba de un pago real.

## Preguntas que pueden hacer los jueces

**¿Qué pasa si el paciente manda una captura falsa?**
No cuenta. Solo cuenta el aviso firmado de pey más nuestra consulta directa que lo confirma como pagado. La captura deja el cobro en revisión.

**¿La IA puede cobrar sola?**
No. Solo tiene herramientas de lectura. Cobrar, enviar y agendar son pasos de un plan que la profesional aprueba en la app y ejecuta el worker. El servidor web ni siquiera tiene permiso para escribir cobros.

**¿Son varios agentes?**
No. «Su equipo» son personajes con los que la app presenta cada paso; por dentro hay un solo asistente con herramientas. Ver [cómo piensa el asistente](03-asistente.md).

**¿Por qué la profesional usa una app y el paciente WhatsApp?**
La profesional necesita ver su día, aprobar y saber quién pagó; el paciente solo necesita apartar y pagar, sin instalar nada.

**¿Por qué CoDi?**
Es la plataforma del Banco de México: el dinero llega directo a la cuenta, desde la app del banco del paciente, sin terminal ni tarjeta.

**¿Y si el paciente no tiene CoDi?**
El bot le explica cómo activarlo en su banco; es una sola vez.

**¿Qué datos guardan?**
Lo mínimo: el contexto del asistente se olvida a los 30 minutos y el historial del chat se borra a los 90 días. Ver [seguridad y datos](04-seguridad.md#qué-datos-guardamos-y-por-cuánto-tiempo).

**¿Qué está probado en real y qué no?**
La app, el dashboard y la API v1 están en el código y probados con simuladores y E2E, pero en producción la API v1 sigue apagada. El cobro y la verificación están programados y probados con simuladores; todavía no hay un pago real verificado. Ver [tareas](06-tareas.md).

**¿En qué se diferencia de un chatbot?**
Ver [comparación con el mercado](03-asistente.md#cómo-se-compara-con-lo-que-hay-en-el-mercado).

Vistas interactivas para apoyar la demo: [índice Archify](../archify/index.html).

## Glosario

| Palabra | Qué significa |
| --- | --- |
| **API v1** | La puerta (`/v1`) por la que la app y el dashboard hablan con el servidor. Se enciende con el interruptor `API_V1`; hoy está apagada en producción. |
| **App móvil** | La app de la profesional en su celular (hecha con Expo). |
| **Dashboard** | La versión web de la app de la profesional, en `/app/`. |
| **Modo demo / simulador** | La app y el dashboard funcionando sin servidor, con datos de ejemplo. No manda mensajes ni mueve dinero. |
| **Código de acceso (OTP)** | Código de 6 dígitos de un solo uso que llega por WhatsApp para entrar. Vence en 5 minutos. |
| **Token bearer** | La llave de sesión que la app manda en cada petición para probar quién es. Hay una corta (15 min) y una de renovación (30 días) que sirve una sola vez. |
| **Sesión** | El tiempo que la app queda abierta sin pedir otro código. Se ve y se cierra en Ajustes. |
| **SSE** | *Server-Sent Events*: canal por el que el servidor avisa al instante a la pantalla abierta (un plan nuevo, un pago verificado). |
| **Push** | Aviso que llega al celular aunque la app esté cerrada, como «¡Ya cayó!». |
| **Plan** | Lista de pasos (cobrar, recordar, mover, mensaje…) que espera la aprobación de la profesional. Vence a los 10 minutos. |
| **Aprobar** | El toque de la profesional que autoriza un plan, completo o en parte. |
| **Worker** | Proceso de fondo que ejecuta lo aprobado: crea cobros, manda mensajes, verifica pagos y manda avisos. |
| **Tu equipo** | Personajes con los que la app presenta el trabajo (En Corto, La Agenda, El Recordatorio, Memoria, Quién es quién, El Banco). Por dentro es un solo asistente. |
| **Memoria** | Los datos que la profesional aprobó que el asistente recuerde; se olvidan con **Olvidar**. |
| **Conexiones** | Con qué trabaja el asistente: Google Calendar, la cuenta bancaria (vía pey) y WhatsApp hacia los pacientes. |
| **Alma** | *Propuesto, en PR:* cómo trabaja y habla el equipo (voz, tú o usted, presentación y reglas propias). Solo cambia la redacción y las propuestas, nunca la aprobación ni la verificación. |
| **Ventana de 24 h** | Regla de WhatsApp: si el paciente escribió en las últimas 24 horas se le pueden mandar mensajes libres; si no, solo plantillas. |
| **Plantilla** | Mensaje pre-aprobado por WhatsApp para escribirle a alguien fuera de la ventana de 24 h. |
| **Mensaje libre** | Mensaje que no es plantilla; solo se puede mandar con la ventana de 24 h abierta. |
| **Consentimiento** | El permiso del paciente para recibir cobros y recordatorios por WhatsApp. |
| **BAJA** | Lo que escribe el paciente para no recibir más mensajes de ningún consultorio. |
| **CLABE** | Número de 18 dígitos de la cuenta bancaria donde la profesional recibe el dinero. |
| **CoDi** | Cobro Digital del Banco de México: cobros que el paciente paga desde la app de su banco. |
| **Push CoDi** | El cobro llega como notificación al celular del paciente. |
| **QR CoDi** | Un código que el paciente escanea con su app del banco. |
| **pey** | Proveedor que registra la CLABE para CoDi, crea los cobros y avisa cuando se pagan. |
| **Kapso** | Plataforma que conecta con WhatsApp Business. |
| **CEP** | Comprobante Electrónico de Pago de Banxico, para transferencias entre bancos. |
| **Agente** | IA que puede consultar herramientas y decidir qué hacer, no solo contestar. |
| **Agent loop** | El ciclo pensar → consultar → pensar → responder del asistente. |
| **MCP** | Model Context Protocol: estándar abierto para conectar agentes de IA con servicios (aquí, Google Calendar). |
| **Webhook** | Aviso automático que un servicio le manda a otro (por ejemplo, «se pagó»). |
| **Firma digital** | Sello que prueba que un aviso viene de quien dice venir. |
| **Operadora** | La profesional (o su asistente humana) que maneja el consultorio desde la app o el dashboard. |

← [Volver al índice](../README.md)
