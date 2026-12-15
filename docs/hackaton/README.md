# Hackatón México

> **En una frase:** En Corto participa en el Hackatón México (pey + AI Builders México), que cierra el **15 de diciembre de 2026**. Esta página dice dónde se demuestra cada criterio y qué falta para calificar.

Se entrega una **demo pública** y un **video de máximo 3 minutos**.

## Criterios y dónde se demuestran

| Criterio | Peso | Dónde se ve | Estado |
| --- | --- | --- | --- |
| **Integración CoDi/pey real en producción** | 30 % | Cobro push y QR, webhook firmado y consulta `PAID`: [el cobro](../arquitectura/cobro.md), [pey](../arquitectura/integraciones/pey.md) | Programado y probado con simuladores. **Falta el primer pago real** en producción |
| **Impacto** | 25 % | El problema de cobrar a mano y creer en capturas: [qué es](../producto/01-que-es.md) | Sin piloto ni métricas reales |
| **Ejecución** | 15 % | Tres superficies, E2E en cada PR, contrato de permisos de base de datos, despliegue con aprobación: [arquitectura](../arquitectura/README.md), [infraestructura](../infraestructura/README.md) | Código en `main`; despliegue sin verificar ([estado](../estado/README.md)) |
| **Experiencia** | 15 % | Chat primero, «Por aprobar», «¡Ya cayó!», el paciente sin instalar nada: [superficies](../producto/04-superficies.md), [recorrido](../producto/02-recorrido.md) | App sin probar en un teléfono |
| **Originalidad** | 15 % | Un equipo con personajes que propone y nunca ejecuta solo; un pago solo cuenta con doble verificación: [el equipo](../producto/03-equipo.md), [confianza](../producto/05-confianza.md) | — |

## Lo que falta para calificar

1. **Un pago real verificado con pey en producción.** Es el 30 %. Requiere la cuenta CoDi productiva, el backend nuevo desplegado con la API v1 encendida y un cobro pequeño consentido.
2. **Demo pública.** La web desplegada con el código de `main` (entrar con Google, chat primero) o, si no se logra, el simulador de la web dicho como tal.
3. **Video de máximo 3 minutos.** Guion en [demo](demo.md).

Si el pago real no se logra antes del cierre, el video lo dice y muestra el simulador. No se presenta un pago simulado como real.

## Más

- [Guion de la demo y preguntas de los jueces](demo.md)
- [Dudas del plan y respuestas (registro histórico, 7–8 dic)](dudas-del-plan.md)
