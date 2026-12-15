# Documentación de En Corto

> **En Corto:** la profesional organiza sus citas y cobros en la app móvil y el dashboard web; el paciente aparta y paga con CoDi por WhatsApp, y «¡Ya cayó!» llega solo cuando el banco confirma el pago.

**Estado honesto:** el código de la app, el dashboard y la API v1 está en `main`, pero producción corre con `API_V1=off`; hoy la app y el dashboard no funcionan en producción y todavía no hay un pago real verificado. Detalle en [tareas](guia/06-tareas.md).

## Guía para todos (sin tecnicismos)

Léela en orden; cada página termina con un enlace a la siguiente.

| # | Página | Qué vas a entender |
| --- | --- | --- |
| 1 | [Qué es En Corto](guia/01-que-es.md) | El problema, la solución, quién usa qué y qué hay hoy |
| 2 | [Cómo funciona, paso a paso](guia/02-como-funciona.md) | Alta, acceso con código, cuenta bancaria, calendario, cobro, pago, «¡Ya cayó!», reagendar y mensajes |
| 3 | [Cómo piensa el asistente](guia/03-asistente.md) | «Tu equipo», el ciclo del asistente, los planes, la memoria y el worker |
| 4 | [Seguridad y datos](guia/04-seguridad.md) | Capas de protección, sesiones, límites de la IA y qué guardamos |
| 5 | [Arquitectura](guia/05-arquitectura.md) | El mapa del sistema y cómo viaja una orden de la app al paciente |
| 6 | [Tareas del proyecto](guia/06-tareas.md) | YC-01 a YC-12 (Phantom), qué está hecho y qué falta para encender la API v1 |
| 7 | [Demo para el hackatón](guia/07-demo-hackaton.md) | Guion de 3 minutos, checklist, preguntas y glosario |

## Vistas interactivas

Diagramas Archify que se abren en el navegador sin servidor: [índice de vistas](archify/index.html) · [cómo actualizarlas](archify/README.md).

## Referencia técnica

Para quien va a leer o cambiar el código: [índice técnico](tecnico/README.md). El contrato de la API v1 vive en el backend: [openapi.yaml](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/openapi.yaml) y [DECISIONS.md](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md). Lo que se está retirando está en [En retiro](tecnico/deuda-arquitectura.md#en-retiro).

## Formato de esta documentación

Todas las páginas de la guía siguen el mismo molde:

1. Título numerado: `# N · Tema`.
2. Una línea **«En una frase»** al inicio.
3. Pasos numerados para los procesos y un diagrama (Mermaid) por idea importante.
4. Tablas para comparar; nada de jerga sin explicarla en el [glosario](guia/07-demo-hackaton.md#glosario).
5. Etiquetas de estado: **Implementado**, **Implementado, apagado en producción** y **Propuesto (sin verificar con dinero real)**.
6. Enlace «Siguiente» al final.
