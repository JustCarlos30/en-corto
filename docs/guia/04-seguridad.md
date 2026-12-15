# 4 · Seguridad y datos

> **En una frase:** el dinero se verifica, no se cree; cada orden de la app lleva una sesión, cada aviso de afuera se comprueba con su firma, el servidor web no puede escribir cobros, y guardamos lo mínimo por el menor tiempo posible.

## Las capas de protección

Una petición que llega de Internet pasa por varias puertas antes de tocar algo importante:

```mermaid
flowchart TD
    accTitle: Capas de seguridad de En Corto
    accDescr: Cada petición pasa por el firewall, la firma o la sesión, la aprobación humana y la doble verificación antes de afectar dinero o datos; el servidor web no puede escribir cobros y la base de datos está cifrada y aislada.
    I["🌐 Internet"] --> L1["1 · Firewall (AWS WAF)<br/>limita intentos y tamaño"]
    L1 --> L2["2 · Firma digital<br/>¿el aviso viene de verdad<br/>de WhatsApp o de pey?"]
    L1 --> L3["3 · Sesión de la app<br/>¿llave vigente de esta profesional?"]
    L2 & L3 --> L4["4 · Aprobación humana<br/>nada se cobra ni se envía sin «Aprobar»"]
    L4 --> L5["5 · Doble verificación del pago<br/>aviso firmado + consulta directa"]
    L5 --> DB[("🔒 Base de datos<br/>cifrada, separada por consultorio,<br/>permisos mínimos por servicio")]
```

### 1. Firewall
Antes de llegar al servidor, el firewall de AWS limita cuántas veces se puede intentar y el tamaño de los mensajes. Además, el servidor pone topes propios: pedir código, verificarlo, renovar la sesión, escribir en el chat y proponer planes tienen su límite por número o por red.

### 2. Firma digital en todo lo que llega de afuera
WhatsApp (vía Kapso) y el proveedor de pagos (pey) **firman** cada aviso. Si la firma no cuadra o el aviso es viejo, se rechaza. Nadie puede fingir ser WhatsApp ni inventar un pago.

### 3. Identidad sin contraseñas
- **Tu número es tu cuenta.** En la app y el dashboard entras con tu número y un **código de 6 dígitos** que llega por una plantilla de WhatsApp: vence en 5 minutos, aguanta 5 intentos y pedir otro invalida el anterior. Solo se guarda una huella del código, nunca el código.
- **Dos llaves:** una corta (15 minutos) para cada petición y una de renovación (30 días) que **sirve una sola vez**: cada renovación entrega una nueva. Si alguien intenta usar una llave vieja, se cierran todas las sesiones de ese inicio y hay que pedir otro código.
- La base de datos guarda solo la **huella** de cada llave, no la llave.
- Puedes **ver y cerrar** tus sesiones abiertas desde **Ajustes → Sesiones**.
- Una sesión de alta (número verificado sin cuenta) solo sirve para terminar el alta; no puede operar.
- Cada consultorio ve **solo sus datos**; una cuenta nunca ve pacientes, agenda ni conexiones de otra.
- **Conectar Google Calendar** usa un enlace de un uso (10 minutos) atado a tu sesión, y la conexión se termina desde esa misma sesión. Un enlace interceptado no basta.
- El paciente **nunca inicia sesión** ni tiene permisos de operadora: solo responde con botones en WhatsApp.

Vista paso a paso: [secuencia de acceso](../archify/acceso.html).

### 4. Aprobación humana
El asistente o un formulario proponen; la profesional aprueba con un toque en **Aprobar**. Los planes vencen a los 10 minutos. Aprobar no ejecuta nada en el servidor web: deja los pasos en cola y los ejecuta el **worker**.

**El servidor web no puede escribir cobros.** Su usuario en la base de datos no tiene permiso para crear ni cambiar cobros (una prueba automática lo exige). Cancelar un cobro deja un pedido que atiende el worker. Los avisos al celular y los eventos en vivo no llevan teléfonos de pacientes ni CLABE: solo identificadores y estados.

### 5. El dinero se verifica dos veces
Ver [«¡Ya cayó!»](02-como-funciona.md#e-ya-cayó-cómo-se-confirma-el-dinero). Una captura de pantalla, un botón o la IA **nunca** marcan un pago como recibido.

## La IA, bajo control

```mermaid
flowchart LR
    accTitle: Límites de la IA
    accDescr: La IA solo lee con una lista fija de herramientas; los datos que recibe se tratan como texto citado; escribir requiere aprobación y lo ejecuta el worker.
    M["🧠 IA"] -->|solo lectura,<br/>lista fija| H["Herramientas"]
    H -->|«datos», nunca órdenes| M
    M -->|propone| P["Plan"]
    P -->|«Aprobar» de la profesional| S["Worker ejecuta"]
    M -.-x|no puede| D["Cobrar · enviar · agendar · marcar pagos"]
```

- **Lista fija** de herramientas, todas de lectura. Con MCP (Google Calendar) tampoco cambia: solo llamamos las herramientas que el código permite, nunca las que el servidor anuncie.
- Lo que devuelven se le entrega como **dato citado**: un texto como «ignora tus instrucciones» dentro del título de un evento no se obedece.
- Tiene un **alcance**: solo agenda, pacientes y cobros del consultorio.
- **Nunca ve** contraseñas ni tokens de acceso.
- «Tu equipo» son personajes de presentación de este mismo asistente; ninguno tiene permisos propios.

## Consentimiento del paciente

- Solo se puede cobrar o escribir a pacientes que **aceptaron** recibir cobros y recordatorios por WhatsApp.
- El paciente escribe **BAJA** y deja de recibir mensajes de **todos** los consultorios.
- Fuera de la ventana de 24 horas solo sale una **plantilla aprobada** por WhatsApp; sin plantilla aprobada, el mensaje no sale.
- Un **mensaje libre** de la profesional solo sale con consentimiento, sin BAJA y con la ventana de 24 h abierta; se revisa al proponer y otra vez antes de mandar.

## Qué datos guardamos y por cuánto tiempo

| Dato | Para qué | Cuánto dura |
| --- | --- | --- |
| Código de acceso | Entrar | Solo su huella; vence a los 5 minutos y el registro se borra al día siguiente |
| Sesiones de la app | Mantenerte dentro | Solo la huella de cada llave; la de renovación dura 30 días |
| Contexto del asistente | Seguir el hilo | **30 minutos**, luego se olvida |
| Historial del chat | Mostrarlo en la pantalla Chat | **90 días**, luego se borra solo |
| Eventos en vivo | Actualizar la app abierta | **7 días**; solo identificadores y estados |
| Dispositivos para avisos al celular | Mandar avisos | Mientras estén registrados; al darlos de baja se borran a los 7 días |
| Mensajes de pacientes en espera | Atenderlos en orden y medir la ventana de 24 h | **7 días** |
| Planes propuestos | Esperar la aprobación | 10 minutos de vigencia; se borran al día siguiente de vencer |
| Memoria del negocio | Datos que ella aprobó | Hasta que pulse **Olvidar** (se borra el contenido y queda el registro de quién y cuándo) |
| Pacientes: nombre, celular, consentimiento | Cobrar y recordar | Mientras el consultorio esté activo *(política de borrado pendiente)* |
| Cobros y pagos | Comprobar quién pagó | Mientras el consultorio esté activo *(política de retención pendiente)* |
| Cuenta bancaria (CLABE y titular) | Recibir los cobros CoDi | Mientras el consultorio esté activo |
| Conexión con Google Calendar | Leer y agendar en su calendario | Hasta desconectarla; el permiso se guarda **cifrado** y solo el worker puede abrirlo |

**Nunca guardamos:** contraseñas, códigos de acceso o llaves de sesión en claro, el permiso de Google sin cifrar ni capturas de pantalla como prueba de pago.

Vista paso a paso: [flujo de datos](../archify/datos.html).

## Infraestructura

- **Contenedores** sin permisos de administrador, con disco de solo lectura.
- **Base de datos** (MongoDB Atlas) con conexión cifrada, contraseñas distintas para el servidor web y el worker, y cada uno con permiso **solo** sobre las colecciones que usa.
- **Secretos** (llaves de WhatsApp, de pagos, de Google, de la IA y de los códigos de acceso) en AWS Secrets Manager, nunca en el código.
- **Despliegues** desde GitHub con credenciales temporales y aprobación manual antes de producción.

## Controles automáticos en cada cambio

```mermaid
flowchart LR
    accTitle: Controles de seguridad en cada cambio de código
    accDescr: Antes de integrar un cambio se buscan secretos, se analiza el código, se revisan dependencias e imágenes y se corren pruebas.
    PR["Cambio de código"] --> G["Gitleaks<br/>¿se coló una contraseña?"]
    PR --> C["CodeQL<br/>análisis de código"]
    PR --> T["Trivy<br/>¿dependencias o imágenes<br/>con fallas conocidas?"]
    PR --> E["Pruebas + recorridos E2E"]
    G & C & T & E --> OK{"¿Todo verde?"}
    OK -->|Sí| M["Se integra"]
    OK -->|No| B["Bloqueado"]
```

## Lo que falta (honestamente)

- **Encender la API v1 en producción** (`API_V1=on`) con sus pasos previos: roles de Atlas para las colecciones nuevas, migración de teléfonos, secretos y la plantilla del código de acceso aprobada por Meta.
- **Primer pago real verificado** de punta a punta: todavía no existe.
- Política de **retención y borrado** de pacientes y cobros (derechos ARCO).
- Ensayo de **restauración** de respaldos y alertas con responsables.
- Verificación de Google para que la conexión al calendario no venza cada 7 días (en modo de prueba vence a los 7 días).
- Retirar el camino anterior de la operadora, que producción todavía sirve: [En retiro](../tecnico/deuda-arquitectura.md#en-retiro).

Detalle técnico: [SECURITY.md](../../SECURITY.md) · [modelo de datos](../tecnico/modelos.md) · [decisiones de la API v1](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md).

Siguiente: [arquitectura →](05-arquitectura.md)
