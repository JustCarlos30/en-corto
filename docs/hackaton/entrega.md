# Texto de la entrega

> **En una frase:** la descripción para el portal del hackatón, lista para pegar. Máximo 500 palabras; explica cómo se usa la API de pey. Sigue el orden de [marca](../marca.md): primero el cobro con CoDi.

*Antes de pegarla: si el estado cambió (primer pago real, demo desplegada), se revisa contra [estado](../estado/README.md). No afirma nada que no esté ahí.*

## Nombre

**En Corto**

## Descripción

**En Corto es una nueva forma de cobrar con CoDi: le cobra a toda tu agenda y el pago aparta la cita.**

CoDi ya resuelve el cobro a quien tienes enfrente: enseñas un QR y te pagan. Quien trabaja por cita tiene otro problema. Mariana, nutrióloga, tiene 12 citas de $550 hoy. Mientras atiende a un paciente, los otros 11 no están enfrente y siguen sin pagar. Hoy les manda su CLABE por WhatsApp y le cree a una captura de «ya te pagué».

Con En Corto, Mariana escribe en su app: «Cobra mis citas de hoy». Su equipo de agentes lee la agenda, averigua quién es cada paciente y le propone un cobro CoDi por cita. Nada sale sin su «sí». Al aprobar, cada paciente recibe su cita por WhatsApp, elige anticipo o total y paga con CoDi desde la app de su banco, por notificación o por QR, sin instalar nada. A quien nunca ha usado CoDi, ahí mismo se le enseña a activarlo. Cuando el banco confirma, la cita queda apartada, el paciente recibe su comprobante y a Mariana le llega «¡Ya cayó!». Después, el recordatorio le escribe solo a quien falta.

**Cómo usa la API de pey**

- **Cuenta de la profesional:** `POST /bank-account` registra su CLABE para CoDi. El dinero va de la cuenta del paciente a la de ella; En Corto no guarda ni procesa dinero.
- **Cobro:** `POST /codi/pn` manda el cobro CoDi al celular del paciente; `POST /codi/qr` lo genera como código. Un cobro por cita, solo después de la aprobación.
- **Resultado:** el webhook firmado (`codi.pn.payment_received` o `codi.qr.payment_received`) se valida con su firma y su hora. Luego En Corto consulta `GET /transaction/{id}` y solo con `PAID` y el mismo cobro, monto y tipo da el pago por bueno.
- **Reacción:** el pago confirmado aparta la cita, manda el comprobante, sube el contador («Van 11 de 12») y avisa «¡Ya cayó!». Una captura, un «ya pagué» o un botón nunca cuentan.

**Lo que lo hace distinto**

- **Cobra una agenda, no a una persona.** CoDi a distancia, cita por cita, con una sola frase de la profesional.
- **El pago mueve algo.** No solo avisa: aparta la cita.
- **El equipo se ve trabajar.** La Agenda, Quién es quién, En Corto, El Recordatorio, Memoria y El Banco firman cada paso en el chat. El Banco no es IA: es la regla que solo cuenta lo que el banco confirma.
- **La IA propone, ella decide.** El modelo solo lee y propone; otro proceso ejecuta lo aprobado, y el que atiende la app no tiene permiso de escribir cobros.

**Reglas que cuida**

Cada cobro corresponde a una cita que el paciente ya tiene y sale solo a quien dio permiso; BAJA lo detiene todo. No hay cobros en masa ni dinero de terceros en cuentas de En Corto.

Mariana y sus montos son un ejemplo ficticio.

## Qué falta en esta página

- Declaración de componentes previos y de terceros.
- Instrucciones de prueba (máximo 1,000 palabras). Direcciones de la demo: web en `https://api.en-corto.com/app/` y [APK de Android](https://github.com/JustCarlos30/en-corto-mobile/releases/latest/download/en-corto.apk); se entra con cualquier cuenta de Google, sin credenciales de prueba.

← [Hackatón](README.md)
