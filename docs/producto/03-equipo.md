# 3 · El equipo que cobra

> **En una frase:** el cobro CoDi lo trabaja un equipo con nombres propios; cada uno tiene una sola tarea, aparece en el chat cuando le toca y ninguno hace nada sin el «sí» de la profesional.

## Quién es quién

| Personaje | Su parte del cobro | Qué nunca hace |
| --- | --- | --- |
| **La Agenda** | Lee las citas del día: de ahí sale a quién hay que cobrarle. Si ella aprueba, crea o mueve citas | Crear o mover una cita sin su aprobación |
| **Quién es quién** | Averigua de qué paciente se trata y a qué celular va el cobro. Si hay dos Luis, pregunta cuál | Adivinar a quién cobrarle |
| **En Corto** (la nube) | Platica con ella, arma la propuesta de cobros y se la deja por aprobar | Cobrar o escribirle a un paciente sin su «sí» |
| **El Banco** | Confirma cada pago con el banco. **No es inteligencia artificial**: solo cuenta lo que el banco confirma | Dar por pagado un cobro por una captura o un «ya pagué» |
| **El Recordatorio** | Le escribe solo a quien todavía no paga | Escribirle a quien ya pagó o a quien no dio permiso |
| **Memoria** | Guarda lo que ella le pide recordar («el anticipo siempre es de $200») | Guardar algo que ella no aprobó |

Los textos salen de la tabla del equipo en la app y en la web (`src/lib/agents.ts` de cada cliente). Las dos versiones dicen lo mismo con palabras un poco distintas.

## Cómo trabajan un cobro

```mermaid
flowchart LR
    accTitle: Cómo trabaja el equipo un cobro
    accDescr: La profesional pide cobrar; En Corto arma la propuesta con ayuda de La Agenda, Quién es quién y Memoria; ella aprueba; sale el cobro CoDi; El Banco espera la confirmación y avisa «¡Ya cayó!»; El Recordatorio le escribe solo a quien falta.
    P["👩‍⚕️ «Cobra mis<br/>citas de hoy»"] --> N["En Corto<br/>arma la propuesta"]
    A["La Agenda"] -.-> N
    Q["Quién es quién"] -.-> N
    Me["Memoria"] -.-> N
    N --> S{"¿Ella dice sí?"}
    S -->|Sí| X["Sale el cobro CoDi<br/>de cada cita"]
    S -->|No| F["No pasa nada"]
    X --> B["El Banco<br/>espera la confirmación"]
    B -->|Pagó| Y["«¡Ya cayó!»<br/>cita apartada"]
    B -->|Falta| R["El Recordatorio<br/>(con su «sí»)"]
```

## Lo que ella ve y controla

- **Quién hizo qué:** cada paso de una propuesta va firmado por el personaje que le toca. Se ve cómo se arma el cobro, no solo el resultado.
- **Por aprobar:** lo que su equipo le propone y espera su «sí».
- **Lo que ha hecho tu equipo:** el historial de lo que se hizo.
- **Memoria visible y borrable:** en Ajustes ve todo lo que su equipo recuerda y puede **olvidar** cualquier dato.
- **El alma de tu equipo:** cómo habla su equipo. Elige la voz (cercana, formal o directa), si trata de tú o de usted, una presentación corta y reglas propias («no agendo domingos»). El alma cambia cómo se escribe; **no** cambia la regla de aprobación, los mensajes fijos de WhatsApp ni cómo se confirma un pago.

## Cómo está hecho por dentro

Para quien quiera saberlo: el equipo es la forma en que la app presenta el trabajo. En el servidor hay **un asistente** con herramientas de solo lectura que arma propuestas; cada paso de la propuesta se muestra con el personaje que le toca (cobrar y mensajes → En Corto, citas → La Agenda, recordatorios → El Recordatorio, recordar → Memoria, pacientes → Quién es quién). El Banco es una regla del servidor, no un modelo de IA. Detalle: [arquitectura](../arquitectura/README.md).

Siguiente: [qué pasa en cada superficie →](04-superficies.md)
