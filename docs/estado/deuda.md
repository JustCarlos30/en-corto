# Deuda del repo padre

> Revisado el 15 de diciembre de 2026 (noche). La deuda del código del backend (reglas por mover de capa, límites duplicados, huecos) vive en [`docs/deuda.md` del backend](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/deuda.md); aquí solo lo que es de este repo o cruza entre repos. Estado general: [estado](README.md).

## En retiro

Lo siguiente ya **no** es parte del producto. No se documenta como vigente ni se reintroduce:

| Qué | Dónde queda rastro |
| --- | --- |
| La operadora atendida por WhatsApp (comandos, «Sí» por chat, sesión del chat) | Backend: si la profesional escribe al bot recibe una vez «la app está en…» (D16) |
| El panel web viejo (`/panel`, `/vincular`) | Ya no existe en backend `main` |
| Entrar con código por WhatsApp (OTP) | En `live` responde 410; queda solo en `preview` para el E2E. El envío por WhatsApp ya se borró (PR #30 del backend) |
| Sesión web por cookie (`/auth/me`, `/auth/logout`, `/conectar`) | Borrada en backend (PR #30): las rutas responden 404 y el E2E `operator-pointer` lo comprueba |
| Adjuntar el CEP por WhatsApp | Borrado en backend (PR #30). No hay sustituto todavía |

## Deuda de este repo

| Qué | Severidad | Condición de cierre |
| --- | --- | --- |
| Los punteros de submódulos se quedan atrás de `main` en cuanto un submódulo integra algo | Baja | Subirlos por PR con E2E en verde (Dependabot abre uno a diario) |
| El E2E entra con el código de `preview`; no hay recorrido de entrar con Google | Media | Recorrido que simule el canje de Google o decisión explícita de no cubrirlo |
| `compose.yaml` y `.env.example` no pasan `KAPSO_TEMPLATE_CITA*` (las cuatro de cita), `KAPSO_TEMPLATE_YA_CAYO` ni `BANK_*`, y aún pasan variables del CEP | Baja | Alinearlos con la configuración del backend |
| Vistas de Archify desactualizadas | Media | Regenerarlas ([lista](../archify/README.md#vistas-desactualizadas)) |
| `pnpm docs:check` revisa `README.md`, `SECURITY.md` y `docs/`, pero no `AGENTS.md` ni `PRODUCT.md` | Baja | Añadirlos a la lista del script |
| En el backend, la tabla de plantillas de D25 todavía marca `cita_apartado`, `recordatorio_cita`, `recordatorio_confirmacion` y `pago_confirmado` como pendientes (y `pago_confirmado` como «no se usa», que D34 ya cambió), y `docs/deuda.md` dice que producción tiene `API_V1` apagada | Baja | Corregirlo en en-corto-backend |
| La documentación de infra describe jobs de release que ya viven en backend y landing, y nombres de variables del dashboard distintos a los del workflow | Baja | Corregirla en en-corto-infra |
