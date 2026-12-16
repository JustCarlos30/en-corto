# Hackatón México

> **En una frase:** En Corto entra al Hackatón México (pey + AI Builders México) con una nueva forma de cobrar con CoDi: cobrarle a toda una agenda, cita por cita, y que el pago aparte la cita. La entrega cierra el **15 de diciembre de 2026, 23:59 (hora de México)**; resultados el 19.

## La apuesta

CoDi ya cobra a quien tienes enfrente. Quien trabaja por cita necesita cobrarle a quienes **no** están enfrente: 12 pacientes en la agenda, uno en el consultorio y 11 sin pagar. En Corto arma un cobro CoDi por cita con la API de pey, espera el «sí» de la profesional, y solo da por pagado lo que el banco confirma.

El equipo de agentes es **cómo** se hace. El cobro con CoDi es **qué** se hace.

**Por qué ahora:** desde el 14 de diciembre de 2026, la [Circular 9/2026 de Banxico](https://dof.gob.mx/nota_detalle_popup.php?codigo=5790862) obliga a los bancos a seguir una misma experiencia para las transferencias desde el celular, CoDi incluido.

## Cómo usa En Corto la API de pey

| Paso | Llamada | Qué hace En Corto con eso |
| --- | --- | --- |
| Registrar la cuenta de la profesional | `POST /bank-account`, `GET /bank-account/{id}` | Da de alta su CLABE para CoDi: el dinero llega a su cuenta, no a la de En Corto |
| Cobrar por notificación | `POST /codi/pn` | Un cobro CoDi por cita al celular del paciente, después del «sí» de ella |
| Cobrar por QR | `POST /codi/qr` | El mismo cobro como código, si el paciente lo prefiere |
| Enterarse del pago | Webhook firmado `codi.pn.payment_received` / `codi.qr.payment_received` | Comprueba la firma y que el aviso tenga menos de 5 minutos |
| Confirmarlo | `GET /transaction/{id}` | Solo con `PAID` y el mismo cobro, monto y tipo: cita apartada, comprobante al paciente y «¡Ya cayó!» |

Detalle: [el cobro](../arquitectura/cobro.md) y [pey](../arquitectura/integraciones/pey.md).

## Criterios y dónde se demuestran

| Criterio | Peso | Con qué responde En Corto | Estado |
| --- | --- | --- | --- |
| **Integración CoDi/pey** | 30 % | CoDi es todo el producto: registro de la cuenta, cobro por push y por QR, aviso firmado y consulta `PAID`. El pago mueve algo: aparta la cita | En producción y probado con simuladores. **Sin registro de un pago real verificado** |
| **Impacto** | 25 % | Quien cobra por cita deja de mandar su CLABE y de creerle a una captura. Cada paciente que paga, y cada uno al que se le enseña a activarlo, es una persona más usando CoDi | Sin piloto ni métricas reales |
| **Ejecución** | 15 % | App, web y WhatsApp sobre una API; E2E en cada PR; el proceso que atiende la app no puede escribir cobros; despliegue con aprobación: [arquitectura](../arquitectura/README.md), [infraestructura](../infraestructura/README.md) | En producción: API y web en `https://api.en-corto.com`, app Android 1.0.0 en Releases ([estado](../estado/README.md)) |
| **Experiencia** | 15 % | Ella escribe una frase y aprueba; el paciente toca botones y paga en su banco, sin instalar nada: [recorrido](../producto/02-recorrido.md), [superficies](../producto/04-superficies.md) | Web y APK públicas; push de la app sin verificar |
| **Originalidad** | 15 % | Cobrar con CoDi a una agenda completa, no a una persona; un equipo que se ve trabajar y nunca ejecuta solo; doble verificación antes de «¡Ya cayó!»: [el equipo](../producto/03-equipo.md), [confianza](../producto/05-confianza.md) | — |

## Dentro de las reglas

| Regla | Cómo se cumple |
| --- | --- |
| Integración funcional, no simulada | Los cobros se crean por la API de pey y el proyecto reacciona a su resultado. La simulación de la landing no cuenta como demo y no se presenta como cobro real |
| No concentrar dinero de terceros | El pago va de la cuenta del paciente a la CLABE de la profesional |
| No hacer cobros masivos no solicitados | Cada cobro es de una cita que el paciente ya tiene, sale solo con el «sí» de la profesional y solo a quien dio permiso. BAJA lo detiene todo |

## Qué se entrega

| # | Pieza | Límite | Estado |
| --- | --- | --- | --- |
| 1 | Nombre y descripción que explica el uso de la API de pey | 500 palabras | Texto en [entrega](entrega.md) |
| 2 | Demo pública, sin invitación (credenciales de prueba si pide entrar) | — | Web en `https://api.en-corto.com/app/` y [APK de Android](https://github.com/JustCarlos30/en-corto-mobile/releases/latest/download/en-corto.apk); se entra con cualquier cuenta de Google |
| 3 | Video con un cobro CoDi completo, del mensaje de cobro a la reacción del proyecto | 3 minutos | Guion en [demo](demo.md) |
| 4 | Declaración de componentes previos y de terceros | — | Pendiente |
| 5 | Instrucciones de prueba | 1,000 palabras | Pendiente |
| 6 | Repositorio | Opcional | Este repo y sus cinco submódulos son públicos |

Una entrega incompleta, o con demo o video que no funcionan al cierre, cuenta como no entregada.

## Lo que falta para calificar

1. **Un pago real verificado con pey en producción.** Es el 30 % y el mínimo de las reglas. El backend con la API v1 ya está en producción; falta un cobro pequeño consentido que llegue a «¡Ya cayó!» y dejar evidencia.
2. **Video de máximo 3 minutos** con ese cobro real.
3. **Declaración de componentes e instrucciones de prueba** (piezas 4 y 5).

Si el pago real no se logra antes del cierre, el video lo dice y muestra el flujo que sí funciona. No se presenta un pago simulado como real.

## Más

- [Texto de la entrega](entrega.md)
- [Guion de la demo y preguntas de los jueces](demo.md)
- [Cómo se cuenta En Corto](../marca.md)
- [Dudas del plan y respuestas (registro histórico, 7–8 dic)](dudas-del-plan.md)
