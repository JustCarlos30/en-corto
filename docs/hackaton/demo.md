# Guion de la demo

> **En una frase:** en 3 minutos, Mariana le pide a su equipo que cobre, aprueba la propuesta, su paciente paga con CoDi por WhatsApp y le llega «¡Ya cayó!» solo cuando el banco confirma.

*Mariana, sus pacientes y los montos son ficticios.*

> **Antes de grabar:** no hay evidencia de que el código nuevo esté desplegado en producción ni de un pago real ([estado](../estado/README.md)). Si se graba con el **simulador** de la web o el **modo demo** de la app, se dice en pantalla. Nunca se presenta un pago simulado como real.

## Guion (3 minutos)

| Tiempo | Qué se ve | Qué se dice |
| --- | --- | --- |
| 0:00–0:20 | Un chat lleno de «ya te pagué» y capturas | «Mariana cobra sus consultas a mano: manda su CLABE y le cree a una captura.» |
| 0:20–0:40 | Web o app: «Entrar con Google» → el **Chat** con su equipo | «Con En Corto, Mariana le habla a su equipo como a una asistente.» |
| 0:40–1:05 | Escribe «Cobra mis citas de hoy». Aparece la propuesta en el chat, firmada por En Corto; toca **Aprobar todo** | «Su equipo propone. Nada que toque a un paciente o a un cobro sale sin su sí.» |
| 1:05–1:45 | Teléfono del paciente en WhatsApp: cita → anticipo → «¿tienes CoDi?» → notificación → paga en su banco | «El paciente no instala nada: elige botones y paga desde su banco con CoDi.» |
| 1:45–2:15 | En la app de Mariana, **«¡Ya cayó!»** y «Van 4 de 12» en Finanzas | «Solo llega cuando pey avisa con firma **y** confirmamos que está pagado. Una captura nunca cuenta.» |
| 2:15–2:35 | El paciente toca «Necesito cambiar»; a Mariana le llega «Mover cita» por aprobar | «Reagendar también pasa por ella.» |
| 2:35–3:00 | El equipo (En Corto, La Agenda, El Recordatorio, Memoria, Quién es quién, El Banco) y el alma | «Su equipo propone, ella aprueba, el banco confirma. **En Corto.**» |

## Checklist

- [ ] Decidir dónde corre: producción con el código nuevo y la API v1 encendida, o simulador / modo demo (dicho en pantalla).
- [ ] Cuenta de Google de «Mariana» con acceso.
- [ ] Cuenta bancaria registrada y Google Calendar conectado en Conectores.
- [ ] Plantillas de WhatsApp del paciente aprobadas (cita y recordatorio).
- [ ] Teléfono del «paciente» con CoDi activo y consentimiento registrado.
- [ ] Para un pago real: cuenta CoDi productiva y un cobro pequeño consentido.
- [ ] Personas y montos marcados como ficticios.

## Ensayo sin dinero

- **Simulador de la web:** `pnpm dev` en el repo del dashboard sin `VITE_API_URL`. «Entrar con Google» entra a una cuenta de ejemplo con 12 citas; el «banco» confirma un pago pendiente cada 12 segundos.
- **Modo demo de la app:** sin `EXPO_PUBLIC_API_URL`, la app usa una API de ejemplo dentro del teléfono y muestra un aviso de demo.
- **Sistema completo con simuladores:** `pnpm e2e --all` en este repo. No manda mensajes ni mueve dinero.

Sirven para ensayar, **no** como prueba de un pago real.

## Preguntas que pueden hacer los jueces

**¿Qué pasa si el paciente manda una captura falsa?**
No cuenta. Solo cuenta el aviso firmado de pey más nuestra consulta que lo confirma como pagado.

**¿La IA puede cobrar sola?**
No. Solo lee y propone. Cobrar, enviar y agendar son pasos que la profesional aprueba y ejecuta otro proceso. El proceso que atiende la app ni siquiera tiene permiso de escribir cobros.

**¿Son varios agentes?**
Son personajes con trabajos distintos. Por dentro hay un asistente con herramientas, y cada paso de su propuesta lo presenta el personaje que le toca. El Banco no es IA: es la regla de verificación. Ver [el equipo](../producto/03-equipo.md).

**¿Por qué la profesional usa una app y el paciente WhatsApp?**
Ella necesita ver su día, aprobar y saber quién pagó; el paciente solo necesita apartar y pagar, sin instalar nada.

**¿Y si el paciente no tiene CoDi?**
El bot le explica cómo activarlo en su banco; es una sola vez.

**¿Qué datos guardan?**
Lo mínimo. La conversación se borra a los 90 días y la memoria se puede borrar dato por dato. Ver [confianza](../producto/05-confianza.md).

**¿Qué está probado en real?**
Todo está probado con simuladores. Todavía no hay un pago real verificado. Ver [estado](../estado/README.md).

## Glosario

| Palabra | Qué significa |
| --- | --- |
| **CoDi** | Cobro Digital del Banco de México: cobros que el paciente paga desde la app de su banco |
| **Push CoDi / QR CoDi** | El cobro llega como notificación al celular del paciente, o como un código para escanear |
| **pey** | Proveedor que registra la cuenta para CoDi, crea los cobros y avisa cuando se pagan |
| **Kapso** | Plataforma que conecta con WhatsApp Business |
| **CLABE** | Número de 18 dígitos de la cuenta bancaria |
| **Plantilla** | Mensaje de WhatsApp preaprobado, para escribirle a alguien que no ha escrito en 24 horas |
| **Ventana de 24 h** | Si el paciente escribió en las últimas 24 horas, se le pueden mandar mensajes libres |
| **BAJA** | Lo que escribe el paciente para no recibir más mensajes |
| **Por aprobar** | Lo que el equipo propone y espera el «sí» de la profesional |
| **Worker** | Proceso de fondo que ejecuta solo lo aprobado |
| **Webhook** | Aviso automático que un servicio le manda a otro («se pagó») |
| **Firma digital** | Sello que prueba que un aviso viene de quien dice venir |
| **API v1** | La puerta por la que la app y la web hablan con el servidor |
| **Alma del equipo** | Cómo habla el equipo: voz, tú o usted, presentación y reglas |

← [Hackatón](README.md)
