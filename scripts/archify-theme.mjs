#!/usr/bin/env node
// Colores de En Corto sobre el tema «classic» de Archify.
//
// Archify 3.3.5 no acepta colores propios en la especificación (solo
// `meta.visual_preset`: classic, signal-flow, blueprint o editorial). Este
// paso, versionado aquí, inserta después de `finalize` un bloque
// <style id="encorto-theme"> que redefine las variables CSS del tema classic
// (oscuro y claro) con los tokens de la landing
// (en-corto-landing src/styles/landing.css y src/scripts/nube.js).
// Las capas, la tipografía y el comportamiento siguen siendo los de Archify.
//
//   node scripts/archify-theme.mjs docs/archify/mariana.html …   aplica (idempotente)
//   node scripts/archify-theme.mjs --check docs/archify/*.html    falla si falta o difiere
//
// Ver docs/archify/README.md, «Colores de la marca».
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";

// Tokens de la landing. `alerta` es el único color que no está en la landing:
// los diagramas necesitan un tono cálido para fallos y verificaciones.
const marca = {
  fondo: "#0e0f0c", // --bg
  superficie: "#1b1d15", // --surface
  linea: "#2a2d22", // --line
  tinta: "#f2f3ec", // --ink
  tinta2: "#a9ac9e", // --ink-2
  tinta3: "#7d8072", // --ink-3
  lima: "#c8f135", // --accent
  crema: "#e6e5dc", // nube.js crema
  nublado: "#b3bb91", // nube.js nublado
  humo: "#474b41", // nube.js humo
  agua: "#9fd3c7", // landing
  palomita: "#53bdeb", // --wa-tick
  verdeWa: "#005c4b", // --wa-out
  verdeHondo: "#2f6b12", // landing
  olivo: "#59603c", // landing
  alerta: "#e9b872",
  alertaHonda: "#8a5a12",
};

const oscuro = {
  "color-scheme": "dark",
  "--bg": marca.fondo,
  "--grid": "#1f2119",
  "--canvas-dot": "rgba(242, 243, 236, 0.07)",
  "--text": marca.tinta,
  "--text-muted": marca.tinta2,
  "--text-dim": marca.tinta3,
  "--text-faint": "#93968a",
  "--panel": "rgba(27, 29, 21, 0.72)",
  "--panel-border": marca.linea,
  "--lane-fill": "rgba(27, 29, 21, 0.4)",
  "--lane-stroke": "#3a3e30",
  "--arrow": marca.tinta2,
  "--arrow-emphasis": marca.lima,
  "--arrow-security": marca.alerta,
  "--arrow-dashed": marca.agua,
  "--edge-label": marca.tinta2,
  "--mask": marca.superficie,
  "--frontend-fill": "rgba(200, 241, 53, 0.1)",
  "--frontend-stroke": marca.lima,
  "--reader-accent": marca.lima,
  "--backend-fill": "rgba(230, 229, 220, 0.07)",
  "--backend-stroke": marca.crema,
  "--database-fill": "rgba(179, 187, 145, 0.12)",
  "--database-stroke": marca.nublado,
  "--cloud-fill": "rgba(83, 189, 235, 0.1)",
  "--cloud-stroke": marca.palomita,
  "--security-fill": "rgba(233, 184, 114, 0.12)",
  "--security-stroke": marca.alerta,
  "--messagebus-fill": "rgba(159, 211, 199, 0.12)",
  "--messagebus-stroke": marca.agua,
  "--external-fill": "rgba(71, 75, 65, 0.35)",
  "--external-stroke": marca.tinta2,
  "--toolbar-bg": "rgba(27, 29, 21, 0.9)",
  "--toolbar-border": "#3a3e30",
  "--toolbar-text": marca.tinta,
  "--toolbar-hover": "rgba(42, 45, 34, 0.95)",
  "--toolbar-menu-bg": marca.superficie,
};

const claro = {
  "color-scheme": "light",
  "--bg": marca.tinta,
  "--grid": "#e3e5d9",
  "--canvas-dot": "#dfe2d3",
  "--text": marca.fondo,
  "--text-muted": marca.humo,
  "--text-dim": "#6d7064",
  "--text-faint": marca.olivo,
  "--panel": "#fbfbf7",
  "--panel-border": "#d8d7cd",
  "--lane-fill": "rgba(230, 229, 220, 0.45)",
  "--lane-stroke": "#bec69d",
  "--arrow": "#6d7064",
  "--arrow-emphasis": marca.verdeHondo,
  "--arrow-security": marca.alertaHonda,
  "--arrow-dashed": marca.verdeWa,
  "--edge-label": marca.humo,
  "--mask": "#fbfbf7",
  "--frontend-fill": "rgba(200, 241, 53, 0.28)",
  "--frontend-stroke": marca.verdeHondo,
  "--reader-accent": marca.verdeHondo,
  "--backend-fill": "rgba(230, 229, 220, 0.7)",
  "--backend-stroke": marca.humo,
  "--database-fill": "rgba(179, 187, 145, 0.28)",
  "--database-stroke": marca.olivo,
  "--cloud-fill": "rgba(83, 189, 235, 0.16)",
  "--cloud-stroke": "#1d6a8c",
  "--security-fill": "rgba(233, 184, 114, 0.24)",
  "--security-stroke": marca.alertaHonda,
  "--messagebus-fill": "rgba(159, 211, 199, 0.32)",
  "--messagebus-stroke": marca.verdeWa,
  "--external-fill": "rgba(169, 172, 158, 0.2)",
  "--external-stroke": "#6d7064",
  "--toolbar-bg": "rgba(251, 251, 247, 0.94)",
  "--toolbar-border": "#d8d7cd",
  "--toolbar-text": marca.humo,
  "--toolbar-hover": "#ffffff",
  "--toolbar-menu-bg": "#fbfbf7",
};

const block = (vars) =>
  Object.entries(vars)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n");

// Más específico que `[data-theme=…]` del template; solo el preset classic.
// Empieza por `[data-preset` para que el exportador de SVG de Archify lo copie.
export const themeCss = `<style id="encorto-theme">
[data-preset="classic"][data-theme="dark"] {
${block(oscuro)}
}
[data-preset="classic"][data-theme="light"] {
${block(claro)}
}
</style>`;

const existing = /\n?<style id="encorto-theme">[\s\S]*?<\/style>/;

export function applyTheme(html) {
  if (!/<meta name="generator" content="archify [\d.]+">/.test(html)) {
    throw new Error("no es un HTML generado por Archify");
  }
  const clean = html.replace(existing, "");
  const at = clean.indexOf("</head>");
  if (at === -1) throw new Error("no tiene </head>");
  return `${clean.slice(0, at)}${themeCss}\n${clean.slice(at)}`;
}

const args = process.argv.slice(2);
const check = args[0] === "--check";
const files = check ? args.slice(1) : args;
if (files.length === 0) {
  console.error(
    "Uso: node scripts/archify-theme.mjs [--check] docs/archify/<vista>.html …",
  );
  process.exit(2);
}
let failed = false;
for (const file of files) {
  const html = readFileSync(file, "utf8");
  const themed = applyTheme(html);
  if (check) {
    if (themed !== html) {
      console.error(`${file}: sin los colores de En Corto (o desactualizados)`);
      failed = true;
    }
  } else if (themed !== html) {
    writeFileSync(file, themed);
    // El recibo local de `deliver` (ignorado por Git) certifica los bytes de
    // Archify antes de este paso; ya no coincide, así que se retira y
    // `check` / `browser-check` se vuelven a correr sobre el HTML final.
    const receipt = file.replace(/\.html$/, ".delivery.json");
    if (receipt !== file && existsSync(receipt)) {
      rmSync(receipt);
      console.log(`${receipt}: recibo de deliver retirado (bytes cambiados)`);
    }
    console.log(`${file}: colores de En Corto aplicados`);
  } else {
    console.log(`${file}: ya tenía los colores de En Corto`);
  }
}
process.exit(failed ? 1 : 0);
