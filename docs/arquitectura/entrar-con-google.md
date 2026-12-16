# Entrar con Google

> 🛠️ **Referencia técnica** · [Arquitectura](README.md) · Fuente: decisión **D19** y D1 en [DECISIONS.md del backend](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md)

**En una frase:** la profesional entra con su cuenta de Google; Google regresa un **código de canje** de un solo uso, y la app o la web lo cambian por un par de tokens de la API v1. Nunca viaja un token en una URL.

El código de acceso por WhatsApp se retiró: en `live`, `POST /v1/auth/otp` responde `410`. Solo queda en `preview` para las pruebas E2E (el código regresa en la respuesta como `testCode`).

## Web (dashboard)

```mermaid
sequenceDiagram
    accTitle: Entrar con Google desde la web
    accDescr: La web pide a la api una URL de Google, Google regresa a la api, la api redirige a la web con un código de canje y la web lo cambia por tokens.
    actor P as Profesional
    participant W as Web (/app/)
    participant A as api
    participant G as Google
    P->>W: Entrar con Google
    W->>A: POST /login/start
    A-->>W: { url } + cookie de vínculo
    W->>G: Redirige a Google
    P->>G: Elige su cuenta
    G->>A: GET /login/callback (state, PKCE, nonce)
    A-->>W: /app/#login=ok&code=… (60 s, un uso)
    W->>A: POST /v1/auth/google/exchange { code }
    A-->>W: access (15 min) + refresh (30 días)
```

## App móvil

```mermaid
sequenceDiagram
    accTitle: Entrar con Google desde la app
    accDescr: La app genera un verificador, abre Google en el navegador del sistema con su reto, vuelve por un enlace encorto:// con el código y lo canjea junto con el verificador.
    actor P as Profesional
    participant App as App (Expo)
    participant A as api
    participant G as Google
    App->>App: Genera verificador y reto (PKCE S256)
    App->>A: GET /login/start?client=app&challenge=…
    A->>G: 303 a Google
    P->>G: Elige su cuenta
    G->>A: GET /login/callback
    A-->>App: encorto://login?code=…
    App->>A: POST /v1/auth/google/exchange { code, verifier }
    A-->>App: access + refresh
```

El reto de la app evita que otra app que intercepte `encorto://login` pueda usar el código. Queda un riesgo residual que solo se cierra con App Links / Universal Links; está anotado en `docs/deuda.md` del backend.

## Quién es la cuenta

Con el correo verificado de Google (sin `email_verified` no entra):

1. Si esa cuenta de Google ya está vinculada (`web_identities`), entra como esa profesional.
2. Si el correo está en `BUSINESS_OPERATOR_EMAILS`, entra como operadora fija del consultorio de la plataforma.
3. Si no, y el alta está abierta (`BUSINESS_SIGNUP=on`), abre una sesión de **alta** (`signup`): solo puede usar `/v1/signup` hasta confirmar su consultorio.

## Tokens y sesiones (D1)

| Qué | Cómo |
| --- | --- |
| Tokens | Opacos, 32 bytes aleatorios. Mongo guarda solo su SHA-256 (`app_sessions`). |
| Access | 15 minutos, en memoria del cliente. |
| Refresh | 30 días, un solo uso: rota en cada renovación. Si alguien reusa uno viejo, se revoca toda la familia. App: almacenamiento seguro del teléfono. Web: memoria y `sessionStorage`. |
| Alcance | `signup` (solo alta) u `operator`. Cada sesión ve solo su consultorio. |
| Gestión | `GET /v1/auth/sessions`, `DELETE /v1/auth/sessions/{id}`, `POST /v1/auth/logout`. En la app y la web: Ajustes → Sesiones abiertas. |

## Entrar con correo (solo usuarios de prueba, D23)

`GET /v1/auth/methods` dice si hay usuarios de prueba (`TEST_LOGIN_USERS`, a lo más 5, solo con alta abierta). La web muestra «Entrar con correo» solo en ese caso; con correo y contraseña se recibe el mismo par de tokens. Sin usuarios de prueba, `POST /v1/auth/password` responde 404. No hay registro con contraseña ni recuperación.

## En producción

La web está en `https://api.en-corto.com/app/` y la app de Android se descarga de [Releases](https://github.com/JustCarlos30/en-corto-mobile/releases/latest/download/en-corto.apk). Entra cualquier cuenta de Google (reportado por el equipo, 15 dic 2026); una cuenta nueva pasa por el alta. La URL vieja de CloudFront ya no sirve para entrar.

## Sesión por cookie: retirada

La sesión web por cookie (`/auth/me`, `/auth/logout`, `/conectar`) se borró del backend (PR #30): sus rutas responden 404 y `/v1` solo acepta `Authorization: Bearer`. La «cookie de vínculo» de `POST /login/start` no es una sesión: solo ata el regreso de Google al navegador que lo pidió (10 min). **No se debe reintroducir** la sesión por cookie.
