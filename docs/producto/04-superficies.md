# 4 · Qué pasa en cada superficie

> **En una frase:** la profesional usa la app o la web, las dos empiezan en el chat con su equipo; el paciente solo usa WhatsApp.

## App móvil y web (la profesional)

Las dos dicen lo mismo y hablan con el mismo servidor. Abren en el **chat**. La web está en `https://api.en-corto.com/app/` y la app de Android se descarga de [aquí](https://github.com/JustCarlos30/en-corto-mobile/releases/latest/download/en-corto.apk). Se entra con cualquier cuenta de Google. Las palabras siguen el giro del negocio: paciente y consulta en un consultorio, alumno y clase en clases, cliente y servicio a domicilio, cliente y cita en lo demás.

| Pantalla | Qué hay |
| --- | --- |
| **Chat** | La conversación con su equipo. Las propuestas aparecen ahí mismo para aprobarlas. Atajos: «Por aprobar», «Cobra mis citas de hoy», «Agenda de hoy», «Recuérdale a quien no ha pagado», «Pacientes» |
| **Feed** | Lo que pasó: pagos confirmados, mensajes de pacientes, cambios de cita |
| **Finanzas** | Cuánto ya confirmó el banco: «Van X de N» |
| **Conectores** | Su cuenta bancaria para CoDi, su Google Calendar y WhatsApp para sus pacientes. Gmail y Google Drive aparecen como «Próximamente» |
| **Apariencia** | Tema oscuro, claro o el del sistema |
| **Creación de contenido** | Próximamente. Todavía no hace nada |
| **Más** | Por aprobar, Agenda, Pacientes, Cobros y Pagos, Avisos, Lo que ha hecho tu equipo, Quién es quién, El alma de tu equipo, Ajustes |

Diferencias pequeñas: en el celular la barra de abajo muestra Chat, Feed y Finanzas, y lo demás está en el menú de la izquierda (☰); la web tiene además un formulario **Nuevo** (cobrar, nueva cita, recordatorio, mensaje). En el celular, «¡Ya cayó!» aparece a pantalla completa y como notificación.

> Las notificaciones al celular están programadas, pero la app 1.0.0 se compiló sin las cuentas de Expo y Firebase que necesitan: **sin verificar** en un teléfono. Ver [estado](../estado/README.md).

## WhatsApp (el paciente)

| Mensaje | Qué puede hacer el paciente |
| --- | --- |
| Su cita y su cobro | Confirmar y apartar, o pedir cambio |
| Elegir monto | Anticipo o total |
| Ayuda con CoDi | Ver cómo activarlo en su banco |
| Cómo pagar | Notificación a su celular o código QR |
| Comprobante | Lo recibe cuando el banco confirma |
| Recordatorio un día antes | «Ahí estaré» o «Necesito cambiar» |
| Cita de hoy sin confirmar | Un solo recordatorio, si la profesional activó el aviso |
| Su cobro CoDi venció | Pedir otro código, pagar después o cambiar la cita |
| Reagendar | Elegir uno de hasta 3 horarios libres |
| BAJA | Dejar de recibir mensajes |

WhatsApp tiene una regla: si el paciente no ha escrito en las últimas 24 horas, solo se le pueden mandar mensajes con formato aprobado (plantillas). Por eso la invitación y los recordatorios usan plantillas, y lo demás sale cuando el paciente ya contestó.

**A la profesional no se le atiende por WhatsApp.** Si le escribe al número del bot, recibe una sola vez un mensaje con el enlace a la app.

Siguiente: [confianza y seguridad →](05-confianza.md)
