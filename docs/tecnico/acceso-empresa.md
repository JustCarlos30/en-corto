# Acceso de la profesional (API v1)

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/02-como-funciona.md)

**Tu número es tu cuenta.** La profesional entra a la app o al dashboard con su teléfono y un código de 6 dígitos que le llega por WhatsApp. No hay contraseña ni correo. El paciente nunca inicia sesión ni tiene permisos de la profesional.

**Estado:** **implementado, apagado en producción** (`API_V1=off`). Para encenderlo hace falta, además, que Meta apruebe la plantilla de autenticación (`KAPSO_TEMPLATE_OTP`); sin ella `POST /v1/auth/otp` responde 503 en live. Pasos previos en [AWS: encender la API v1](aws.md#encender-la-api-v1). El acceso anterior (sesión por «Entrar» en WhatsApp y `/panel` con «Entrar con Google») está en [En retiro](deuda-arquitectura.md#en-retiro).

Fuente: [decisiones D1–D3 y D12](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md) y el [contrato](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/openapi.yaml). Diagrama: [Archify, acceso](../archify/acceso.html).

## Flujo técnico

```mermaid
sequenceDiagram
    accTitle: Entrar a la app con un código por WhatsApp
    accDescr: El api encola el pedido, el worker manda el código por plantilla y el api canjea el código por tokens opacos.
    participant C as App o dashboard
    participant A as api
    participant M as Mongo
    participant W as worker
    participant K as WhatsApp (Kapso)
    C->>A: POST /v1/auth/otp {phone}
    A->>M: app_otp: pedido (reemplaza al anterior)
    A-->>C: 202 siempre, exista o no la cuenta
    W->>M: Reclama pedidos recientes
    W->>W: Código de 6 dígitos; guarda solo su HMAC (APP_OTP_SECRET)
    W->>K: Plantilla de autenticación con botón «copiar código»
    K-->>C: La profesional lee el código en su WhatsApp
    C->>A: POST /v1/auth/otp/verify {phone, code}
    A->>M: Compara HMAC; vigencia 5 min, 5 intentos
    A->>M: app_sessions: digests SHA-256 del par
    A-->>C: access (15 min) + refresh (30 días), alcance operator o signup
    C->>A: POST /v1/auth/refresh
    A->>M: Rota el par; guarda el refresh canjeado
    A-->>C: Par nuevo
```

- **Código.** 6 dígitos, vigente 5 minutos, 5 intentos; pedir uno nuevo invalida el anterior. Lo genera y lo manda el worker: el api no tiene credenciales de envío y los dos solo se hablan por Mongo. En `preview` (`TEMPLATE_TEST_MODE=preview`) el api genera el código, lo escribe en el log con el teléfono enmascarado y lo devuelve en `testCode`; en live nunca aparece en log ni en respuesta.
- **Tokens opacos.** 32 bytes aleatorios en base64url. Mongo guarda solo su SHA-256 en `app_sessions`; el token en claro no se guarda. No son JWT: revocar al instante es una lectura por índice, igual que revalidar a la operadora en cada petición.
- **Rotación.** El refresh rota en cada uso. Si llega un refresh ya canjeado, se revoca toda la familia (todas las rotaciones de ese inicio de sesión) y la app debe pedir otro código.
- **Alcances.** `signup`: teléfono verificado sin cuenta activa; solo puede usar `/signup/*`, `/auth/logout` y `/auth/sessions`. `operator`: todo lo demás. Al confirmar el alta, las sesiones `signup` de ese teléfono suben a `operator` sin pedir otro código.
- **Revalidación.** En cada petición el api resuelve la operadora contra el registro: una operadora fija de la configuración (`BUSINESS_OPERATOR_PHONES`, máximo 16) pertenece al consultorio de la plataforma; una cuenta activa, a su propio `businessId`. Prospectos y cuentas dadas de baja no pasan. El `businessId` nunca sale de algo que mande el cliente.

## Sesiones

| Ruta | Qué hace |
| --- | --- |
| `GET /v1/auth/sessions` | Sesiones abiertas de la app (una por inicio de sesión). |
| `DELETE /v1/auth/sessions/{id}` | Cierra una sesión propia en otro dispositivo. |
| `POST /v1/auth/logout` | Cierra la sesión actual y borra su dispositivo de push. |

La familia desaparece de Mongo cuando vence su último refresh (índice TTL). Cerrar sesión no deshace envíos ni cobros ya hechos.

**Cookie del panel, solo compatibilidad.** El dashboard servido en el mismo origen (`/app/`) también puede usar en `/v1` la cookie de 8 h del panel anterior. Con cookie, los métodos con efecto exigen el `Origin` del panel; si llega `Authorization`, solo cuenta el bearer (un bearer malo nunca cae a la cookie). Esa cookie la emite el acceso en retiro, así que no es la forma de entrar que se documenta aquí.

## Topes (D3)

| Bucket | Llave | Tope |
| --- | --- | --- |
| `otp.phone` | teléfono | 1/min y 5/h |
| `otp.ip` | IP | 20/h |
| `otp.verify` | teléfono | 10/h (además de 5 intentos por código) |
| `refresh` | sesión | 30/min |
| `chat` | operadora | 20/min |
| `plans.create` | operadora | 30/min |
| `default` | operadora | 300/min |

Pasarse responde 429 con `Retry-After`. Los contadores viven en `app_rate_limits` por ventana fija; la llave (teléfono, IP, operadora o sesión) se guarda como HMAC con `APP_RATE_SECRET` (sin ella, `KAPSO_WEBHOOK_SECRET`). La IP del cliente sale de `X-Forwarded-For` contando `TRUST_PROXY_HOPS` proxies de confianza: 2 en producción (CloudFront y ALB), 0 en local. Lo que el cliente escriba a la izquierda nunca cuenta.

## Alta por la API v1

Con alta abierta (`BUSINESS_SIGNUP=on`), un teléfono sin cuenta que verifica su código recibe una sesión `signup`:

1. `GET /v1/signup/draft` y `PUT /v1/signup/draft`: borrador validado con el mismo parser que el alta anterior (CLABE con dígito verificador).
2. `POST /v1/signup/confirm`: activa la cuenta con su `businessId`, deja la CLABE `por-registrar` para que el worker la registre en pey y sube las sesiones a `operator`.

Los prospectos tienen un tope diario de mensajes; al pasarlo, verificar el código responde con límite. Sin `BUSINESS_SIGNUP=on` solo entran las operadoras fijas.

## Un teléfono por operadora (D12)

Los números de México llegan como `52XXXXXXXXXX` o `521XXXXXXXXXX` según el origen. Con `API_V1=on`, todos los bordes (código y alta de la app, resolución de la operadora, webhook de Kapso y directorio de operadoras fijas) usan la forma canónica `52` + 10 dígitos y el `operatorId` se calcula sobre ella. El número tal cual se conserva para escribir por WhatsApp. Antes de encender v1 en producción hay que normalizar `BUSINESS_OPERATOR_PHONES` y migrar los ids con `pnpm migrate:phones` del backend ([`scripts/migrate-phones.mjs`](https://github.com/JustCarlos30/en-corto-backend/blob/main/scripts/migrate-phones.mjs)).

## Probar y conectar

- **E2E sintético:** `pnpm e2e --flow app-v1` levanta un stack aislado en `preview` con `API_V1=on`, entra con `testCode`, comprueba la rotación y que reusar un refresh revoca la familia. Ver [E2E](e2e.md#qué-ejercita-cada-recorrido) (incluye qué paso de ese recorrido todavía usa el canal en retiro).
- **Pruebas del backend:** casos de uso en `packages/application/src/use-cases/app-auth.test.ts`, rutas en `apps/api/src/http/v1/auth-area.test.ts` y stores en `packages/adapters/mongo/src/app-stores.test.ts` del [backend](https://github.com/JustCarlos30/en-corto-backend).
- **Live:** API y worker necesitan `API_V1=on`, el mismo `APP_OTP_SECRET` (32+ bytes) en los dos, `KAPSO_TEMPLATE_OTP` aprobada por Meta, `KAPSO_TEMPLATE_LANGUAGE` (por omisión `es_MX`) y las credenciales de Kapso del worker. Mongo con TLS verificado y usuarios SCRAM de mínimo privilegio; los roles de Atlas deben tener permisos en las colecciones nuevas (si no, `/v1` responde 503 `unavailable` y el api no se cae). Ver [`.env.example`](../../.env.example) y [AWS](aws.md#encender-la-api-v1).
- **Kapso:** webhook del número, formato `kapso` v2, sin buffering, evento `whatsapp.message.received`, destino `https://TU-ORIGEN/webhooks/kapso`. Lo usa el WhatsApp del paciente; el código de acceso solo sale, no entra.
- `BUSINESS_CHAT_PHONE` (teléfono público del negocio para «volver al chat») y las cuotas de canje `AUTH_EXCHANGE_PER_*` pertenecen al acceso en retiro.

No se da de alta al primer remitente como dueño ni se verifica titularidad bancaria. Para retirar una operadora fija, quítala de la configuración privada y reaplica en api y worker: su sesión deja de autorizar en la siguiente petición. Ver [modelos](modelos.md) y [seguridad](../../SECURITY.md).
