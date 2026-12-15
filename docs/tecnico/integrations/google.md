# Google: Calendar por MCP

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/05-arquitectura.md)

Contrato de [`@encorto/adapter-google`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/google/README.md). El cifrado del refresh token está en [`@encorto/adapter-cipher`](https://github.com/JustCarlos30/en-corto-backend/blob/main/packages/adapters/cipher/README.md). Decisiones: 0015 (OAuth) y [0018](../asistente/0018-conexiones-mcp.md) (MCP).

## Qué usamos

| Endpoint | Para qué | Quién |
| --- | --- | --- |
| `accounts.google.com/o/oauth2/v2/auth` | Pantalla de consentimiento; `access_type=offline`, `prompt=consent`, PKCE `S256` | Navegador de la operadora |
| `oauth2.googleapis.com/token` | Cambiar el código por tokens; refrescar el access token | API (cambio) y worker (refresco) |
| `oauth2.googleapis.com/revoke` | Desconectar (`POST /v1/connections/google-calendar/disconnect`), o revocar si vuelven scopes de más | API y worker |
| `calendar/v3/users/me/calendarList/primary` | Cuenta conectada (`id`) | API |
| `calendarmcp.googleapis.com/mcp/v1` | Servidor MCP: `list_events` (skill `calendario`, un día, máx. 50), `search_events` (skill `calendario_buscar`, máx. 10) y `create_event` (solo pasos `Evento` aprobados, sin invitados). Nada más. | Worker |

Scopes: `https://www.googleapis.com/auth/calendar.events` y `https://www.googleapis.com/auth/calendar.calendarlist.readonly` (los del MCP de Calendar). Todas las llamadas usan `redirect: "error"`, un timeout de 10 s y un tope de 256 KB por respuesta. Ninguna llamada va a AWS.

## Configurar un despliegue

1. **Google Cloud Console → APIs y servicios:** habilita *Google Calendar API* (`calendar-json.googleapis.com`) y el servidor MCP (`calendarmcp.googleapis.com`). Crea un cliente OAuth de tipo *Aplicación web* con el URI de redireccionamiento `https://<dominio de foundation>/oauth/callback` y, en *Google Auth Platform → Clientes*, marca **«Use this client for an AI-powered agent»**. Sin esa casilla el servidor MCP responde `401` aunque el token sea válido.
2. **Pantalla de consentimiento:** agrega los scopes `calendar.events` y `calendar.calendarlist.readonly`. En modo *Testing* solo entran los usuarios de prueba y **los refresh tokens vencen a los 7 días**. Para producción, solicita la verificación de Google (es un scope sensible).
3. **Llaves:** corre `pnpm oauth:keys` en tu máquina; no guardes la salida en el repo.
4. **Foundation:** `terraform apply` crea los contenedores `api-oauth-client-secret`, `worker-oauth-client-secret` y `worker-oauth-token-key`. Carga los valores fuera de Terraform:
   - el client secret, en los dos contenedores `*-oauth-client-secret`;
   - la llave privada (`OAUTH_TOKEN_PRIVATE_KEY`), en `worker-oauth-token-key`.
5. **Runtime:** declara `oauth = { client_id = "…apps.googleusercontent.com", token_public_key = "<OAUTH_TOKEN_PUBLIC_KEY>" }` e incrementa `secrets_revision`. La API recibe el client secret y la llave pública. El worker recibe además la privada.
6. **Conectar (D8, implementado, apagado en producción):** en la app (Ajustes → Google Calendar) o en el dashboard (Ajustes o `/listo`). El cliente llama `POST /v1/connections/google-calendar/connect` con `{ "return": "web" | "app" | "app-link" }` y recibe `url`, `binding` y `expiresAt` (solicitud de un uso, 10 min, ligada a la operadora y a su sesión). Abre `url` en el navegador; Google vuelve a `/oauth/callback`, que **no canjea**: emite un `ticket` y regresa a la vuelta fija (`/app/#conexion=autorizado…` o `encorto://conexion?…`). Desde la misma sesión, el cliente llama `POST /v1/connections/google-calendar/complete` con `state`, `ticket` y `binding` (5 min); el api canjea con PKCE y guarda la conexión cifrada. Una conexión vigente no se reemplaza (409). Lo que el worker lee y escribe después va por MCP con la lista fija de arriba; el calendario solo acepta crear eventos, así que al mover una cita se crea la nueva y se pide borrar la anterior a mano. El vínculo anterior por WhatsApp y `/conectar` está en [En retiro](../deuda-arquitectura.md#en-retiro).

## Local / preview

```bash
pnpm oauth:keys >> .env      # agrega OAUTH_TOKEN_PUBLIC_KEY y OAUTH_TOKEN_PRIVATE_KEY
OAUTH_GOOGLE_CLIENT_ID=…apps.googleusercontent.com
OAUTH_GOOGLE_CLIENT_SECRET=…
```

En [compose](../../../compose.yaml), la API solo recibe la llave pública. El cliente OAuth de pruebas debe tener `http://localhost:<puerto>/oauth/callback` como redirect.

## Qué guardamos

Ver `oauth_requests` y `oauth_connections`. Nunca se guardan el access token, el código de autorización, el client secret ni el refresh token en claro.
