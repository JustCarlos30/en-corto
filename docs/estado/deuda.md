# Deuda del repo padre

> Revisado el 15 de diciembre de 2026. La deuda del código del backend (reglas por mover de capa, límites duplicados, huecos) vive en [`docs/deuda.md` del backend](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/deuda.md); aquí solo lo que es de este repo o cruza entre repos. Estado general: [estado](README.md).

## En retiro

Lo siguiente ya **no** es parte del producto. No se documenta como vigente ni se reintroduce:

| Qué | Dónde queda rastro |
| --- | --- |
| La operadora atendida por WhatsApp (comandos, «Sí» por chat, sesión del chat) | Backend: si la profesional escribe al bot recibe una vez «la app está en…» (D16) |
| El panel web viejo (`/panel`, `/vincular`) | Ya no existe en backend `main` |
| Entrar con código por WhatsApp (OTP) | En `live` responde 410; queda solo en `preview` para el E2E. El PR #30 del backend quita el envío |
| Sesión web por cookie (`/auth/me`, `/auth/logout`, `/conectar`) | Sigue en backend y dashboard `main`; el PR #30 del backend la quita |
| Adjuntar el CEP por WhatsApp | Sigue en backend `main`; el PR #30 la quita. No hay sustituto todavía |

## Deuda de este repo

| Qué | Severidad | Condición de cierre |
| --- | --- | --- |
| Punteros de submódulos atrás de `main` (backend sin entrar con Google; dashboard y mobile sin chat primero) | Alta | PR que suba los punteros con E2E en verde |
| `testing/e2e/operator-pointer.mjs` espera 401 en `GET /auth/me`; con el PR #30 del backend será 404 | Alta | Ajustar la aserción al subir el puntero |
| El E2E entra con el código de `preview`; no hay recorrido de entrar con Google | Media | Recorrido que simule el canje de Google o decisión explícita de no cubrirlo |
| `scripts/e2e/run.mjs` todavía pasa `KAPSO_TEMPLATE_OTP` y `OPERATOR_WHATSAPP`, que el backend ya no usa | Baja | Quitarlas |
| `compose.yaml` y `.env.example` no pasan `KAPSO_TEMPLATE_CITA*`, `KAPSO_TEMPLATE_YA_CAYO` ni `BANK_*`, y aún pasan variables del CEP | Baja | Alinearlos con la configuración del backend |
| Vistas de Archify desactualizadas | Media | Regenerarlas ([lista](../archify/README.md#vistas-desactualizadas)) |
| Un comentario de `scripts/e2e/run.mjs` todavía apunta a `docs/tecnico/e2e.md` (hoy `docs/desarrollo/e2e.md`); no se tocó para que un PR de solo docs no dispare todos los E2E | Baja | Corregirlo en el próximo cambio de scripts |
| `pnpm docs:check` revisa `README.md`, `SECURITY.md` y `docs/`, pero no `AGENTS.md` ni `PRODUCT.md` | Baja | Añadirlos a la lista del script |
| La documentación de infra describe jobs de release que ya viven en backend y landing, y nombres de variables del dashboard distintos a los del workflow | Baja | Corregirla en en-corto-infra |
