# E2E por recorrido

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/04-seguridad.md#controles-automáticos-en-cada-cambio)

**Decisión de producto:** WhatsApp es el canal principal; «Entrar» abre la sesión del chat sin enlace web y la web se abre con Google ([ADR 0020](asistente/0020-login-google.md)). El E2E comprueba que `/acceso` y `POST /auth/exchange` responden 404. Fuera de la API v1 (`/v1`, solo con `API_V1=on`, [decisiones](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md)) y del panel no hay endpoints operativos HTTP de empresa, aun con cookie. `/health` y `/webhooks/kapso` son técnicos; únicamente `preview` sin empresa conserva diagnósticos HTTP. Esto supera el recorrido anterior de portal.

**Cada cambio de comportamiento señala un recorrido que lo cubre.** Primero reutiliza un E2E y comprueba el resultado visible para el usuario. Añade otro solo si cambia la experiencia o el que existe puede seguir pasando con el comportamiento nuevo roto. Validaciones de campos, variantes de firma y errores de transporte se prueban en dominio o adaptador; no necesitan un arranque de Docker por caso.

| Cambia | E2E seleccionado | Qué comprueba de extremo a extremo |
| --- | --- | --- |
| Vista previa de plantillas | `templates` (y `business-access` si comparten el componente cambiado) | Con acceso de empresa seleccionado, solicita por chat Recordatorio y Confirmación, comprueba previews y delta de Uso. Aislado, usa el laboratorio HTTP `preview` sin empresa. |
| Recepción de Kapso o clasificación de «Confirmo» | `kapso-replies` | Dos entregas concurrentes del mismo mensaje firmado producen un único registro. Con empresa, consulta Última respuesta y Uso por chat; aislado, consulta el diagnóstico HTTP del laboratorio con Bearer. |
| Acceso, sesión o comandos de la operadora | `business-access` | Entrar firmado, canje de un uso, cuota 429, Ayuda/Uso/plantillas/Última respuesta por chat, deduplicación, rutas operativas ausentes incluso con cookie, Salir y logout web. Sin grant solo invita a Entrar y repetir, sin efectos retroactivos. |
| API v1 (app móvil y dashboard) o el submodule `backend` | `app-v1` (con `backend`, todos) | Con `API_V1=on`: código por WhatsApp con `testCode` de preview, tokens que rotan y reúso del refresh que revoca la familia, `GET /v1/me`, SSE (`plan.created`, `plan.updated`, `charge.updated`, `chat.message`), plan desde la app → aprobación → el worker crea y manda el cobro (el perfilador de Mongo comprueba que solo la IP del worker escribe `payment_charges`), cancelación de un borrador (200/202 → `cancelled`; un cobro ya enviado da 409), dispositivo y preferencias de push (push simulado en preview, nunca a Expo) y chat guardado, idempotente y respondido. |
| Entrada común de la API, configuración compartida, Compose, lockfile o código sin mapa | Todos | El cambio puede afectar a más de un recorrido. Una ruta desconocida nunca da un verde vacío. |
| Solo Markdown, artefactos de `docs/archify/` o ningún cambio | Ninguno | No arranca Docker. Los enlaces de Markdown se comprueban con `pnpm docs:check`; las vistas cambiadas pasan por `finalize` de Archify. |

```sh
pnpm e2e:plan                     # Qué selecciona el cambio local y por qué; sin contenedores
pnpm e2e                          # Ejecutar esa selección
pnpm e2e --base main              # Incluir lo ya commiteado en la rama desde su ancestro común
pnpm e2e --flow kapso-replies     # Iterar sobre un solo recorrido
pnpm e2e --all                    # Regresión completa
```

## Demo sintética CLI en un solo stack

Desde la raíz, con Node ≥20, pnpm 9 y Docker Compose, ejecuta **`pnpm e2e --all`** sin levantar Compose antes. El orden registrado es `business-access → templates → kapso-replies → app-v1`. El primer flujo autentica y devuelve el chat simulado; los demás siguen ese mismo chat y la misma empresa/modo en el stack ya arrancado. `app-v1` entra a la API v1 como la misma operadora fija (número de México) y usa su chat para preparar el borrador que cancela desde la app; si corre solo, primero abre esa sesión. No se crean tres entornos ni se vuelve al HTTP operativo tras autenticar.

La secuencia de producto ensayada es **Entrar → Ayuda → Uso → Recordatorio → Confirmación → Última respuesta → Salir**. La CLI fabrica webhooks de texto firmado reciente de una operadora preautorizada y de un paciente distinto. El worker entrega las respuestas en archivos privados de `preview`; el runner los lee sin imprimir tokens. No es automatización de un navegador ni una prueba real de WhatsApp. Entrar con Google no se recorre en E2E (necesita Google real): lo cubren pruebas de casos de uso, rutas y contrato con Mongo ([ADR 0020](asistente/0020-login-google.md)).

`Uso` comprueba **solicitudes, aceptadas por Kapso, respuestas únicas**: dos previews suman dos solicitudes, cero aceptaciones reales; redeliveries no duplican solicitudes ni respuestas. `Confirmo` del paciente se clasifica como respuesta, no como pago o autorización CoDi. `Salir` invalida también la web; logout web invalida también el chat y las sesiones activas de esa operadora en el ámbito. Eso no cubre cobros CoDi ni revierte efectos ya enviados.

El E2E comprueba 404 para `/empresa/uso`, `/templates`, `/template-tests`, `/template-tests/:id` y `/test-chat/replies/latest` en empresa, sin credenciales, con Bearer y con cookie válida. La precisión temporal, el grant capturado antes del login, la revocación, el aislamiento y los índices/TTL tienen casos en la [suite del store](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/mongo/src/operator-chat.test.ts). La revalidación antes del envío y después de las lecturas está en el [caso de uso](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/application/src/use-cases/process-next-operator-command.ts); no debe atribuirse a este E2E cobertura de todas las carreras posibles.

El [selector](../../scripts/e2e/impact.mjs) incluye archivos staged, no staged, nuevos, borrados y ambos nombres de un renombre. Si Git no puede calcular la base, falla explícitamente. En un [PR](../../.github/workflows/e2e.yml) usa el SHA de la base; el control nocturno y la ejecución manual corren todos los recorridos para detectar omisiones del mapa. Los checks rápidos del monorepo siguen siendo independientes.

**Costo y aislamiento.** El runner arranca un solo proyecto Compose por ejecución, con la unión de los servicios necesarios (Mongo es dependencia de los servicios). Usa un puerto y volumen propios, modo `preview` y secretos efímeros (incluidos `APP_OTP_SECRET` y `APP_RATE_SECRET` cuando corre `app-v1`); no llama a WhatsApp, pey ni Expo. Lee la disponibilidad real de la API y separa el tiempo de arranque del tiempo de cada flujo. Al terminar, cierra la sesión de empresa si existe y elimina proyecto/volúmenes; ante fallos también intenta limpiar. En CI la etapa de dependencias de Docker se comparte entre ambas imágenes y está configurada para usar la caché de GitHub Actions.

**Cuando se añade una funcionalidad:** en el PR nombrar el recorrido y la aserción que fallaría con la regresión. Si es nuevo, registrarlo con su ruta y servicios mínimos en `flows`, asociar sus archivos en el selector y añadir un caso de selección. Las pruebas del selector detectan un script E2E que quedó sin registrar. Datos sintéticos para CI; una prueba real de proveedores se acredita aparte.

[Ver la selección por impacto en Archify](../archify/e2e.html).

`business-access` también verifica que ya no existe el enlace mágico: «Entrar» no manda enlace y `/acceso` y `POST /auth/exchange` dan 404. La concurrencia de cuotas y el cambio de minuto se prueban con Mongo real y reloj controlado en [CybOps](../../SECURITY.md), no multiplicando los E2E.

Para acreditar recepción real, sigue [la prueba de un chat sin portal](prueba-plantillas.md#2-verlas-en-whatsapp-de-verdad): producción, plantillas aprobadas, operadora/paciente separados, autenticación y comandos secuenciales. El resultado sintético no acredita ese envío ni una integración de pagos.
