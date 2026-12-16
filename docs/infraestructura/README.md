# Infraestructura

> **En una frase:** En Corto corre en AWS (dos contenedores: api y worker) con MongoDB Atlas; cada repo publica su parte al integrar a `main`, y los pasos que tocan producción piden aprobación.

Esta página describe **roles, no valores**: no hay ids de cuenta, ARN, nombres de buckets ni dominios del despliegue real (el repo es público). El detalle operativo (comandos, perfiles, variables) vive en el repo de infraestructura: [en-corto-infra `docs/tecnico/aws.md`](https://github.com/JustCarlos30/en-corto-infra/blob/main/docs/tecnico/aws.md).

## Qué corre en AWS

```mermaid
flowchart LR
    accTitle: Qué corre en AWS
    accDescr: Las personas llegan por CloudFront; la API está detrás de un ALB con WAF; api y worker son servicios ECS Fargate; los sitios estáticos salen de buckets S3 privados; los datos viven en MongoDB Atlas.
    persona(["Profesional y visitantes"])
    prov(["Kapso y pey<br/>(webhooks)"])
    subgraph aws["AWS"]
        cfapi["CloudFront<br/>de la API"]
        cfsite["CloudFront<br/>de la landing"]
        waf["WAF"] --- alb["ALB"]
        subgraph ecs["ECS Fargate"]
            api["api"]
            worker["worker"]
        end
        s3app[("S3 privado<br/>dashboard /app/")]
        s3site[("S3 privado<br/>landing")]
        sec[("Secrets Manager")]
        ecr[("ECR<br/>imágenes")]
    end
    atlas[("MongoDB Atlas")]
    persona --> cfapi
    persona --> cfsite --> s3site
    prov --> cfapi
    cfapi -->|"/app/*"| s3app
    cfapi -->|"/v1/*, /webhooks/*"| alb --> api
    api --> atlas
    worker --> atlas
    sec -.-> api
    sec -.-> worker
    ecr -.-> ecs
```

| Pieza | Qué hace | Stack de Terraform |
| --- | --- | --- |
| Estado y accesos | Bucket del estado de Terraform, proveedor OIDC de GitHub y un rol por tarea de CI y por operador. Sin llaves de larga duración; sesiones de una hora como máximo. | `bootstrap` |
| Red y entrada | VPC por defecto sin NAT. CloudFront delante; el ALB solo acepta a CloudFront y solo reenvía las rutas públicas (lo demás, 404). WAF con reglas administradas, límites por IP y revisión de cabeceras de los webhooks. | `foundation` |
| Contenedores | Clúster ECS, repositorios ECR (etiquetas inmutables) y logs de CloudWatch. | `foundation` |
| Secretos | Solo los contenedores; los valores se cargan fuera de Terraform. Cada servicio lee solo los suyos: la api, los de **verificar** firmas; el worker, los de **enviar** y **cobrar**. | `foundation` |
| Dashboard | Bucket privado servido en `/app/*` del **mismo origen** que la API (sin CORS). | `foundation` |
| Dominio propio | Con dominio configurado, la API sale en `api.<raíz>` y la landing en la raíz y en `www`. CloudFront sigue delante (WAF, `/app/*`); el dominio solo agrega certificados ACM y alias en Route 53. Producción usa esta variante (direcciones públicas en [estado](../estado/README.md#dónde-está)). | `foundation`, `site` |
| Base de datos | Clúster Atlas M0, un usuario y un **rol propio por proceso** (api, worker) con permisos por colección. | `atlas` |
| Servicios | Definiciones de tarea y servicios Fargate de api y worker, con imágenes fijadas por digest y reversión automática si la nueva no queda sana. | `runtime` |
| Landing | Bucket privado y su propia distribución de CloudFront. | `site` |

La app móvil **no** se despliega en AWS: la APK de Android se compila a mano (prebuild + Gradle en local; EAS queda como opción) y se publica como release de GitHub en en-corto-mobile ([cómo](https://github.com/JustCarlos30/en-corto-mobile#readme), [push](https://github.com/JustCarlos30/en-corto-mobile/blob/main/docs/push.md)). No hay alarmas ni presupuestos configurados.

## De un merge a producción

Todo entra a `main` por PR desde una rama de trabajo. Al integrar a `main`:

```mermaid
flowchart TD
    accTitle: Cómo llega un cambio a producción
    accDescr: Backend publica imágenes y avisa a infra; infra aplica runtime con aprobación. Dashboard y landing suben su build a S3 e invalidan CloudFront. La app móvil se compila a mano.
    be["merge en<br/>en-corto-backend"] --> img["release-images:<br/>build api y worker,<br/>push a ECR"]
    img -->|"aviso images-published"| rt["infra: release-runtime<br/>(aprobación)<br/>aplica runtime + smoke"]
    inf["merge en<br/>en-corto-infra"] --> plan["infra-check:<br/>¿cambió foundation o site?"] --> ap["release-infra<br/>(aprobación)<br/>aplica lo que cambió"]
    da["merge en<br/>en-corto-dashboard"] --> dab["pnpm check + build<br/>sube a S3 /app/<br/>invalida CloudFront"]
    la["merge en<br/>en-corto-landing"] --> lab["build Astro<br/>sube a S3<br/>invalida CloudFront"]
    mo["merge en<br/>en-corto-mobile"] --> mob["solo PR checks;<br/>APK a mano y release en GitHub"]
    pa["merge en<br/>en-corto (padre)"] --> pab["nada se despliega:<br/>solo fija qué versiones van juntas"]
```

| Repo | Workflow al integrar a `main` | Environment de GitHub | Qué hace |
| --- | --- | --- | --- |
| backend | `release.yml` (ignora cambios solo en Markdown) | `release-images` | Construye las imágenes de api y worker, las sube a ECR con el SHA del commit y manda el aviso `images-published` a infra con los digests. Si falta el token de ese aviso, solo deja una advertencia y hay que lanzar el release de infra a mano. No corre pruebas: las corrió el PR. |
| infra | `release.yml` (push a `main`, aviso de backend o manual) | `infra-plan`, `release-infra`, `release-runtime` | `infra-check` planea `foundation` y `site`; `infra` aplica solo lo que cambió; `runtime` aplica los servicios con las imágenes recibidas y corre pruebas de humo. |
| dashboard | `release.yml` | `release-dashboard` | `pnpm check` (incluye el build con base `/app/`), sube al bucket del dashboard (primero lo nuevo, al final borra lo viejo) e invalida `/app/*`. |
| landing | `release.yml` | `release-site` | Build de Astro, sube al bucket de la landing e invalida CloudFront. |
| mobile | — | — | No hay release automático. La APK se compila a mano y se sube con `gh release create app-X.Y.Z` (archivo `en-corto.apk`). |
| padre | — | — | Corre PR checks y E2E; no despliega. |

Según la documentación de infra, los environments `release-images`, `release-runtime`, `release-infra` y `release-dashboard` están limitados a `main` y piden un revisor. Que esa protección esté configurada en GitHub **no se puede verificar desde el código** (sin verificar).

## Pasos a mano

Algunas cosas nunca las hace el CI, a propósito:

1. **`bootstrap`**: lo aplica una persona administradora con MFA, porque crea los roles que usa el CI.
2. **Roles de Atlas**: un cambio en los permisos por colección (`aws/atlas/users.tf` de infra) se aplica **a mano y antes** de desplegar el código que lo necesita. El release nunca toca Atlas. El repo padre tiene una prueba de contrato (`contracts/atlas-roles.test.mjs`) que compara las colecciones del backend con esos roles.
3. **Valores de los secretos**: se cargan con un rol de operador que puede escribirlos pero no leerlos. Después de cambiar uno hay que subir `secrets_revision` y volver a desplegar runtime.
4. **Variables de runtime**: viven en una variable del environment `release-runtime` (`RUNTIME_TFVARS_JSON`), fuera del repo. Ahí están, por ejemplo, el interruptor de la API v1 (`api_v1`), los nombres de plantillas y los modos de cobro. **El valor real no se ve desde el código** (sin verificar).
5. **Webhooks de proveedores**: en Kapso y en pey se configura a mano la URL pública de `/webhooks/kapso` y `/webhooks/pey`.
6. **App móvil**: compilar la APK y publicar el release. Para el push hacen falta cuenta de Expo y proyecto de Firebase y, para iOS, cuenta de Apple Developer; la APK 1.0.0 se compiló sin ellas ([estado](../estado/README.md)).

## Ver también

- [Arquitectura](../arquitectura/README.md): qué hace cada proceso.
- [Seguridad y CybOps](../../SECURITY.md): controles de CI y operación.
- Detalle operativo: [en-corto-infra](https://github.com/JustCarlos30/en-corto-infra/blob/main/README.md).
