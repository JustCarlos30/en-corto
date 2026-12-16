# Guion de la demo

> **En una frase:** en 3 minutos se ve un cobro CoDi completo: Mariana pide cobrar su agenda, aprueba, su paciente paga desde su banco y, solo cuando el banco confirma, la cita queda apartada y llega «¡Ya cayó!».

*Mariana, sus pacientes y los montos son ficticios.*

> **Antes de grabar:** las reglas piden el flujo completo de un cobro CoDi generado por el proyecto, del mensaje de cobro a la reacción al resultado. La web (`https://api.en-corto.com/app/`) y la app de Android ya están en producción, pero no hay registro de un pago real verificado ([estado](../estado/README.md)). Si algo se graba con el **simulador** de la web o el **modo demo** de la app, se dice en pantalla. Nunca se presenta un pago simulado como real.

## Guion (3 minutos)

Empieza por el resultado y luego rebobina. El cobro CoDi ocupa el centro del video; el equipo se ve trabajando, no se explica.

| Tiempo | Qué se ve | Qué se dice |
| --- | --- | --- |
| 0:00–0:15 | Mariana atiende a un paciente. En su celular aparece **«¡Ya cayó!»** y «Van 3 de 12» | «Mariana está en consulta. Sus otras citas se están cobrando con CoDi, y el banco ya confirmó tres.» |
| 0:15–0:30 | Rebobina: un chat lleno de «ya te pagué» y capturas | «Antes cobraba así: mandaba su CLABE y le creía a una captura. CoDi ya cobra a quien tienes enfrente. En Corto cobra a quienes no.» |
| 0:30–1:00 | App: escribe «Cobra mis citas de hoy». La propuesta aparece en el chat; cada paso lo firma quien lo hizo (La Agenda, Quién es quién, En Corto). Toca **Aprobar todo** | «Su equipo arma un cobro CoDi por cita. Nada sale sin su sí.» |
| 1:00–1:45 | Teléfono del paciente: cita en WhatsApp → anticipo o total → notificación CoDi → paga en la app de su banco | «El paciente no instala nada: elige y paga con CoDi desde su banco. El dinero va directo a la cuenta de Mariana.» |
| 1:45–2:15 | App de Mariana: **«¡Ya cayó!»**, la cita pasa a apartada, el contador sube. Luego llega una captura de «ya pagué» de otro paciente y no cambia nada | «Solo cuenta cuando pey avisa con firma **y** confirmamos que está pagado. Una captura nunca cuenta.» |
| 2:15–2:40 | La propuesta de recordatorio: solo los que faltan. Mariana aprueba | «El Recordatorio le escribe solo a quien falta. Nunca a quien ya pagó.» |
| 2:40–3:00 | Finanzas: «Van 11 de 12». Cierre con el equipo en pantalla | «Una agenda completa cobrada con CoDi. El pago apartó cada cita. **En Corto.**» |

Los números del cierre son los de la corrida real: si cayeron 2 de 3, se dice «2 de 3».

## Checklist

- [ ] Decidir dónde corre: producción (web en `/app/` o la APK de Android), o simulador / modo demo (dicho en pantalla).
- [ ] Cuenta de Google de «Mariana» con acceso.
- [ ] Cuenta bancaria registrada y Google Calendar conectado en Conectores.
- [x] Plantillas de WhatsApp aprobadas por Meta y configuradas (`confirmacion_cita`, `cita_apartado`, `recordatorio_cita`, `recordatorio_confirmacion`, `pago_confirmado`).
- [ ] Teléfono del «paciente» con CoDi activo y consentimiento registrado.
- [ ] Para un pago real: cuenta CoDi productiva y un cobro pequeño consentido.
- [ ] Personas y montos marcados como ficticios.

## Ensayo sin dinero

- **Simulador de la web:** `pnpm dev` en el repo del dashboard sin `VITE_API_URL`. «Entrar con Google» entra a una cuenta de ejemplo con 12 citas; el «banco» confirma un pago pendiente cada 12 segundos.
- **Modo demo de la app:** sin `EXPO_PUBLIC_API_URL`, la app usa una API de ejemplo dentro del teléfono y muestra un aviso de demo.
- **Sistema completo con simuladores:** `pnpm e2e --all` en este repo. No manda mensajes ni mueve dinero.

Sirven para ensayar, **no** como prueba de un pago real.

## Preguntas que pueden hacer los jueces

**¿Qué tiene de nuevo, si CoDi ya existe?**
CoDi se usa para cobrar a quien está enfrente. En Corto lo usa para cobrar una agenda completa, a distancia y cita por cita, y hace que el pago confirmado aparte la cita.

**¿No es un cobro masivo?**
No. Cada cobro es de una cita que el paciente ya tiene, sale solo con el «sí» de la profesional y solo a quien dio permiso. Si el paciente escribe BAJA, no recibe nada más.

**¿Quién recibe el dinero?**
La profesional, en su CLABE. En Corto no guarda ni procesa el dinero.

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
