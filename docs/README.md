# Documentación de En Corto

> **En corto:** una nueva forma de cobrar con CoDi. En Corto le cobra a toda la agenda de una profesional, cita por cita: ella aprueba en su app, el paciente paga con CoDi desde su banco y el dinero va directo a la cuenta de ella. Solo cuando el banco confirma, la cita queda apartada y le llega «¡Ya cayó!». Un equipo de agentes hace el trabajo; nada sale sin su «sí».

Léela como un guion: primero **qué es**, luego **cómo está hecho**, luego **dónde corre**, al final **qué falta**.

**Para probarlo:** la web de la profesional está en `https://api.en-corto.com/app/` y la app de Android se descarga de [Releases](https://github.com/JustCarlos30/en-corto-mobile/releases/latest/download/en-corto.apk). Se entra con Google.

## Acto 1 · El producto (sin tecnicismos)

| # | Página | Qué vas a entender |
| --- | --- | --- |
| 1 | [Qué es y para quién](producto/01-que-es.md) | Cobrar con CoDi a quien no tienes enfrente: el problema y la solución |
| 2 | [El recorrido de una cita y un cobro](producto/02-recorrido.md) | Paso a paso, de la profesional y del paciente |
| 3 | [El equipo que cobra](producto/03-equipo.md) | La parte del cobro que hace cada uno: La Agenda, Quién es quién, En Corto, El Banco, El Recordatorio y Memoria |
| 4 | [Qué pasa en cada superficie](producto/04-superficies.md) | App, web y WhatsApp, pantalla por pantalla |
| 5 | [Lo que nunca hace](producto/05-confianza.md) | Confianza, seguridad y datos en lenguaje llano |
| 6 | [Cómo sería como negocio](producto/06-negocio.md) | **Propuesta sin decidir** |

## Acto 2 · Cómo está hecho

| Página | Qué explica |
| --- | --- |
| [Arquitectura](arquitectura/README.md) | Quién habla con quién, las piezas y la regla de oro |
| [El cobro, de la propuesta a «¡Ya cayó!»](arquitectura/cobro.md) | Secuencia completa y regla de verificación |
| [WhatsApp del paciente](arquitectura/paciente-whatsapp.md) | Flujo, plantillas, ventana de 24 h, BAJA |
| [Entrar con Google](arquitectura/entrar-con-google.md) | Login de la web y de la app, tokens |
| [Mapa de datos](arquitectura/datos.md) | Colecciones y quién puede escribirlas |
| [Código del backend](arquitectura/codigo.md) | Capas y paquetes |
| [Integraciones](arquitectura/README.md#integraciones) y [decisiones históricas](arquitectura/README.md#decisiones-históricas-adr) | Kapso, pey, CEP, Google; ADR 0014–0020 |
| [Atlas visual (Archify)](archify/README.md) | Vistas interactivas; varias **desactualizadas** |

## Acto 3 · Dónde corre

| Página | Qué explica |
| --- | --- |
| [Infraestructura](infraestructura/README.md) | Qué corre en AWS, cómo llega un merge a producción y los pasos a mano |
| [Seguridad y CybOps](../SECURITY.md) | Controles de CI y operación |
| [E2E por recorrido](desarrollo/e2e.md) | Qué pruebas de punta a punta corre cada cambio |
| [AGENTS.md](../AGENTS.md) | Cómo se trabaja en estos repos (personas y agentes de código) |

## Acto 4 · Qué falta

| Página | Qué explica |
| --- | --- |
| [Estado (15 dic 2026)](estado/README.md) | Dónde están la web, la app y la API en producción, qué está probado y qué falta |
| [Deuda](estado/deuda.md) | Deuda de este repo, lo retirado y enlaces a la deuda de cada repo |
| [Hackatón](hackaton/README.md) | La apuesta, cómo se usa la API de pey, criterios y qué falta para calificar |
| [Texto de la entrega](hackaton/entrega.md) | La descripción de máximo 500 palabras |
| [Guion de la demo](hackaton/demo.md) | Video de 3 minutos, preguntas de los jueces y glosario |

## Cómo escribir aquí

- Primero el cobro con CoDi, luego el equipo. Mensaje, ejemplo y vocabulario: [marca](marca.md).
- Español de México, frases cortas, sin superlativos.
- Lo que no se pudo comprobar en el código dice **sin verificar**.
- Una página por tema; si un tema ya tiene página, se edita esa.
- Diagramas en Mermaid, pequeños y con etiquetas en español.
- `pnpm docs:check` revisa los enlaces.
