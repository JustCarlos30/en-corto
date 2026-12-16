# Guía visual de En Corto

**[Abrir las vistas interactivas](index.html).** Descarga o abre `docs/archify/index.html` en el navegador. Cada diagrama también se puede abrir por separado, sin servidor, conexión ni cuenta de Archify. En la vista Markdown de GitHub puedes consultar los SVG de la [arquitectura](sistema.svg) y del [recorrido de Mariana](mariana.svg).

Cuentan una sola forma de trabajar: la profesional en la app móvil y la web (API v1) y WhatsApp solo para el paciente.

> **Atención: las vistas se generaron antes del 15 de diciembre de 2026** (antes de entrar con Google, del chat primero y de integrar el alma del equipo). Los diagramas Mermaid de [arquitectura](../arquitectura/README.md) son la referencia vigente. Ver [vistas desactualizadas](#vistas-desactualizadas).

| Pregunta | Vista Archify | Especificación editable | Referencia vigente |
| --- | --- | --- | --- |
| ¿Qué hace Mariana en la app o la web y qué vive el paciente en WhatsApp? | [Recorrido](mariana.html) | [workflow](mariana.workflow.json) | [El recorrido](../producto/02-recorrido.md) |
| ¿Quién recibe, ejecuta y guarda cada operación? | [Arquitectura](sistema.html) | [architecture](sistema.architecture.json) | [Arquitectura](../arquitectura/README.md) |
| ¿Cómo entra la profesional? | [Acceso](acceso.html) | [sequence](acceso.sequence.json) | [Entrar con Google](../arquitectura/entrar-con-google.md) |
| ¿Qué es plantilla y qué es mensaje libre? | [Mensajería del paciente](plantillas.html) | [sequence](plantillas.sequence.json) | [WhatsApp del paciente](../arquitectura/paciente-whatsapp.md) |
| ¿Qué pasa entre pedir algo y que se haga? | [Un plan de punta a punta](plan.html) | [sequence](plan.sequence.json) | [El cobro](../arquitectura/cobro.md) |
| ¿Qué guardamos por consultorio? | [Flujo de datos](datos.html) | [dataflow](datos.dataflow.json) | [Mapa de datos](../arquitectura/datos.md) |
| ¿Qué falta para decir «¡Ya cayó!» con dinero real? | [Cobro CoDi](cobro.html) | [workflow](cobro.workflow.json) | [El cobro](../arquitectura/cobro.md), [pey](../arquitectura/integraciones/pey.md) |
| ¿Qué E2E corre para cada cambio? | [Selección por impacto](e2e.html) | [workflow](e2e.workflow.json) | [E2E](../desarrollo/e2e.md), [selector](../../scripts/e2e/impact.mjs) |

## Vistas desactualizadas

Revisadas el 15 dic 2026 contra las especificaciones `*.json`. No se regeneraron: requieren descargar Archify y Chromium (pasos abajo).

| Vista | Qué está mal | Gravedad |
| --- | --- | --- |
| `acceso` | Describe la entrada con teléfono y código de 6 dígitos por WhatsApp. Hoy se entra solo con Google | **Incorrecta**: no usar |
| `mariana` | Entrada con código de 6 dígitos por WhatsApp y una plantilla del código para la profesional; el alma aparece «en PR» | **Incorrecta** en la entrada |
| `e2e` | Menciona el recorrido `business-access` y el OTP, que ya no existen en el selector | **Incorrecta** |
| `sistema` | El alma aparece «en PR» (ya está en `main`); notas de `API_V1` apagada sin fecha | Parcial |
| `datos` | Incluye el código de acceso (HMAC) como vigente; notas «en PR» | Parcial |
| `plan` | Nombra la pantalla «Planes» (hoy «Por aprobar», dentro del chat) | Menor |
| `plantillas`, `cobro` | Notas de estado «en PR» y de `API_V1` sin fecha | Menor |
| `plantillas` | Una sola plantilla «aparta tu cita»: no separa la de hoy (`confirmacion_cita`) de la de otro día (`cita_apartado`), ni muestra `recordatorio_confirmacion` ni «¡Ya cayó!» por `pago_confirmado` a la profesional (D25, D30, D34, D35). Anotado el 15 dic 2026 (noche) | Parcial |
| `cobro` | Sin el rechazo del push con QR u otro número (D33) ni el vencimiento con «Mandar otro código» (D29) | Menor |

## Colores de la marca

Las vistas usan el tema **classic** de Archify con los colores de En Corto (los tokens de [en-corto-landing `src/styles/landing.css`](https://github.com/JustCarlos30/en-corto-landing/blob/main/src/styles/landing.css): fondo `#0e0f0c`, tinta `#f2f3ec`, acento lima `#c8f135`, y los tonos crema, nublado, agua y palomita de la landing), en modo oscuro y claro. Archify 3.3.5 no acepta colores propios en la especificación: solo `meta.visual_preset` (`classic`, `signal-flow`, `blueprint`, `editorial`). Por eso hay un paso versionado, [`scripts/archify-theme.mjs`](../../scripts/archify-theme.mjs), que después de `finalize` inserta en el HTML un bloque `<style id="encorto-theme">` con las variables del tema classic redefinidas. No edites los colores en el HTML a mano: cámbialos en ese script y regenera.

- El script es idempotente y `--check` falla si a un HTML le falta el bloque o lo tiene desactualizado.
- Sin morado, sin gradientes ni neón. El único color que no está en la landing es el ámbar de alerta (`#e9b872` / `#8a5a12`), para fallos y verificaciones.
- Al cambiar los bytes, el script retira el recibo local `*.delivery.json` de `deliver` (ignorado por Git), así que `check` y `browser-check` se vuelven a correr sobre el HTML final.
- Los SVG se exportan **desde el HTML ya tematizado**, así que llevan los mismos colores. Si el lector cambia de preset en el visor (Señal, Plano, Editorial) ve los de Archify.
- [`index.html`](index.html) es una página propia (no la genera Archify) con los mismos tokens.

## Actualizar una vista

1. Contrasta el cambio con la referencia de la tabla. Edita el `*.TIPO.json`, no el HTML generado. Conserva las etiquetas **Implementado**, **Implementado, apagado en producción** o **Propuesto** y los vínculos entre vistas.
2. Usa la skill oficial [tt-a1i/archify v3.3.5](https://github.com/tt-a1i/archify/releases/tag/v3.3.5). Su distribución es `archify.zip`; el paquete npm homónimo no es este generador. Descárgalo a un directorio temporal propio y vacío, fuera del repo, y **comprueba el SHA-256 antes de usarlo**: `9bd02384334090925b39bd08475b08853969c123bd8d120e85eefcc11c903277`. Descomprime y define `ARCHIFY_DIR` como la carpeta `archify` que contiene `bin/archify.mjs`.

   ```sh
   d="$(mktemp -d)" && cd "$d"
   gh release download v3.3.5 -R tt-a1i/archify -p archify.zip
   echo "9bd02384334090925b39bd08475b08853969c123bd8d120e85eefcc11c903277  archify.zip" | sha256sum -c -
   unzip -q archify.zip && export ARCHIFY_DIR="$d/archify"
   ```

3. Desde la raíz del monorepo, por ejemplo para el recorrido de Mariana:

   ```sh
   export ARCHIFY_UPDATE_CHECK_DISABLED=1 ARCHIFY_UPDATE_NOTICE_DISABLED=1
   # Si no autodetecta Chromium, define ARCHIFY_CHROME con la ruta a su ejecutable.
   node "$ARCHIFY_DIR/bin/archify.mjs" finalize workflow \
     docs/archify/mariana.workflow.json docs/archify/mariana.html \
     --quality showcase --out-dir "$(mktemp -d)" --json
   node scripts/archify-theme.mjs docs/archify/mariana.html
   node "$ARCHIFY_DIR/bin/archify.mjs" check docs/archify/mariana.html
   node "$ARCHIFY_DIR/bin/archify.mjs" browser-check docs/archify/mariana.html --summary --out-dir "$(mktemp -d)"
   ```

4. Ejecuta los renders **secuencialmente**: Archify bloquea el directorio de entrega. Usa un `--out-dir` temporal único por intento. `finalize` debe pasar `validate`, `deliver`, `check` y `browser-check`; después del tema, `check` y `browser-check` deben volver a pasar. Los gates automatizados no sustituyen la revisión semántica de títulos, flechas y resultados: abre cada vista en escritorio y a 390 px, en oscuro y claro.
5. Para `sistema` y `mariana`, borra el SVG anterior y expórtalo desde el HTML ya tematizado:

   ```sh
   rm -f docs/archify/mariana.svg
   node "$ARCHIFY_DIR/bin/export-svg.mjs" docs/archify/mariana.html docs/archify/mariana.svg auto
   ```

6. Antes del commit: `node scripts/archify-theme.mjs --check docs/archify/*.html` (todas menos `index.html`, que no es de Archify) y `pnpm docs:check` para los enlaces de Markdown.

Los tipos de cada vista: `sistema` → `architecture`; `mariana`, `cobro`, `e2e` → `workflow`; `acceso`, `plantillas`, `plan` → `sequence`; `datos` → `dataflow`.

El visor conserva las [licencias y avisos de Archify](licenses/NOTICE); los textos y flujos de En Corto son contenido del proyecto.
