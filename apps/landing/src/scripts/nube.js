// En Corto, v6: sistema de personajes.
// Reglas (de Grok Bot, Dots y la guía de personajes de Duolingo):
// 1. Una sola cara para toda la familia: dos pastillas geométricas, mismo ancho, alto,
//    separación y ángulo base (18°). Sin boca, sin nariz, sin óvalos.
// 2. Siluetas muy distintas, construidas con los mismos radios (R = 22, r = 15, esquina = 15)
//    dentro de una misma caja de 84 × 64 aprox. y con peso visual parecido.
// 3. Color plano con volumen apenas sugerido (±6 % de luz). Sin contorno, sin brillos.
// 4. Los ojos van en la zona plana del cuerpo y, al mirar a un lado, se recorren hacia el borde.
const NS = "http://www.w3.org/2000/svg";
const INK = "#11140a";

const PALETTES = {
  lima: { hi: "#d3f748", base: "#c6ef33", lo: "#b3e126", eye: INK },
  nublado: { hi: "#bec69d", base: "#b3bb91", lo: "#a3ab81", eye: INK },
  sol: { hi: "#dcfd57", base: "#d0fa40", lo: "#bfee2f", eye: INK },
  crema: { hi: "#efeee6", base: "#e6e5dc", lo: "#d8d7cd", eye: INK },
  gris: { hi: "#9da093", base: "#93968a", lo: "#86897d", eye: INK },
  humo: { hi: "#4e5247", base: "#474b41", lo: "#3e4138", eye: "#dfe2d3" },
  pagado: { hi: "#ddf38c", base: "#d5ef7c", lo: "#c7e56a", eye: INK },
};

// caja de construcción: viewBox 120 × 104, piso en y = 90
const R = 22;
const r = 15;
const KINDS = {
  // En Corto: lóbulo grande arriba, dos chicos a los lados, panza plana con esquinas r
  nube: {
    d: [
      ["c", 34, 60, r + 2],
      ["c", 57, 47, R],
      ["c", 82, 52, r + 4],
      ["r", 13, 58, 94, 32, r + 1],
    ],
    face: [61, 67],
  },
  circulo: { d: [["c", 60, 59, 31]], face: [62, 58] },
  cuadro: { d: [["r", 31, 30, 58, 58, R, -8]], face: [61, 59] },
  pildora: { d: [["r", 24, 40, 72, 42, 21, 10]], face: [62, 61] },
  flor: {
    d: [0, 1, 2, 3, 4]
      .map((i) => [
        "c",
        60 + Math.cos(i * 1.2566 - 1.5708) * 17,
        59 + Math.sin(i * 1.2566 - 1.5708) * 17,
        r,
      ])
      .concat([["c", 60, 59, R]]),
    face: [61, 60],
  },
  corazon: {
    d: [
      [
        "p",
        "M60 88C48 80 30 68 30 52C30 42 37 35 46 35C52 35 57 38 60 43C63 38 68 35 74 35C83 35 90 42 90 52C90 68 72 80 60 88Z",
      ],
    ],
    face: [60, 56],
  },

  // el equipo: cada bot tiene la forma del objeto de su trabajo (no una burbuja arbitraria).
  // "x" = detalle en tono hondo (lo) o tinta (eye), dibujado encima del cuerpo.
  // Agenda: hoja con encabezado y dos argollas.
  agenda: {
    d: [["r", 31, 30, 58, 58, r]],
    x: [
      ["lo", "p", "M31 45V45C31 37 37 30 46 30H74C83 30 89 37 89 45Z"],
      ["eye", "r", 44, 22, 7, 15, 3.5],
      ["eye", "r", 69, 22, 7, 15, 3.5],
    ],
    face: [60, 67],
    act: "flip",
  },
  // Recordatorio: campana con badajo.
  campana: {
    d: [
      ["c", 60, 26, 5],
      [
        "p",
        "M60 29C43 29 37 44 37 58V71C37 76 33 79 31 83H89C87 79 83 76 83 71V58C83 44 77 29 60 29Z",
      ],
    ],
    x: [["lo", "c", 60, 88, 6]],
    face: [60, 59],
    act: "ring",
    origin: "60px 24px",
  },
  // Banco: comprobante con dientes abajo y dos renglones.
  recibo: {
    d: [
      [
        "p",
        `M34 38C34 32 38 28 44 28H76C82 28 86 32 86 38V86${[...Array(8)]
          .map((_, i) => `L${86 - (i * 2 + 1) * 3.25} ${i % 2 ? 86 : 81}`)
          .join("")}L34 86Z`,
      ],
    ],
    x: [
      ["lo", "r", 44, 68, 32, 4, 2],
      ["lo", "r", 44, 75, 20, 4, 2],
    ],
    face: [60, 50],
    act: "stamp",
  },
  // Quién es quién: etiqueta de nombre con su ojillo.
  etiqueta: {
    d: [
      [
        "p",
        "M48 32H84C90 32 94 36 94 42V78C94 84 90 88 84 88H48C45 88 43 87 41 85L28 66C26 63 26 57 28 54L41 35C43 33 45 32 48 32Z",
      ],
    ],
    x: [["eye", "c", 41, 60, 3.6]],
    face: [68, 60],
    act: "tilt",
  },
  // Memoria: carpeta con pestaña.
  carpeta: {
    d: [
      ["r", 28, 32, 30, 18, 7],
      ["r", 28, 38, 64, 50, r],
    ],
    x: [["lo", "r", 28, 50, 64, 4, 0]],
    face: [60, 68],
    act: "nod",
  },
};
// bots del equipo: qué son, qué dicen (capacidades reales de En Corto, PRODUCT.md)
export const CREW = [
  {
    kind: "nube",
    name: "En Corto",
    palette: "lima",
    line: "Cobro tu agenda del día con CoDi y te aviso «¡Ya cayó!» cuando el banco confirma.",
    face: "yacayo",
  },
  {
    kind: "agenda",
    name: "Agenda",
    palette: "crema",
    line: "Leo tu agenda: hoy tienes 12 citas. Solo leo, no muevo nada.",
    face: "lee",
  },
  {
    kind: "etiqueta",
    name: "Quién es quién",
    palette: "gris",
    line: "¿Cuál Luis? Tienes dos. Te pregunto antes de cobrar.",
    face: "propone",
  },
  {
    kind: "recibo",
    name: "Banco",
    palette: "crema",
    line: "Esa captura no cuenta. Solo cuenta lo que el banco confirma.",
    face: "desconfia",
  },
  {
    kind: "carpeta",
    name: "Memoria",
    palette: "gris",
    line: "Me acuerdo de cada paciente: quién pagó, quién faltó y quién mandó captura.",
    face: "escucha",
  },
  {
    kind: "campana",
    name: "Recordatorio",
    palette: "humo",
    line: "Solo le recuerdo a quien todavía no paga.",
    face: "manda",
  },
];
export const KIND_NAMES = Object.keys(KINDS);

// la cara compartida
const EYE = { w: 7.6, h: 16, gap: 17, ang: 18 };
export const FACES = {
  escucha: { ang: 18, h: 1, look: [2, 0], mood: "lima" },
  lee: { ang: -8, h: 0.9, look: [-5, -3], mood: "lima" },
  propone: { ang: 0, h: 1.12, look: [0, -1], mood: "lima" },
  manda: { ang: 28, h: 0.95, look: [5, 0], mood: "lima" },
  desconfia: {
    ang: 76,
    h: 0.82,
    look: [-4, 2],
    mood: "nublado",
    tilt: [-6, 8],
    thin: 0.62,
  },
  yacayo: { ang: 0, h: 1, look: [0, -1], mood: "sol", happy: 1 },
};

let uid = 0;
const el = (tag, attrs, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
};
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - (1 - t) ** 3;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const TR = "transition: stop-color .6s ease, fill .6s ease";

// compatibilidad con la landing: lobes(seed) elige la silueta de un paciente
export const lobes = (seed = 1) =>
  ["circulo", "cuadro", "flor", "pildora", "corazon"][seed % 5];

export function nube(
  host,
  {
    face = "escucha",
    follow = false,
    label = "En Corto",
    palette,
    shape,
    kind,
    eyes: withEyes = true,
    ticket: withTicket = false,
    amount = "$550",
    small = false,
  } = {},
) {
  const K =
    KINDS[kind || (typeof shape === "string" ? shape : "nube")] || KINDS.nube;
  const id = `n${uid++}`;
  const svg = el("svg", {
    viewBox: "0 0 120 104",
    role: label ? "img" : null,
    "aria-label": label || null,
    "aria-hidden": label ? null : "true",
  });
  svg.style.overflow = "visible";
  const defs = el("defs", {}, svg);
  const setPal = (p) => {
    for (const k in p) svg.style.setProperty(`--n-${k}`, p[k]);
  };
  setPal(PALETTES[palette || FACES[face].mood]);

  // un solo degradado para toda la figura (luz arriba a la izquierda, apenas)
  const g = el(
    "linearGradient",
    {
      id: `${id}g`,
      gradientUnits: "userSpaceOnUse",
      x1: 30,
      y1: 22,
      x2: 90,
      y2: 92,
    },
    defs,
  );
  for (const [o, k] of [
    ["0", "hi"],
    [".5", "base"],
    ["1", "lo"],
  ]) {
    const s = el("stop", { offset: o }, g);
    s.style.cssText = `stop-color: var(--n-${k}); ${TR}`;
  }

  const floor = el(
    "ellipse",
    {
      cx: 60,
      cy: 97,
      rx: 28,
      ry: 2.6,
      fill: "#000",
      opacity: small ? 0 : 0.26,
    },
    svg,
  );
  floor.style.transformBox = "view-box";
  floor.style.transformOrigin = "60px 97px";
  const rig = el("g", {}, svg);
  rig.style.transformBox = "view-box";
  rig.style.transformOrigin = "60px 90px";

  let ticket;
  if (withTicket) {
    el(
      "rect",
      { x: 0, y: -80, width: 120, height: 114 },
      el("clipPath", { id: `${id}t` }, defs),
    );
    ticket = el("g", {}, el("g", { "clip-path": `url(#${id}t)` }, rig));
    ticket.style.transformBox = "view-box";
    ticket.style.transformOrigin = "60px 40px";
    ticket.style.transform = "translateY(50px)";
    el(
      "path",
      {
        d: "M43 3 45.6 0 48.2 3 50.8 0 53.4 3 56 0 58.6 3 61.2 0 63.8 3 66.4 0 69 3 71.6 0 75 3V42H43Z",
        fill: "#f3f3ec",
      },
      ticket,
    );
    const tt = (y, size, weight, text) => {
      const t = el(
        "text",
        {
          x: 59,
          y,
          "text-anchor": "middle",
          "font-family": "Bricolage Grotesque, sans-serif",
          "font-size": size,
          "font-weight": weight,
          fill: INK,
        },
        ticket,
      );
      t.textContent = text;
    };
    tt(13, 5.6, 800, "¡Ya cayó!");
    tt(23.5, amount.length > 5 ? 7 : 8.4, 800, amount);
  }

  if (K.origin) rig.style.transformOrigin = K.origin;
  const shapeEl = (parent, [t, ...a]) => {
    if (t === "c") return el("circle", { cx: a[0], cy: a[1], r: a[2] }, parent);
    if (t === "p") return el("path", { d: a[0] }, parent);
    const [x, y, w, h, rx, rot] = a;
    return el(
      "rect",
      {
        x,
        y,
        width: w,
        height: h,
        rx,
        transform: rot ? `rotate(${rot} ${x + w / 2} ${y + h / 2})` : null,
      },
      parent,
    );
  };
  const body = el("g", { fill: `url(#${id}g)` }, rig);
  for (const p of K.d) shapeEl(body, p);
  for (const [key, ...p] of K.x || []) {
    const n = shapeEl(rig, p);
    n.style.cssText = `fill: var(--n-${key}); ${TR}`;
  }

  // cara compartida
  const [FX, FY] = K.face;
  let eyesG;
  let pills = [];
  let happy;
  if (withEyes) {
    eyesG = el("g", {}, rig);
    pills = [0, 1].map(() => {
      const p = el("rect", { width: EYE.w, rx: EYE.w / 2 }, eyesG);
      p.style.cssText = `fill: var(--n-eye); ${TR}`;
      return p;
    });
    happy = el(
      "g",
      {
        fill: "none",
        "stroke-width": 4.2,
        "stroke-linecap": "round",
        opacity: 0,
      },
      rig,
    );
    happy.style.stroke = "var(--n-eye)";
    for (const s of [-1, 1]) {
      const x = FX + (s * EYE.gap) / 2;
      el(
        "path",
        {
          d: `M${x - 4.6} ${FY + 1.8}Q${x} ${FY - 4.8} ${x + 4.6} ${FY + 1.8}`,
        },
        happy,
      );
    }
  }
  host.replaceChildren(svg);

  let cur = { ...FACES[face], happy: FACES[face].happy || 0 };
  let raf;
  let lookOff = [0, 0];
  let blinkK = 1;
  const drawFace = () => {
    if (!withEyes) return;
    const lx = cur.look[0] + lookOff[0];
    const ly = cur.look[1] + lookOff[1];
    // al mirar a un lado, los ojos se juntan un poco (se recorren hacia el borde)
    const gap = EYE.gap - Math.abs(lx) * 0.25;
    const w = EYE.w * (cur.thin || 1);
    const h = Math.max(w, EYE.h * cur.h * blinkK);
    for (const [i, s] of [-1, 1].entries()) {
      const cx = FX + (s * gap) / 2 + lx;
      const cy = FY + ly;
      pills[i].setAttribute("width", w);
      pills[i].setAttribute("rx", w / 2);
      pills[i].setAttribute("x", cx - w / 2);
      pills[i].setAttribute("y", cy - h / 2);
      pills[i].setAttribute("height", h);
      pills[i].setAttribute(
        "transform",
        `rotate(${cur.ang + (cur.tilt || [0, 0])[i]} ${cx} ${cy})`,
      );
    }
    eyesG.setAttribute("opacity", cur.happy ? 0 : 1);
    happy.setAttribute("opacity", cur.happy ? 1 : 0);
    happy.setAttribute("transform", `translate(${lx} ${ly})`);
  };
  drawFace();

  let tT;
  const api = {
    svg,
    face,
    set(name, { blink = true } = {}) {
      const to = FACES[name];
      if (!to) return;
      api.face = name;
      const from = { ...cur };
      const t0 = performance.now();
      const d = 300;
      cancelAnimationFrame(raf);
      if (!palette) setPal(PALETTES[to.mood]);
      if (blink && !to.happy && !from.happy) api.blink();
      const step = (t) => {
        const k = ease(Math.min(1, (t - t0) / d));
        cur = {
          thin: lerp(from.thin || 1, to.thin || 1, k),
          ang: lerp(from.ang, to.ang, k),
          tilt: [0, 1].map((i) =>
            lerp((from.tilt || [0, 0])[i], (to.tilt || [0, 0])[i], k),
          ),
          h: lerp(from.h, to.h, k),
          look: from.look.map((x, i) => lerp(x, to.look[i], k)),
          mood: to.mood,
          happy: to.happy || 0,
        };
        drawFace();
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      if (!reduced()) {
        if (name === "yacayo") api.hop();
        else
          rig.animate(
            [
              { transform: "scale(1,1)" },
              { transform: "scale(1.04,.96)", offset: 0.35 },
              { transform: "scale(.99,1.01)", offset: 0.7 },
              { transform: "scale(1,1)" },
            ],
            { duration: 400, easing: "cubic-bezier(.3,0,.2,1)" },
          );
      }
      if (name === "yacayo") api.receipt();
    },
    blink() {
      if (reduced()) return;
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / 160);
        blinkK = 1 - Math.sin(p * Math.PI) * 0.92;
        drawFace();
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    hop() {
      const o = { duration: 740, easing: "cubic-bezier(.3,0,.2,1)" };
      rig.animate(
        [
          { transform: "translateY(0) scale(1,1)" },
          { transform: "translateY(1px) scale(1.07,.92)", offset: 0.16 },
          { transform: "translateY(-12px) scale(.96,1.05)", offset: 0.5 },
          { transform: "translateY(0) scale(1.05,.95)", offset: 0.8 },
          { transform: "translateY(0) scale(1,1)" },
        ],
        o,
      );
      floor.animate(
        [
          { transform: "scale(1)", opacity: 0.26 },
          { transform: "scale(.7)", opacity: 0.12, offset: 0.5 },
          { transform: "scale(1)", opacity: 0.26 },
        ],
        o,
      );
    },
    receipt(hold = 2000) {
      if (!ticket) return;
      clearTimeout(tT);
      ticket.animate(
        [
          { transform: "translateY(50px) rotate(0deg)" },
          { transform: "translateY(-6px) rotate(5deg)", offset: 0.7 },
          { transform: "translateY(-2px) rotate(4deg)" },
        ],
        {
          duration: reduced() ? 1 : 620,
          delay: reduced() ? 0 : 240,
          easing: "cubic-bezier(.2,.9,.3,1)",
          fill: "forwards",
        },
      );
      if (hold !== Number.POSITIVE_INFINITY)
        tT = setTimeout(
          () =>
            ticket.animate(
              [
                { transform: "translateY(-2px) rotate(4deg)" },
                { transform: "translateY(50px) rotate(0deg)" },
              ],
              {
                duration: 420,
                easing: "cubic-bezier(.5,0,.8,.4)",
                fill: "forwards",
              },
            ),
          hold + 860,
        );
    },
    // el gesto propio de cada bot
    act() {
      if (reduced()) return;
      const o = { duration: 720, easing: "cubic-bezier(.3,0,.2,1)" };
      const A = {
        flip: [
          { transform: "rotate(0) translateY(0)" },
          { transform: "rotate(-6deg) translateY(-4px)", offset: 0.35 },
          { transform: "rotate(3deg)", offset: 0.7 },
          { transform: "rotate(0)" },
        ],
        ring: [
          { transform: "rotate(0)" },
          { transform: "rotate(14deg)", offset: 0.2 },
          { transform: "rotate(-11deg)", offset: 0.45 },
          { transform: "rotate(6deg)", offset: 0.7 },
          { transform: "rotate(0)" },
        ],
        stamp: [
          { transform: "scale(1,1)" },
          { transform: "translateY(-8px) scale(.97,1.04)", offset: 0.35 },
          { transform: "translateY(0) scale(1.08,.9)", offset: 0.55 },
          { transform: "scale(1,1)" },
        ],
        tilt: [
          { transform: "rotate(0)" },
          { transform: "rotate(-9deg)", offset: 0.4 },
          { transform: "rotate(-9deg)", offset: 0.7 },
          { transform: "rotate(0)" },
        ],
        nod: [
          { transform: "translateY(0)" },
          { transform: "translateY(3px) scale(1.03,.97)", offset: 0.3 },
          { transform: "translateY(0)", offset: 0.55 },
          { transform: "translateY(3px) scale(1.03,.97)", offset: 0.75 },
          { transform: "translateY(0)" },
        ],
      }[K.act];
      if (A) rig.animate(A, o);
      else api.hop();
    },
    showReceipt() {
      if (ticket) ticket.style.transform = "translateY(-2px) rotate(4deg)";
    },
    palette(name) {
      setPal(PALETTES[name]);
    },
    look(x, y) {
      lookOff = [x, y];
      drawFace();
    },
  };

  if (
    follow &&
    withEyes &&
    matchMedia("(pointer: fine)").matches &&
    !reduced()
  ) {
    addEventListener("pointermove", (e) => {
      const b = svg.getBoundingClientRect();
      const dx = e.clientX - (b.left + b.width / 2);
      const dy = e.clientY - (b.top + b.height / 2);
      const m = Math.hypot(dx, dy) || 1;
      const s = Math.min(1, m / 450);
      api.look((dx / m) * 4.5 * s, (dy / m) * 3 * s);
    });
  }
  return api;
}
