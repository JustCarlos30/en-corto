# 3 · El equipo

> **En una frase:** la profesional le habla a un equipo con nombres propios; cada uno se encarga de una parte del trabajo y ninguno hace nada sin su «sí».

## Quién es quién

| Personaje | Qué hace | Qué nunca hace |
| --- | --- | --- |
| **En Corto** (la nube) | Platica con ella, arma la propuesta y se la deja por aprobar | Cobrar o escribirle a un paciente sin su «sí» |
| **La Agenda** | Lee sus citas; si ella aprueba, crea o mueve citas | Crear o mover una cita sin su aprobación |
| **El Recordatorio** | Le escribe solo a quien todavía no paga | Escribirle a quien no dio permiso |
| **Memoria** | Guarda lo que ella le pide recordar («el anticipo siempre es de $200») | Guardar algo que ella no aprobó |
| **Quién es quién** | Averigua de qué paciente habla. Si hay dos Luis, pregunta cuál | Adivinar a quién cobrarle |
| **El Banco** | Confirma los pagos con el banco. **No es inteligencia artificial**: solo cuenta lo que el banco confirma | Dar por pagado un cobro por una captura o un «ya pagué» |

Los textos salen de la tabla del equipo en la app y en la web (`src/lib/agents.ts` de cada cliente). Las dos versiones dicen lo mismo con palabras un poco distintas.

## Cómo trabajan juntos

```mermaid
flowchart LR
    accTitle: Cómo trabaja el equipo
    accDescr: La profesional pide; En Corto arma la propuesta con ayuda de Quién es quién, La Agenda y Memoria; ella aprueba; se ejecuta; El Banco confirma el pago y avisa «¡Ya cayó!».
    P["👩‍⚕️ Ella pide"] --> N["En Corto<br/>arma la propuesta"]
    Q["Quién es quién"] -.-> N
    A["La Agenda"] -.-> N
    Me["Memoria"] -.-> N
    N --> S{"¿Ella dice sí?"}
    S -->|Sí| X["Se hace: cobro, cita,<br/>recordatorio o mensaje"]
    S -->|No| F["No pasa nada"]
    X --> B["El Banco<br/>espera la confirmación"]
    B --> Y["«¡Ya cayó!»"]
```

## Lo que ella ve y controla

- **Por aprobar:** lo que su equipo le propone y espera su «sí».
- **Lo que ha hecho tu equipo:** el historial de lo que se hizo.
- **Memoria visible y borrable:** en Ajustes ve todo lo que su equipo recuerda y puede **olvidar** cualquier dato.
- **El alma de tu equipo:** cómo habla su equipo. Elige la voz (cercana, formal o directa), si trata de tú o de usted, una presentación corta y reglas propias («no agendo domingos»). El alma cambia cómo se escribe; **no** cambia la regla de aprobación, los mensajes fijos de WhatsApp ni cómo se confirma un pago.

## Cómo está hecho por dentro

Para quien quiera saberlo: el equipo es la forma en que la app presenta el trabajo. En el servidor hay **un asistente** con herramientas de solo lectura que arma propuestas; cada paso de la propuesta se muestra con el personaje que le toca (cobrar y mensajes → En Corto, citas → La Agenda, recordatorios → El Recordatorio, recordar → Memoria, pacientes → Quién es quién). El Banco es una regla del servidor, no un modelo de IA. Detalle: [arquitectura](../arquitectura/README.md).

Siguiente: [qué pasa en cada superficie →](04-superficies.md)
