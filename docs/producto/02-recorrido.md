# 2 · El recorrido de una cita y un cobro

> **En una frase:** la profesional pide cobrar, su equipo propone un cobro CoDi por cita, ella aprueba, el paciente paga desde la app de su banco y, cuando el banco confirma, la cita queda apartada y a ella le llega «¡Ya cayó!».

*Mariana (nutrióloga), Valeria (paciente), los montos y los horarios son ejemplos ficticios.*

## El recorrido completo

```mermaid
sequenceDiagram
    accTitle: Una cita y un cobro, de punta a punta
    accDescr: Mariana pide en la app, su equipo propone, ella aprueba, Valeria recibe la cita y el cobro por WhatsApp, paga con CoDi y, cuando el banco confirma, Mariana recibe «¡Ya cayó!».
    actor M as Mariana (app o web)
    participant E as Su equipo
    actor V as Valeria (WhatsApp)
    participant B as Banco (CoDi)
    M->>E: «Cóbrale a Valeria el anticipo de su cita del jueves»
    E-->>M: Propuesta por aprobar: $200 · jueves 17:00
    M->>E: Aprobar
    E->>V: Tu cita es el jueves 17:00. ¿Confirmas?
    V->>E: Sí, confirmo · por notificación
    E->>V: Cobro CoDi a su celular
    V->>B: Paga desde la app de su banco
    B-->>E: Pago confirmado
    E-->>M: «¡Ya cayó!» · Van 3 de 12
    E-->>V: Pago recibido, tu cita quedó apartada
```

## Paso a paso

### Lo que hace la profesional

1. **Pide.** En el chat escribe como habla: «cobra mis citas de hoy», «¿quién me debe?». También hay formularios (cobrar, nueva cita, recordatorio, mensaje).
2. **Revisa la propuesta.** Su equipo busca a la paciente, mira la agenda y lo que le pidió recordar. Le deja una propuesta **por aprobar** con todos los datos.
3. **Dice «sí» o «no».** Puede aprobar todo, solo algunos pasos o rechazar. Si no decide, la propuesta vence sola.
4. **Ve el avance en vivo.** Cada cobro tiene su estado. Cuando el banco confirma, le llega «¡Ya cayó!» y el contador sube: «Van 3 de 12».

### Lo que vive el paciente (WhatsApp)

1. Le llega su cita con dos botones: **Sí, confirmo** o **Necesito cambiar**. Si la cita es hoy, el mensaje dice la hora; si es otro día, la fecha y el monto.
2. Si hay anticipo, elige **anticipo** o **total**.
3. Si no tiene CoDi, le explican cómo activarlo en su banco. Es una sola vez.
4. Elige cómo pagar: **notificación a su celular** o **código QR**.
5. Paga desde la app de su banco.
6. Cuando el banco confirma, recibe su comprobante.
7. Un día antes, recibe un recordatorio: **Ahí estaré** o **Necesito cambiar**.

El paciente solo elige entre opciones que fijó la profesional. Nunca escribe montos.

### Cambiar de horario

1. El paciente toca **Necesito cambiar**.
2. Si la profesional conectó su Google Calendar, le ofrecen hasta 3 horarios libres.
3. A la profesional le llega una propuesta «Mover cita». Solo con su «sí» se mueve.
4. Sin calendario conectado, a ella le llega un aviso para que decida.

### Darse de baja

Si el paciente escribe **BAJA**, deja de recibir mensajes. Sin su permiso, no se le cobra ni se le recuerda nada.

## Qué cuenta como pagado

| Llega esto | ¿Cuenta? |
| --- | --- |
| «Ya te pagué» o una captura de pantalla | No |
| Un «Confirmo» o «Ahí estaré» | No: es una respuesta, no un pago |
| El aviso del proveedor de pagos **y** una consulta que confirma el mismo cobro, monto y tipo | Sí: entonces sale «¡Ya cayó!» |

La versión técnica de esta regla: [el cobro, de la propuesta a «¡Ya cayó!»](../arquitectura/cobro.md).

> **Estado:** este recorrido está programado y probado con simuladores. **Todavía no hay un pago real verificado** con dinero de verdad. Ver [estado](../estado/README.md).

Siguiente: [el equipo →](03-equipo.md)
