# En Corto

**Una nueva forma de cobrar con CoDi: En Corto le cobra a toda tu agenda y el pago aparta la cita.**

CoDi ya resuelve el cobro a quien tienes enfrente. En Corto cobra con CoDi a quienes **no** están enfrente: los pacientes de tu agenda. La profesional dice «sí» en su app; a cada paciente le llega su cobro CoDi y lo paga desde la app de su banco; el dinero va directo a la cuenta de ella. Solo cuando el banco confirma, la cita queda apartada y a ella le llega **«¡Ya cayó!»**.

> Hecho para el **Hackatón México** (pey + AI Builders México, cierre 15 dic 2026). Los cobros CoDi salen por la API de [pey](https://docs.pey.mx). Criterio por criterio: [hackatón](docs/hackaton/README.md).

## El problema: cobrar a quien no tienes enfrente

Mariana es nutrióloga. Hoy tiene 12 citas de $550. Mientras atiende a un paciente, los otros 11 siguen sin pagar. Hoy cobra así: manda su CLABE por WhatsApp, espera, recibe una captura de «ya te pagué» y abre su banco para ver si es cierto. Doce veces.

*Mariana, sus pacientes y los montos son un ejemplo ficticio.*

## Un cobro CoDi, de tu «sí» a «¡Ya cayó!»

```mermaid
flowchart LR
    accTitle: Un cobro CoDi con En Corto en cinco pasos
    accDescr: La profesional pide cobrar su agenda, su equipo propone un cobro por cita, ella aprueba, cada paciente paga con CoDi desde su banco y, cuando el banco confirma, la cita queda apartada y a ella le llega «¡Ya cayó!».
    A["1 · «Cobra mis<br/>citas de hoy»"] --> B["2 · Su equipo propone<br/>un cobro por cita"] --> C["3 · Ella dice «sí»"] --> D["4 · Cada paciente paga<br/>con CoDi en su banco"] --> E["5 · El banco confirma:<br/>cita apartada y «¡Ya cayó!»"]
```

1. **Pide**, como le escribiría a una asistente: «cobra mis citas de hoy».
2. **Su equipo propone** un cobro CoDi por cita: a quién, cuánto y cuándo. Queda **por aprobar**.
3. **Ella dice «sí»** (o no). Sin su «sí» no sale ningún cobro.
4. **El paciente paga con CoDi.** Por WhatsApp elige anticipo o total y cómo pagar: notificación a su celular o código QR. Paga desde la app de su banco, sin instalar nada. Si nunca ha usado CoDi, ahí mismo le enseñan a activarlo.
5. **El banco confirma.** La cita queda apartada, el paciente recibe su comprobante y a ella le llega «¡Ya cayó!». El contador sube: «Van 11 de 12».

Paso a paso, con el lado del paciente: [el recorrido](docs/producto/02-recorrido.md).

## Qué hace CoDi aquí

| Con CoDi, En Corto… | Cómo |
| --- | --- |
| **Cobra la agenda** | Un cobro CoDi por cita, por notificación (push) o QR, creado con la API de pey |
| **Aparta citas** | Anticipo o total: el pago que el banco confirma es lo que aparta la cita |
| **Verifica contra el banco** | Aviso firmado de pey **y** consulta que confirma el mismo cobro como pagado. Una captura nunca cuenta |
| **Recuerda solo a quien falta** | Nunca a quien ya pagó ni a quien no dio permiso |
| **Suma gente a CoDi** | Le enseña a activarlo en su banco a quien nunca lo ha usado |
| **No toca el dinero** | Va de la cuenta del paciente a la CLABE de la profesional. En Corto coordina, no guarda |

Versión técnica: [el cobro, de la propuesta a «¡Ya cayó!»](docs/arquitectura/cobro.md) y [pey](docs/arquitectura/integraciones/pey.md).

## El equipo que cobra

El cobro lo trabaja un equipo con nombres propios, y cada uno aparece en el chat cuando le toca. **Quién es quién** averigua a qué paciente cobrarle. **La Agenda** lee las citas del día. **En Corto** (la nube) arma la propuesta y se la deja por aprobar. **El Recordatorio** le escribe solo a quien falta. **Memoria** guarda lo que ella le pide recordar. **El Banco** confirma los pagos; no es inteligencia artificial: solo cuenta lo que el banco confirma. Más: [el equipo](docs/producto/03-equipo.md).

## Dónde vive

| Quién | Dónde | Qué hace ahí |
| --- | --- | --- |
| La profesional | **App móvil** ([Android, descarga](https://github.com/JustCarlos30/en-corto-mobile/releases/latest/download/en-corto.apk)) y **web** (`https://api.en-corto.com/app/`) | Pide, aprueba y ve caer cada pago. Entra con su cuenta de Google |
| El paciente | **WhatsApp** y **la app de su banco** | Recibe su cita, paga con CoDi, pide cambio de horario o se da de baja |

## Lo que nunca hace

- Cobrar o escribirle a un paciente sin el «sí» de la profesional.
- Cobros en masa: cada cobro es de una cita que el paciente ya tiene, y solo a quien dio permiso.
- Dar por pagado algo que el banco no confirmó.
- Guardar el dinero: va de la cuenta del paciente a la de ella.

Más: [confianza y seguridad](docs/producto/05-confianza.md).

## Estado, sin maquillaje

Hoy en producción (15 dic 2026): la web en `https://api.en-corto.com/app/`, la app de Android 1.0.0 en [Releases](https://github.com/JustCarlos30/en-corto-mobile/releases/latest), el sitio en `https://en-corto.com` y las plantillas de WhatsApp aprobadas por Meta. Todo está probado con simuladores en cada PR. **No hay registro en los repos de un pago real verificado** con pey, y las notificaciones push de la app están sin verificar. Detalle fechado: [estado](docs/estado/README.md).

---

## Para quien construye

**Toda la documentación:** [docs/](docs/README.md), en orden de guion. **Cómo se nombra y se cuenta En Corto:** [marca](docs/marca.md). **Reglas para personas y agentes de código:** [AGENTS.md](AGENTS.md).

| Quiero ver… | Ir a |
| --- | --- |
| Cómo está hecho | [Arquitectura](docs/arquitectura/README.md) |
| Dónde corre y cómo se despliega | [Infraestructura](docs/infraestructura/README.md) |
| Qué prueba cada cambio | [E2E](docs/desarrollo/e2e.md) y [SECURITY.md](SECURITY.md) |
| El contrato de la API v1 | [openapi.yaml](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/openapi.yaml) y [DECISIONS.md](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md) del backend |

Este es el **repo padre**: une con git submodules un repo por pieza y guarda lo que cruza entre ellas (documentación, recorridos E2E y contratos). Cada pieza se desarrolla y despliega en su repo.

| Carpeta | Repo | Qué es |
| --- | --- | --- |
| `backend/` | [en-corto-backend](https://github.com/JustCarlos30/en-corto-backend) | api + worker (TypeScript, MongoDB) |
| `dashboard/` | [en-corto-dashboard](https://github.com/JustCarlos30/en-corto-dashboard) | Web de la profesional (React + Vite) |
| `mobile/` | [en-corto-mobile](https://github.com/JustCarlos30/en-corto-mobile) | App de la profesional (Expo) |
| `landing/` | [en-corto-landing](https://github.com/JustCarlos30/en-corto-landing) | Sitio público (Astro) |
| `infra/` | [en-corto-infra](https://github.com/JustCarlos30/en-corto-infra) | Terraform para AWS y MongoDB Atlas |

```sh
git clone --recursive https://github.com/JustCarlos30/en-corto.git
cd en-corto
pnpm install && pnpm setup:tools
pnpm check        # lint, tipos, contratos, selector E2E y enlaces (necesita los submódulos)
pnpm e2e --all    # sistema completo con simuladores: sin mensajes ni dinero reales (Docker)
```

Requisitos: Node 22, pnpm 9 y Docker Compose.
