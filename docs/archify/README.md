# Guía visual de En Corto

**[Abrir las vistas interactivas](index.html).** Descarga o abre `docs/archify/index.html` en el navegador. Cada diagrama también se puede abrir por separado, sin servidor, conexión ni cuenta de Archify. En la vista Markdown de GitHub puedes consultar los SVG de la [arquitectura](sistema.svg) y del [recorrido de Mariana](mariana.svg).

Cuentan una sola forma de trabajar: la profesional en la app móvil y el dashboard web (API v1) y WhatsApp solo para el paciente. Cada vista distingue **Implementado** (en `main`, probado con simuladores), **Implementado, apagado en producción** (todo lo que depende de `API_V1`, que en producción está en `off`) y **Propuesto** (sin verificar con dinero real, o aún en PR como el alma del equipo). El camino viejo de la operadora no se dibuja; solo aparece como nota de estado (ver [En retiro](../tecnico/deuda-arquitectura.md#en-retiro)).

| Pregunta | Vista Archify | Especificación editable | Referencia del proyecto |
| --- | --- | --- | --- |
| ¿Qué hace Mariana en la app o la web y qué vive el paciente en WhatsApp? | [Recorrido](mariana.html) | [workflow](mariana.workflow.json) | [Cómo funciona](../guia/02-como-funciona.md), [acceso](../tecnico/acceso-empresa.md) |
| ¿Quién recibe, ejecuta y guarda cada operación? | [Arquitectura](sistema.html) | [architecture](sistema.architecture.json) | [Capas y procesos](../tecnico/architecture.md), [decisiones de la API v1](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/DECISIONS.md) |
| ¿Cómo entra la profesional? | [Acceso con código y token](acceso.html) | [sequence](acceso.sequence.json) | [Acceso](../tecnico/acceso-empresa.md), [contrato v1](https://github.com/JustCarlos30/en-corto-backend/blob/main/docs/api/openapi.yaml) |
| ¿Qué es plantilla y qué es mensaje libre? | [Mensajería del paciente](plantillas.html) | [sequence](plantillas.sequence.json) | [Flujos de WhatsApp](../tecnico/flujos-whatsapp.md), [plantillas](../tecnico/prueba-plantillas.md) |
| ¿Qué pasa entre pedir algo y que se haga? | [Un plan de punta a punta](plan.html) | [sequence](plan.sequence.json) | [Arquitectura](../tecnico/architecture.md), [verificación de pagos](../tecnico/integrations/verificacion-pagos.md) |
| ¿Qué guardamos por consultorio? | [Flujo de datos](datos.html) | [dataflow](datos.dataflow.json) | [Modelos](../tecnico/modelos.md) |
| ¿Qué falta para decir «¡Ya cayó!» con dinero real? | [Cobro CoDi](cobro.html) | [workflow](cobro.workflow.json) | [pey](../tecnico/integrations/pey.md), [regla de verificación](../tecnico/integrations/verificacion-pagos.md) |
| ¿Qué E2E corre para cada cambio? | [Selección por impacto](e2e.html) | [workflow](e2e.workflow.json) | [Política E2E](../tecnico/e2e.md), [selector](../../scripts/e2e/impact.mjs) |

Fuente de los hechos: `origin/main` de cada submódulo al 15 dic 2026 (backend `docs/api/DECISIONS.md` y `openapi.yaml`, mobile, dashboard, infra). Ninguna vista acredita un pago real ni que la API v1 esté encendida en producción.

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
