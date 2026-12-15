# E2E por recorrido

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/04-seguridad.md#controles-automáticos-en-cada-cambio)

**Cada cambio de comportamiento señala un recorrido que lo cubre.** Primero reutiliza un E2E y comprueba el resultado visible para el usuario. Añade otro solo si cambia la experiencia o si el que existe puede seguir pasando con el comportamiento nuevo roto. Validaciones de campos, variantes de firma y errores de transporte se prueban en dominio o adaptador, sin arrancar Docker por caso.

**Aviso honesto.** Hoy hay cuatro recorridos registrados en [`scripts/e2e/impact.mjs`](../../scripts/e2e/impact.mjs): `business-access`, `templates`, `kapso-replies` y `app-v1`. Varios ejercitan el canal en retiro (la operadora por WhatsApp) y quedarán obsoletos cuando se retire; la tabla de abajo dice cuáles. Este documento describe los scripts tal como están; no se cambian aquí. Ver [En retiro](deuda-arquitectura.md#en-retiro).

## Qué ejercita cada recorrido

| Recorrido | Qué hace hoy | ¿Canal en retiro? |
| --- | --- | --- |
| `business-access` ([script](../../testing/e2e/business-access.mjs)) | Simula «Entrar» firmado de la operadora fija, la cuota de canje (429), Ayuda y Uso por chat, rutas internas que deben dar 404 aun con cookie, `/acceso` y `POST /auth/exchange` en 404, Salir y logout web. Después, en el mismo chat, corre [`support/payments.mjs`](../../testing/e2e/support/payments.mjs): alta de paciente, propuestas de cobro, aprobación única, cancelación, webhook de pey firmado (y uno con firma mala → 401), reenvío duplicado, conciliación, «¡Ya cayó!» simulado, agenda, historial, asistencia, recordatorio, «Verificar» y BAJA del paciente; y [`support/payment-store.mjs`](../../testing/e2e/support/payment-store.mjs) dentro del worker (aprobación concurrente, aislamiento entre consultorios, evento de pago único, CEP único por cobro, recordatorio reclamado una vez). | **Sí, completo.** Quedará obsoleto con el retiro. La cobertura de cobros, webhook de pey, conciliación y BAJA solo existe aquí: hay que llevarla a la API v1 antes de borrarlo. |
| `templates` ([script](../../testing/e2e/preview-templates.mjs)) | Con empresa (si corre junto con `business-access` o `app-v1`): la operadora pide Recordatorio y Confirmación por chat y se comprueban previews y Uso. Solo: laboratorio HTTP en `preview` sin empresa (`/templates`, `/template-tests`). | **Sí, con empresa.** La variante de laboratorio no depende del canal en retiro. |
| `kapso-replies` ([script](../../testing/e2e/kapso-replies.mjs)) | Dos entregas concurrentes del mismo mensaje firmado del paciente producen un solo registro. Con empresa, la operadora consulta «Última respuesta» y Uso por chat; solo, se consulta el diagnóstico HTTP del laboratorio con Bearer. | **Sí, con empresa.** La variante de laboratorio no depende del canal en retiro. |
| `app-v1` ([script](../../testing/e2e/app-v1.mjs)) | Con `API_V1=on`: código con `testCode` de preview, tokens que rotan y reúso del refresh que revoca la familia, `GET /v1/me`, SSE (`plan.created`, `plan.updated`, `charge.updated`, `chat.message`), alta de paciente, plan desde la app → aprobación → el worker crea y manda el cobro (el perfilador de Mongo comprueba que solo la IP del worker escribe `payment_charges`), cancelar un cobro enviado da 409, dispositivo y preferencias de push (push simulado, nunca a Expo) y chat guardado, idempotente y respondido. | **En parte.** Para cancelar un borrador, prepara ese borrador con un `Cobrar` por el chat de WhatsApp de la operadora ([`support/operator-chat.mjs`](../../testing/e2e/support/operator-chat.mjs)), y si corre solo primero abre esa sesión con `business-access`. Ese paso quedará obsoleto; el resto cubre la API v1. |

[`support/operator-chat.mjs`](../../testing/e2e/support/operator-chat.mjs), que fabrica los mensajes firmados de la operadora, es del canal en retiro y quedará obsoleto con él.

**Lo que ningún recorrido cubre todavía:** el flujo de cita del paciente (`PATIENT_FLOW` no se pasa al stack E2E), el alta por `/v1/signup`, conectar Google Calendar (necesita Google real), el webhook de pey y «¡Ya cayó!» disparados desde un plan de la app, y los pasos `Mover` y `Mensaje`. Esos casos tienen pruebas de casos de uso, rutas y contrato con Mongo en el [backend](https://github.com/JustCarlos30/en-corto-backend).

## Qué selecciona cada cambio

| Cambia | E2E seleccionado |
| --- | --- |
| Submódulo `backend` | Todos. |
| Submódulos `dashboard`, `mobile`, `landing` o `infra` | Ninguno: no tocan api ni worker en este stack. Tienen sus propias pruebas en su repo. |
| Acceso de empresa, comandos de la operadora o su directorio | `business-access`. |
| Recepción de Kapso o clasificación de respuestas | `kapso-replies` (y `business-access` si comparten el componente). |
| `testing/e2e/app-v1.mjs` | `app-v1`. |
| Worker, configuración compartida, Compose, lockfile, scripts o código sin mapa | Todos. Una ruta desconocida nunca da un verde vacío. |
| Solo Markdown, artefactos de `docs/archify/` o ningún cambio | Ninguno. Los enlaces se comprueban con `pnpm docs:check`; las vistas cambiadas pasan por `finalize` de Archify. |

```sh
pnpm e2e:plan                     # Qué selecciona el cambio local y por qué; sin contenedores
pnpm e2e                          # Ejecutar esa selección
pnpm e2e --base main              # Incluir lo ya commiteado en la rama desde su ancestro común
pnpm e2e --flow app-v1            # Iterar sobre un solo recorrido
pnpm e2e --all                    # Regresión completa
```

## Un solo stack sintético

Desde la raíz, con Node ≥ 20, pnpm 9 y Docker Compose, ejecuta `pnpm e2e --all` sin levantar Compose antes. El orden registrado es `business-access → templates → kapso-replies → app-v1`, todos en el mismo stack y la misma empresa y modo. El runner arranca un solo proyecto Compose con la unión de los servicios necesarios, puerto y volumen propios, modo `preview` y secretos efímeros (incluidos `APP_OTP_SECRET` y `APP_RATE_SECRET` cuando corre `app-v1`). No llama a WhatsApp, pey, Expo ni al modelo, y no hereda credenciales del entorno. El worker entrega sus respuestas en archivos privados de `preview` que el runner lee sin imprimir tokens. Al terminar, cierra la sesión si la hay y elimina proyecto, volúmenes e imágenes locales; ante fallos también intenta limpiar.

El [selector](../../scripts/e2e/impact.mjs) incluye archivos staged, no staged, nuevos, borrados y ambos nombres de un renombre; si Git no puede calcular la base, falla explícitamente. En un [PR](../../.github/workflows/e2e.yml) usa el SHA de la base; el control nocturno y la ejecución manual corren todos los recorridos. Los checks rápidos del monorepo (`pnpm check`) son independientes.

**Cuando se añade una funcionalidad:** en el PR nombra el recorrido y la aserción que fallaría con la regresión. Si es nuevo, regístralo con su script y servicios mínimos en `flows`, asocia sus archivos en el selector y añade un caso en `impact.test.mjs` (las pruebas del selector detectan un script E2E sin registrar). Un recorrido nuevo debe usar la API v1, no el chat de la operadora. Datos sintéticos para CI; una prueba real con proveedores se acredita aparte y el resultado sintético no acredita un envío real ni un pago.

[Ver la selección por impacto en Archify](../archify/e2e.html).
