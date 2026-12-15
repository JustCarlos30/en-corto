# 5 · Lo que nunca hace: confianza y seguridad

> **En una frase:** el equipo propone y ella decide; el dinero solo cuenta cuando el banco lo confirma; y los datos de sus pacientes no salen de su consultorio.

## Lo que En Corto nunca hace

1. **Nunca cobra ni le escribe a un paciente sin su «sí».** Todo lo que toca a un paciente o a un cobro pasa por «Por aprobar».
2. **Nunca da por pagado algo que el banco no confirmó.** Ni una captura, ni un «ya te pagué», ni un botón.
3. **Nunca le escribe a quien no dio permiso** o escribió BAJA.
4. **Nunca guarda en su memoria algo que ella no aprobó.** Y ella puede borrar cualquier recuerdo.
5. **Nunca mezcla consultorios.** Cada profesional ve solo sus pacientes, su agenda y sus cobros.
6. **Nunca guarda el dinero.** El pago va de la cuenta del paciente a la cuenta de ella por CoDi.
7. **Nunca pide contraseña nueva.** Se entra con Google.

## Por qué se puede confiar en el «¡Ya cayó!»

```mermaid
flowchart LR
    accTitle: Dos comprobaciones antes de «¡Ya cayó!»
    accDescr: El proveedor de pagos avisa con firma; En Corto vuelve a preguntar si está pagado; solo si las dos cosas coinciden sale «¡Ya cayó!». Una captura nunca entra.
    A["El proveedor avisa:<br/>«se pagó» (con firma)"] --> C{"¿Las dos coinciden?<br/>mismo cobro, monto y tipo"}
    B["En Corto pregunta:<br/>«¿está pagado?»"] --> C
    C -->|Sí| Y["✅ «¡Ya cayó!»"]
    C -->|No| R["Queda en revisión"]
    S["📸 Captura"] -.-x|nunca cuenta| C
```

## La inteligencia artificial, con límites

- Solo **lee** (agenda, pacientes, cobros, memoria) y **propone**. No puede cobrar, enviar ni agendar por su cuenta.
- Lo que hace el trabajo es otro proceso (el «worker») y solo ejecuta lo que ella aprobó.
- El proceso que atiende la app ni siquiera tiene permiso de escribir cobros en la base de datos.
- El texto que lee de afuera (por ejemplo, el título de un evento del calendario) se trata como dato, no como orden.

## Qué guarda y cuánto tiempo

| Dato | Para qué | Cuánto dura |
| --- | --- | --- |
| Lo que ella pidió recordar (memoria) | Que su equipo no le pregunte dos veces | Hasta que ella lo olvida |
| Conversación con su equipo | Verla en el chat | 90 días |
| Contexto del asistente | Seguir el hilo | 30 minutos |
| Pacientes, citas y cobros | Cobrar y saber quién pagó | Mientras el consultorio esté activo (política de borrado pendiente) |
| Permiso de Google Calendar | Leer y agendar | Hasta desconectarlo; se guarda cifrado |

Nunca se guardan contraseñas, llaves de sesión en claro ni capturas de pantalla como prueba de pago. Los plazos de la conversación (90 días) y del contexto (30 minutos) salen del código del backend; el detalle técnico está en [datos](../arquitectura/datos.md) y en [SECURITY.md](../../SECURITY.md).

## Lo que todavía falta, dicho claro

- No hay todavía un pago real verificado.
- Falta una política de borrado de pacientes y cobros.
- Falta ensayar la restauración de respaldos.

Siguiente: [cómo sería como negocio →](06-negocio.md)
