# Estado del proyecto

> **Revisado el 15 de diciembre de 2026** contra `main` de cada repo (backend en `48b5bb2`, dashboard en `d00fa7b`, mobile en `b88f1ae`, infra en `583373c`, landing en `1603905`) y los PR abiertos. Lo que no se pudo comprobar desde el código dice **sin verificar**.

**En corto:** el producto está programado y probado con simuladores. **Todavía no hay un pago real verificado con pey.** El código nuevo (chat primero, entrar con Google, alma del equipo) está en `main`, pero no hay evidencia en los repos de que esté desplegado en producción.

## Funciona y está probado

Probado con simuladores y pruebas automáticas, sin proveedores reales.

| Qué | Cómo se probó |
| --- | --- |
| Propuesta → aprobación → worker → verificación de un cobro | E2E `app-v1` y `payments`; el perfilador de Mongo comprueba que solo el worker escribe cobros |
| Verificación doble del pago (webhook firmado + consulta PAID) | E2E `payments` con pey simulado: firma inválida rechazada, reentrega deduplicada |
| Flujo del paciente por WhatsApp (cita, monto, ayuda CoDi, push o QR, reagendar, BAJA) | E2E `patient-flow` y `payments` con webhooks firmados simulados; pruebas del backend |
| Alta de una profesional nueva | E2E `signup` |
| El api no puede escribir cobros ni borrar nada | Prueba de contrato `contracts/atlas-roles.test.mjs` |
| App y web con datos de ejemplo | Modo demo de la app y simulador de la web, sin servidor |

## Está en el código, sin desplegar o sin probar en real

| Qué | Dónde está | Qué falta |
| --- | --- | --- |
| Entrar con Google (web y app) | backend, dashboard y mobile en `main` | Probarlo contra Google real en producción (sin verificar). El E2E todavía entra con el código de `preview` |
| Chat primero (Chat, Feed, Finanzas, Conectores, Apariencia) | dashboard y mobile en `main` | Desplegar el dashboard; la app no tiene release automático |
| Alma del equipo (`/v1/soul`) | backend, dashboard y mobile en `main` | Desplegar |
| La API v1 en producción | backend `main`; interruptor `API_V1` (apagado por omisión) | Según `docs/deuda.md` del backend, producción la tiene apagada. El valor real vive fuera del repo (**sin verificar**) |
| Backend desplegado | Release automático al integrar a `main` | Infra aplica runtime solo con aprobación: el backend en producción puede ir atrás de `main` (**sin verificar**) |
| App móvil en un teléfono | mobile `main` | **No se ha probado en un teléfono.** No hay build de EAS en CI |
| Notificaciones push | mobile y worker | Requieren cuenta de Expo, proyecto de Firebase y, para iOS, Apple Developer: **sin configurar** |
| Cobro CoDi real con pey | backend | Cuenta productiva y un primer pago real verificado |
| Google Calendar | backend, clientes | Primera conexión real (sin verificar) |

## Pendiente

1. **Primer pago real verificado** con pey, de punta a punta.
2. **Integrar el PR de limpieza del backend** (#30): quita el envío del código por WhatsApp, el CEP por WhatsApp y la sesión por cookie. Hay que desplegarlo junto con el dashboard sin modo cookie y ajustar el E2E `operator-pointer` del padre (espera 401 en `/auth/me`, que pasará a 404).
3. **Subir los punteros de submódulos** de este repo: backend va 2 commits atrás de `main` (sin entrar con Google), dashboard 5 y mobile 9.
4. **Desplegar** backend, dashboard y la API v1 en producción, con los pasos a mano de [infraestructura](../infraestructura/README.md#pasos-a-mano).
5. **Configurar Expo y Firebase** y probar la app en un teléfono.
6. **Demo pública y video** de máximo 3 minutos para el hackatón ([hackatón](../hackaton/README.md)).
7. Quitar en infra los permisos y variables que el backend ya no usa (lista en `docs/deuda.md` del backend).
8. Regenerar las vistas de Archify desactualizadas ([lista](../archify/README.md#vistas-desactualizadas)).

## Deuda por repo

| Repo | Dónde |
| --- | --- |
| padre | [deuda.md](deuda.md) |
| backend | [`docs/deuda.md`](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/deuda.md) |
| dashboard, mobile, infra, landing | Sin archivo de deuda propio al 15 dic 2026 |
