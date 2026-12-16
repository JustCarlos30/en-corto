# Estado del proyecto

> **Revisado el 15 de diciembre de 2026 (noche)** contra `main` de cada repo (backend en `55647ac`, dashboard en `4543871`, mobile en `46c8985`, infra en `801fa45`, landing en `f0c0d08`). Lo que se sabe de producción y no se ve en el código lo reporta el equipo y está marcado así. Lo que no se pudo comprobar dice **sin verificar**.

**En corto:** En Corto está en producción. La profesional entra con Google a la web (`https://api.en-corto.com/app/`) o a la app de Android ([descarga](https://github.com/JustCarlos30/en-corto-mobile/releases/latest/download/en-corto.apk)); el paciente recibe las plantillas de WhatsApp aprobadas por Meta. **No hay registro en los repos de un pago real verificado con pey** (sin verificar).

## Dónde está

| Qué | Dónde |
| --- | --- |
| Sitio público | `https://en-corto.com`, con «Descarga la app» y «Entra al panel» |
| Web de la profesional (panel) | `https://api.en-corto.com/app/`. La URL vieja de CloudFront ya no sirve para entrar |
| API v1 y webhooks | `https://api.en-corto.com` |
| App Android 1.0.0 (versionCode 1) | [Releases de en-corto-mobile](https://github.com/JustCarlos30/en-corto-mobile/releases/latest), archivo `en-corto.apk` (tag `app-1.0.0`). Se compiló en local y apunta a `https://api.en-corto.com`. No hay versión de iOS |

## En producción (reportado por el equipo, 15 dic 2026)

| Qué | Detalle |
| --- | --- |
| Entrar con Google | Cualquier cuenta de Google. En la web, «Entrar con correo» solo aparece si hay usuarios de prueba configurados (D23 del backend) |
| API v1 | Encendida: la web y la app trabajan sobre ella |
| Plantillas de WhatsApp | Aprobadas por Meta y configuradas (es_MX, Utilidad): `confirmacion_cita`, `cita_apartado`, `recordatorio_cita`, `recordatorio_confirmacion` y `pago_confirmado`. Tabla en [WhatsApp del paciente](../arquitectura/paciente-whatsapp.md#plantillas-o-ventana-de-24-h) |
| Cuenta de cobro | `BANK_ROUTING=on`: el cobro va a la CLABE propia ya activa y, si no hay, a la de la plataforma. El modo `required` existe en el código pero no está encendido |
| Palabras por giro | La app y la web dicen paciente y consulta, cliente y cita, o alumno y clase según el giro del negocio; la landing dice cliente y cita para todos |

## Integrado hoy en el backend

| PR | Decisión | Qué cambia |
| --- | --- | --- |
| #44 | D32 | Corregir una cita en el chat cancela el cobro que dejó vivo el plan corregido (mismo paciente, sin nada creado en pey) |
| #44 | D33 | Si pey rechaza el push CoDi, al paciente se le ofrece QR u otro número en el mismo cobro |
| #44 | D34 | «¡Ya cayó!» por la plantilla `pago_confirmado` con 4 variables: alias, importe y cuántos de los cobros de hoy van pagados («van X de N») |
| #46 | — | `BANK_ROUTING=required`: sin CLABE propia activa no se cobra y el paciente solo confirma asistencia. Producción corre `on` |
| #47 | D35 | Plantilla de invitación por día: cita de hoy → `confirmacion_cita`; otro día → `cita_apartado`. El aviso de cita sin confirmar espera 30 min después de la invitación y no le escribe a quien ya contestó |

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

## Sin verificar o pendiente en real

| Qué | Qué falta |
| --- | --- |
| Cobro CoDi real con pey | Un primer pago real verificado de punta a punta, con evidencia (sin verificar) |
| Notificaciones push | La APK 1.0.0 se compiló sin EAS; el push necesita `extra.eas.projectId`, Firebase y el token de Expo en el worker ([push](https://github.com/JustCarlos30/en-corto-mobile/blob/main/docs/push.md)). Sin verificar en un teléfono |
| Firma de la APK | Va firmada con la llave de depuración de la plantilla de Expo; una llave propia es pendiente |
| Google Calendar | Primera conexión real (sin verificar) |
| E2E de entrar con Google | El E2E entra con el código de `preview`; no hay recorrido que simule Google |

## Pendiente

1. **Primer pago real verificado** con pey, de punta a punta, y el video del hackatón con ese cobro ([hackatón](../hackaton/README.md)).
2. **Push en la app**: proyecto de EAS, Firebase y una APK nueva (cómo publicarla: README de [en-corto-mobile](https://github.com/JustCarlos30/en-corto-mobile)).
3. Quitar en infra los permisos y variables que el backend ya no usa (lista en `docs/deuda.md` del backend).
4. Regenerar las vistas de Archify desactualizadas ([lista](../archify/README.md#vistas-desactualizadas)).

## Deuda por repo

| Repo | Dónde |
| --- | --- |
| padre | [deuda.md](deuda.md) |
| backend | [`docs/deuda.md`](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/deuda.md) |
| dashboard, mobile, infra, landing | Sin archivo de deuda propio al 15 dic 2026 |
