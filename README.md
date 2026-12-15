# En Corto

**Un equipo de agentes para profesionales independientes en México.** Terapeutas, dentistas, nutriólogas: la profesional platica con su equipo desde la app o la web. El equipo lleva su agenda, recuerda, y le propone citas, cobros con CoDi, recordatorios y mensajes. Nada que toque a un paciente o a un cobro se hace sin su «sí». Sus pacientes no instalan nada: reciben todo por WhatsApp y pagan con CoDi. Cuando el banco confirma el pago, a ella le llega **«¡Ya cayó!»**.

## Para quién

Para quien trabaja por su cuenta y cobra cita por cita, y hoy manda su CLABE a mano y le cree a una captura de «ya te pagué».

## Cómo funciona, en 5 pasos

```mermaid
flowchart LR
    accTitle: En Corto en cinco pasos
    accDescr: La profesional pide, su equipo propone, ella aprueba, el paciente paga por WhatsApp con CoDi y, cuando el banco confirma, llega «¡Ya cayó!».
    A["1 · Ella pide<br/>en la app o la web"] --> B["2 · Su equipo<br/>propone"] --> C["3 · Ella dice «sí»"] --> D["4 · El paciente paga<br/>con CoDi por WhatsApp"] --> E["5 · El banco confirma:<br/>«¡Ya cayó!»"]
```

1. **Pide**, como le escribiría a una asistente: «cóbrales el anticipo a las citas de mañana».
2. **Su equipo propone**: a quién, cuánto y cuándo. Queda **por aprobar**.
3. **Ella dice «sí»** (o no). Sin su «sí» no sale nada.
4. **El paciente recibe su cita y su cobro por WhatsApp** y paga con CoDi desde la app de su banco.
5. **El banco confirma** y a ella le llega «¡Ya cayó!». Una captura de pantalla nunca cuenta.

Paso a paso, con el lado del paciente: [el recorrido](docs/producto/02-recorrido.md).

## Tres superficies

| Quién | Dónde | Qué hace ahí |
| --- | --- | --- |
| La profesional | **App móvil** y **web** | Chat con su equipo, Feed, Finanzas, Conectores, Apariencia y «Creación de contenido» (próximamente). Entra con Google |
| El paciente | **WhatsApp** | Su cita y su cobro, recordatorios, ayuda para activar CoDi, cambiar de horario, darse de baja |

## Su equipo

**En Corto** (la nube) platica con ella y arma la propuesta. **La Agenda** lleva las citas. **El Recordatorio** le escribe solo a quien no ha pagado. **Memoria** guarda lo que ella le pide recordar (y ella puede borrarlo). **Quién es quién** averigua de qué paciente habla. **El Banco** confirma los pagos; no es inteligencia artificial: solo cuenta lo que el banco confirma. Ella elige cómo habla su equipo con el **alma del equipo**. Más: [el equipo](docs/producto/03-equipo.md).

## Lo que nunca hace

- Cobrar o escribirle a un paciente sin el «sí» de la profesional.
- Dar por pagado algo que el banco no confirmó.
- Escribirle a un paciente que no dio permiso o escribió BAJA.
- Guardar el dinero: va de la cuenta del paciente a la de ella.

Más: [confianza y seguridad](docs/producto/05-confianza.md).

## Estado, sin maquillaje

Todo está programado y probado con simuladores. **Todavía no hay un pago real verificado** con pey. El código nuevo (chat primero, entrar con Google, alma) está en `main` de cada repo, pero no hay evidencia de que esté desplegado en producción; la app no se ha probado en un teléfono y las notificaciones push requieren cuentas de Expo y Firebase sin configurar. Detalle fechado: [estado](docs/estado/README.md). Hackatón: [criterios y lo que falta](docs/hackaton/README.md).

---

## Para quien construye

**Toda la documentación:** [docs/](docs/README.md), en orden de guion. **Reglas para personas y agentes de código:** [AGENTS.md](AGENTS.md).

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
