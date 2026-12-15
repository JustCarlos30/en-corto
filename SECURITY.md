# Seguridad de En Corto

**Superficies:** la profesional usa la app móvil y la web (`/app/`), los dos clientes de la API v1 ([decisiones](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md)); entra solo con Google (D19) y recibe tokens opacos guardados como digest, con refresh que rota y revoca la familia si se reusa. Cada sesión ve solo su consultorio, y el rol de Atlas del api no puede escribir `payment_charges`. WhatsApp es solo del paciente. La sesión web por cookie y `/conectar` siguen en backend `main` como compatibilidad y el PR #30 del backend los quita ([en retiro](docs/estado/deuda.md#en-retiro)). Las rutas de diagnóstico del laboratorio (`/templates`, `/template-tests`) solo responden en `preview`.

**Reporte privado:** avisa a la persona responsable del despliegue por el canal privado del equipo, o usa *Report a vulnerability* en GitHub si está habilitado. Incluye versión, fecha/hora y efecto observado, con datos de prueba. No publiques tokens, enlaces de acceso, cookies, números, CLABE, mensajes ni URIs de Mongo en issues, PR o capturas.

## Controles para integrar un cambio

El [workflow CybOps](https://github.com/JustCarlos30/en-corto-backend/blob/main/.github/workflows/cybops.yml) ejecuta **Gitleaks en todos los PR**, aun si solo cambió documentación. El [selector](https://github.com/JustCarlos30/en-corto-backend/blob/main/.github/workflows/cybops.yml) decide los controles pesados. `main`, el lunes a las 05:41 UTC y la ejecución manual hacen la revisión completa.

| Control | Qué comprueba | Qué hacer si bloquea |
| --- | --- | --- |
| Gitleaks OSS | Secretos en los commits del PR o en todo el historial alcanzable. No sube reportes con coincidencias. | Revisar privadamente el archivo/regla. Si es una credencial, **revocarla o rotarla primero**; luego retirar la exposición y coordinar la limpieza del historial. Borrar la línea no invalida la credencial. |
| CodeQL JS/TS | Análisis estático con `security-extended`. Los resultados se consultan en *Security → Code scanning*. | Corregir el flujo y añadir una regresión al nivel del defecto. Revisar falsos positivos individualmente. Requiere Code Scanning disponible para el repo. |
| Trivy: dependencias e imágenes | Paquetes de producción en `pnpm-lock.yaml`; SO y bibliotecas de las imágenes finales de API/worker según impacto. No publica imágenes. | `HIGH` o `CRITICAL`, incluso sin parche, bloquean. Actualizar o retirar el componente, reconstruir y volver a escanear. Un fallo del escáner o de su base de avisos **no** es un resultado limpio. |
| Mongo real + Vitest | Canje de un uso, caducidad, pertenencia, aislamiento por empresa/modo y cuota atómica compartida entre instancias. | Reproducir con Mongo desechable y reloj de fixture. No apuntar las suites a datos reales. El login con Google y la vinculación tienen pruebas de contrato con Mongo real (`web-login.test.ts`). |

**Activación en GitHub:** habilitar Actions y Code Scanning y exigir el check **`CybOps / resultado`** en la protección de `main`. Para bloquear alertas de CodeQL por severidad, configurar también la regla de resultados de Code Scanning para CodeQL: la subida correcta de un SARIF no significa ausencia de alertas. Las Actions están fijadas por SHA; [Dependabot](.github/dependabot.yml) propone actualizaciones para revisión. El workflow no modifica estas opciones del repositorio por sí solo.

Comandos locales. Desde la raíz de este repo:

```sh
pnpm e2e --flow app-v1
pnpm e2e --flow payments
```

Desde la raíz del repo del backend, con `MONGO_AUTH_TEST_URI` apuntando solo a un Mongo de pruebas:

```sh
pnpm --filter @encorto/adapter-mongo exec vitest run src/business-access.test.ts src/business-exchange-limit.test.ts
```

Localmente, el hook pre-commit corre la misma versión de Gitleaks sobre lo que está en staging y bloquea el commit si encuentra un secreto (`pnpm setup:tools` lo instala; `pnpm secrets:scan` revisa todo el historial). Las versiones, SHA-256 de Gitleaks y Trivy y flags reproducibles están en el workflow. Gitleaks en modo `git` examina commits; para revisar cambios aún sin commit, usar su modo `dir` sobre una copia privada de los archivos versionables con `--redact=100`. Nunca adjuntar el reporte crudo.

## Operación de acceso

- **Quién entra:** una cuenta de Google con correo verificado que ya esté vinculada, que esté en `BUSINESS_OPERATOR_EMAILS` o, con alta abierta, una cuenta nueva en sesión de alta. Detalle: [entrar con Google](docs/arquitectura/entrar-con-google.md).
- **Topes:** `/login/start` y el canje comparten el tope por IP y por consultorio (`AUTH_EXCHANGE_PER_PEER`, `AUTH_EXCHANGE_PER_BUSINESS`); pasado el tope, el login regresa con `limite`. Usar la misma configuración en todas las réplicas.
- **Cerrar sesiones:** en Ajustes → Sesiones abiertas, o `DELETE /v1/auth/sessions/{id}`. Si alguien reusa un refresh viejo, se revoca toda la familia.
- **Retirar a una operadora fija:** quitar su correo de `BUSINESS_OPERATOR_EMAILS` (o su teléfono de `BUSINESS_OPERATOR_PHONES`) y desplegar api y worker.
- **Ante una alerta:** revisar tasas agregadas de `429`/`503`, latencia y salud de Mongo sin guardar cuerpos, cabeceras de autenticación ni códigos. No desactivar el control para restaurar el servicio. Para exposición de secretos, rotarlos con el proveedor y redistribuirlos por el gestor de secretos.

## Antes de usar datos reales

Para un ensayo sintético completo: `pnpm e2e --all` mantiene un solo stack aislado sin llamar a proveedores. Una prueba con proveedores reales se describe en [WhatsApp del paciente](docs/arquitectura/paciente-whatsapp.md#cómo-probar) y acredita por separado la aceptación del proveedor y la recepción en el teléfono.

La imagen final contiene Node y las dependencias del servicio, sin gestores de paquetes. API y worker se ejecutan como usuario no root, con raíz de solo lectura, sin capacidades Linux y sin escalada de privilegios. El worker usa un `tmpfs` para su entrega privada de pruebas en `preview`.

En `live` el cliente Mongo exige **TLS con CA y hostname verificados y credenciales SCRAM** antes de conectar. En Compose se pueden inyectar `API_MONGO_URI` y `WORKER_MONGO_URI` de cuentas distintas; el fallback `MONGO_URI` de desarrollo no satisface el control de `live`. El operador debe habilitar la autorización del servidor, limitar los permisos de cada cuenta (incluida la creación de índices usada al arrancar), mantener Mongo fuera de Internet, configurar el proxy HTTPS, cifrar disco y backups y **ensayar una restauración**. Configurar alertas y retención con responsables reales; los escáneres de CI no acreditan estas tareas del entorno. Ver [mapa de datos](docs/arquitectura/datos.md).
