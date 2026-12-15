# 1 · Qué es En Corto

> **En una frase:** En Corto le da a la profesional una app y un dashboard para organizar y cobrar sus citas, le habla al paciente por WhatsApp para que pague con CoDi, y avisa «¡Ya cayó!» **solo cuando el banco confirma** que el dinero llegó.

## El problema

Una profesional independiente (nutrióloga, psicóloga, fisioterapeuta…) agenda, recuerda citas y cobra a mano. Cobrar es un desorden:

- Manda su CLABE a cada paciente, uno por uno.
- El paciente responde «ya te pagué» con una captura de pantalla… que puede ser falsa o de otra transferencia.
- Ella tiene que abrir su banco para revisar quién pagó y quién no.
- Los que no llegan a la cita no pagaron nada: el hueco en la agenda es dinero perdido.

## La solución

Cada quien usa lo que le toca:

- **La profesional** trabaja en la **app móvil** o en el **dashboard web**. Ahí platica con su asistente, aprueba lo que propone, crea y cobra citas y ve en vivo quién pagó.
- **El paciente** no instala nada ni inicia sesión: todo le llega por **WhatsApp**, con botones para apartar la cita, pagar con CoDi, confirmar que va o pedir un cambio.

```mermaid
flowchart LR
    accTitle: Lo que hace En Corto en cuatro pasos
    accDescr: La profesional pide y aprueba en la app, el paciente recibe el cobro por WhatsApp y paga desde su banco con CoDi, y En Corto avisa solo cuando el banco confirma.
    A["👩‍⚕️ La profesional, en la app<br/>«Cóbrale a Valeria su consulta de mañana»"] --> B["👍 Aprueba el plan<br/>con un toque"]
    B --> C["📱 El paciente, por WhatsApp<br/>recibe el cobro CoDi y paga<br/>desde la app de su banco"]
    C --> D["🏦 El servidor verifica con el banco"]
    D --> E["✅ «¡Ya cayó!»<br/>en la app y como aviso"]
```

1. **La profesional pide** en el chat de la app o del dashboard: «¿quién me debe?», «cóbrales a los de hoy». También puede llenar un formulario (cobrar, nueva cita, recordatorio, asistencia, reagendar, mensaje).
2. **El asistente propone un plan**: «Cobrar $200 de anticipo a Valeria para su cita del jueves 17:00».
3. **Ella aprueba** con un toque en **Aprobar** (todo o algunos pasos) o rechaza. Nada se cobra ni se envía sin su aprobación.
4. **El worker ejecuta** el plan aprobado: crea el cobro y le escribe al paciente por WhatsApp.
5. **El paciente elige** entre botones: anticipo o total, cobro al celular o código QR. Si no conoce CoDi, el bot le enseña a activarlo.
6. **El servidor verifica** el pago con el proveedor y la profesional recibe **«¡Ya cayó!»** en la pantalla y como aviso en su celular.

*(Valeria, los montos y los horarios son ejemplos ficticios.)*

## Qué lo hace diferente

| Lo de siempre | En Corto |
| --- | --- |
| «Ya te pagué» + captura de pantalla | El pago cuenta **solo** si el banco lo confirma. Una captura nunca basta. |
| Pasar la CLABE a mano | Cobro CoDi directo al celular del paciente, o QR, hacia la cuenta que ella registró. |
| Una agenda, un banco y un chat separados | Una app y un dashboard con la agenda del día, los cobros y quién pagó, en vivo. |
| Un bot que decide solo | El asistente **propone**, la profesional **aprueba**, el worker **ejecuta** y el servidor **verifica**. |
| Cada paciente desde cero | El asistente recuerda lo que ella le pide recordar («el anticipo siempre es de $200»). |

## Quién lo usa

```mermaid
flowchart TB
    accTitle: Las tres personas de En Corto y su canal
    accDescr: La profesional usa la app y el dashboard; el paciente usa WhatsApp; el banco confirma el dinero a través de pey. En Corto está en medio.
    P["👩‍⚕️ Profesional<br/>(la operadora)<br/>pide, aprueba, recibe «¡Ya cayó!»"]
    E(("En Corto"))
    C["🧑 Paciente<br/>aparta, paga, confirma o reagenda"]
    B["🏦 Banco / CoDi<br/>confirma el dinero"]
    P <-->|App móvil y dashboard| E
    C <-->|WhatsApp| E
    E <-->|pey, la red CoDi| B
```

- **Mariana, la profesional** (persona de demo, ficticia): nutrióloga con una lista de citas del día. Ver su recorrido en la [vista Archify de Mariana](../archify/mariana.html).
- **El paciente**: recibe la invitación, los recordatorios y el cobro por WhatsApp, y paga desde su propio banco. Nunca inicia sesión.
- **El banco** (vía CoDi, la plataforma de cobros digitales del Banco de México): es el único que dice si el dinero llegó.

## Su equipo (lo que ve en la app)

En la app y en el dashboard, la profesional ve a «su equipo»: **En Corto** (habla con ella y arma el plan), **La Agenda** (mueve citas y agenda eventos), **El Recordatorio** (recordatorios), **Memoria** (lo que pidió recordar), **Quién es quién** (pacientes y datos que faltan) y **El Banco** (confirma pagos con el banco; no es inteligencia artificial).

Son **personajes de presentación**: por dentro hay **un solo asistente con herramientas**, y la app le pone a cada paso del plan el nombre del personaje que le toca. Más en [cómo piensa el asistente](03-asistente.md).

El asistente se entiende en tres piezas:

| Pieza | Qué es | Estado |
| --- | --- | --- |
| **Memoria** | Lo que recuerda: los datos que ella aprobó («el anticipo siempre es de $200») | **Implementado, apagado en producción** |
| **Conexiones** | Con qué trabaja: su Google Calendar, su cuenta bancaria (vía pey) y WhatsApp hacia sus pacientes | **Implementado, apagado en producción** |
| **Alma** | Cómo trabaja y habla su equipo: voz (cercana, formal o directa), tú o usted, una presentación corta y reglas propias | **Propuesto (en PR, sin integrar)** |

El alma solo cambia cómo se redactan y proponen las cosas; no cambia la aprobación, la verificación de pagos, el consentimiento, la ventana de 24 h ni las plantillas fijas de WhatsApp.

## Qué hay hoy y qué falta

| | Estado |
| --- | --- |
| App móvil y dashboard web (alta, acceso con código, chat, planes, cobros, pacientes, memoria, avisos) | **Implementado, apagado en producción.** Probado con simuladores y E2E; producción corre con `API_V1=off` y hoy no funcionan ahí |
| Cuenta bancaria (CLABE) registrada en pey para CoDi | **Implementado, apagado en producción** |
| Google Calendar conectado desde la app o el dashboard | **Implementado, apagado en producción** |
| Recorrido del paciente por WhatsApp (apartar, pagar, recordar, reagendar) | **Implementado** y probado con simuladores |
| Cobro CoDi por push o QR y verificación doble del pago | **Propuesto (sin verificar con dinero real)**: programado y probado con simuladores |
| «Alma» del equipo (voz, trato, presentación y reglas) | **Propuesto (en PR, sin integrar)** |
| **Primer pago real verificado de punta a punta** | Pendiente: todavía no existe |

Producción todavía sirve el camino anterior de la operadora mientras se retira ([En retiro](../tecnico/deuda-arquitectura.md#en-retiro)); esta guía no lo describe.

Siguiente: [cómo funciona, paso a paso →](02-como-funciona.md)
