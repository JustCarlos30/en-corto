// Landing de En Corto: la simulación del hero y la historia contada por el equipo de bots.
import { CREW, nube } from "./nube.js";
const $ = (s) => document.querySelector(s);
const q = new URLSearchParams(location.search);
const fast = q.has("s");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, fast ? 0 : ms));
const quiet = { label: "" };
const BOT = Object.fromEntries(CREW.map((c) => [c.kind, c]));
const bot = (host, kind, opts = {}) =>
  nube(host, { ...quiet, kind, palette: BOT[kind].palette, ...opts });

addEventListener(
  "scroll",
  () => $("#hdr").classList.toggle("scrolled", scrollY > 8),
  { passive: true },
);
nube($("#bc"), { ...quiet, small: true });

// hero: el personaje habla. En Corto es el único foco; un solo globo de diálogo. Cuando a otro
// bot le toca hablar, entra a escena junto a En Corto, dice su línea y se va.
const me = nube($("#me"), {
  follow: true,
  ticket: true,
  label: "En Corto, tu asistente de cobro",
});
const inp = $("#m");
const status = $("#status");
const bubble = $("#bubble");
let guest = null;
let guestKind = "";
function enter(kind, face) {
  const g = $("#guest");
  if (kind === "nube") {
    g.classList.remove("on");
    guestKind = "";
    me.look(0, 0);
    return;
  }
  if (guestKind !== kind) {
    guest = bot(g, kind, { small: true, face });
    guestKind = kind;
    g.classList.remove("on");
    void g.offsetWidth;
  } else if (face) guest.set(face, { blink: false });
  g.classList.add("on");
  me.look(-4.5, 0);
  guest.look(4.5, 0);
  requestAnimationFrame(() => guest.act());
}
// lo que dice un bot (o «escribiendo…»), con respuestas rápidas opcionales
function speak(kind, html, replies) {
  enter(kind);
  bubble.classList.toggle("guest-talks", kind !== "nube");
  bubble.classList.remove("in");
  void bubble.offsetWidth;
  bubble.classList.add("in");
  $("#who-h").textContent = BOT[kind].name;
  $("#line").innerHTML = html;
  $("#qr").innerHTML = (replies || [])
    .map((r) => `<button type="button">${r}</button>`)
    .join("");
  return [...$("#qr").querySelectorAll("button")];
}
async function typing(kind, ms = 700) {
  speak(kind, '<span class="dots"><i></i><i></i><i></i></span>');
  await wait(ms);
}
const said = (t) => {
  $("#you").innerHTML = `<span>Tú</span> ${t}`;
  $("#you").classList.remove("in");
  void $("#you").offsetWidth;
  $("#you").classList.add("in");
};
const esc = (t) =>
  t.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
let yaT;
function setStatus(n, ya) {
  status.classList.toggle("ya", !!ya);
  status.innerHTML = ya
    ? "<b>¡Ya cayó!</b> +$550"
    : `<b>${n} de 12</b> confirmados por el banco · $${(n * 550).toLocaleString("es-MX")}`;
  clearTimeout(yaT);
  if (ya && !fast) yaT = setTimeout(() => setStatus(n), 1400);
}
// espera un clic en una respuesta rápida; si nadie toca, la simulación elige la primera
function choose(buttons, ms) {
  return new Promise((res) => {
    let t;
    const done = (i) => {
      clearTimeout(t);
      for (const b of buttons) b.disabled = true;
      res(i);
    };
    for (const [i, b] of buttons.entries())
      b.addEventListener("click", () => done(i), { once: true });
    if (ms !== Number.POSITIVE_INFINITY)
      t = setTimeout(() => done(0), fast ? 0 : ms);
  });
}
let state = "idle";
async function run(stop = 99) {
  if (state !== "idle") return;
  state = "running";
  said(esc(inp.value.trim() || "Cobra a mis pacientes de hoy"));
  inp.value = "";
  inp.placeholder = "Escríbele algo más…";
  me.set("lee");
  await typing("agenda", 900);
  speak(
    "agenda",
    "Hoy tienes <b>12 citas</b>. Solo leo tu agenda: no muevo nada.",
  );
  await wait(1900);
  if (stop <= 1) return;
  me.set("propone");
  let b = speak("nube", "Son 12 cobros <b>CoDi</b> de $550. ¿Los mando?", [
    "Sí, mándalos",
    "Ahorita no",
  ]);
  if (await choose(b, 2600)) {
    said("Ahorita no");
    me.set("escucha");
    speak("nube", "Va. No mando nada hasta que me digas.");
    state = "done";
    return;
  }
  said("Sí, mándalos");
  me.set("manda");
  speak(
    "nube",
    "Listo, mandé 12 cobros. Te aviso cuando el banco confirme cada uno.",
  );
  setStatus(0);
  if (stop <= 2) return;
  await wait(1700);
  me.set("yacayo");
  setStatus(1, true);
  speak(
    "nube",
    '<span class="ya-t">¡Ya cayó!</span> Ana López pagó <b>$550</b>. Lo confirmó el banco.',
  );
  if (stop <= 3) return;
  await wait(2000);
  me.set("escucha", { blink: false });
  for (let n = 2; n <= 11; n++) {
    setStatus(n);
    await wait(170);
  }
  me.set("desconfia");
  await typing("recibo");
  speak(
    "recibo",
    "Luis mandó una captura, pero el banco no tiene su pago. <b>No cuenta.</b>",
  );
  guest.set("desconfia");
  await wait(2300);
  if (stop <= 4) return;
  me.set("escucha");
  b = speak("campana", "Van <b>11 de 12</b>. Solo falta Luis. ¿Le recuerdo?", [
    "Sí, recuérdale",
    "Ahorita no",
  ]);
  state = "done";
  const i = await choose(b, Number.POSITIVE_INFINITY);
  said(i ? "Ahorita no" : "Sí, recuérdale");
  if (i) speak("campana", "Va, lo dejo pendiente. Te aviso si cae.");
  else {
    speak(
      "campana",
      "Listo, le escribí solo a Luis. A los 11 que pagaron no los molesto.",
    );
    guest.set("manda");
  }
}
$("#say").addEventListener("submit", (e) => {
  e.preventDefault();
  if (state === "idle") return run();
  if (state === "running") return;
  said(esc(inp.value.trim() || "…"));
  inp.value = "";
  me.set("propone");
  speak(
    "nube",
    "Esto es una simulación. En WhatsApp me pides cobrar, preguntas quién te debe o me dices a quién recordarle.",
  );
});
inp.addEventListener("focus", () => {
  if (state === "idle") me.set("escucha");
});
$("#try")?.addEventListener("click", (e) => {
  e.preventDefault();
  $(".scene").scrollIntoView({
    behavior: still ? "auto" : "smooth",
    block: "center",
  });
  setTimeout(() => inp.focus({ preventScroll: true }), 500);
});
if (q.has("s")) run(+q.get("s"));
else if (!still) setTimeout(() => run(), 2200);

// un día de cobro: el escenario cambia al bot de cada capítulo; los 12 comprobantes se pintan al confirmarse
let stageBot = null;
let stageKey = "";
function cast2(kind, face) {
  const key = kind + face;
  if (key === stageKey) return;
  stageKey = key;
  if (!stageBot || stageBot.kind !== kind) {
    stageBot = {
      kind,
      n: bot($("#stage"), kind, {
        face: kind === "nube" ? "escucha" : BOT[kind].face,
        ticket: kind === "nube",
        follow: true,
      }),
    };
    $("#who").textContent = BOT[kind].name;
    const st = $("#stage");
    st.classList.remove("swap");
    void st.offsetWidth;
    st.classList.add("swap");
  }
  requestAnimationFrame(() => {
    stageBot.n.set(face);
    if (kind !== "nube") stageBot.n.act();
  });
}
const pts = Array.from({ length: 12 }, () => {
  const d = document.createElement("div");
  d.className = "cl";
  $("#twelve").append(d);
  return nube(d, {
    ...quiet,
    kind: "recibo",
    palette: "gris",
    eyes: false,
    small: true,
  });
});
let shown = 0;
let countT;
function paint(paid) {
  const cells = $("#twelve").children;
  for (const [i, p] of pts.entries()) {
    const was = cells[i].classList.contains("paid");
    p.palette(i < paid ? "pagado" : i === 11 && paid >= 6 ? "humo" : "gris");
    cells[i].classList.toggle("paid", i < paid);
    if (i < paid && !was)
      cells[i].style.animationDelay = `${(i - shown) * 70}ms`;
  }
  // el contador sube de uno en uno hasta lo que confirmó el banco
  clearInterval(countT);
  const tally = (n) => {
    $("#tally").innerHTML = n
      ? `<b>${n} de 12</b> confirmados por el banco`
      : "12 cobros por mandar";
  };
  if (still || fast || paid <= shown) {
    shown = paid;
    tally(paid);
    return;
  }
  countT = setInterval(() => {
    shown += 1;
    tally(shown);
    if (shown >= paid) clearInterval(countT);
  }, 70);
}

// el cielo cambia con el ánimo de cada capítulo
const SKY = {
  manana: "#12130c",
  dia: "#0e0f0c",
  nublado: "#0d1012",
  sol: "#151b08",
  tarde: "#15110c",
  noche: "#0b0b10",
};
const mood = (m) =>
  document.documentElement.style.setProperty("--sky", SKY[m] || SKY.dia);

// el riel: un tramo por capítulo
const steps = [...document.querySelectorAll(".step")];
for (const _ of steps) $("#rail").append(document.createElement("li"));
const rail = (k) => {
  for (const [i, li] of [...$("#rail").children].entries()) {
    li.classList.toggle("on", i < k);
    li.classList.toggle("now", i === k);
  }
};
for (const st of steps) {
  for (const [i, c] of [...st.children].entries())
    c.style.setProperty("--i", i);
  const wa = st.querySelector(".wa");
  if (wa)
    for (const [i, c] of [...wa.children].entries())
      c.style.setProperty("--i", i);
}
paint(0);
const io = new IntersectionObserver(
  (es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("in");
      mood(e.target.dataset.mood);
      rail(steps.indexOf(e.target));
      cast2(e.target.dataset.bot, e.target.dataset.face);
      paint(+e.target.dataset.paid);
    }
  },
  { rootMargin: "-45% 0px -45% 0px" },
);
for (const s of document.querySelectorAll(".step")) io.observe(s);
cast2("agenda", "lee");

// nunca: cada regla la firma el bot que la cuida
const rules = [...document.querySelectorAll(".rules .cl")].map((f, i) => {
  f.closest("li").style.setProperty("--i", i);
  return bot(f, f.dataset.kind, { face: f.dataset.face });
});
new IntersectionObserver(
  ([e], o) => {
    if (!e.isIntersecting) return;
    o.disconnect();
    $(".rules").classList.add("in");
    for (const [i, n] of rules.entries())
      setTimeout(() => n.act(), still ? 0 : 300 + i * 160);
  },
  { threshold: 0.35 },
).observe($(".rules"));

// fuera de la historia, el cielo vuelve: de día en el hero y «nunca», soleado en el cierre
const moods = [
  [".hero", "dia"],
  [".how > header", "manana"],
  [".never", "dia"],
  [".built", "dia"],
  [".close", "sol"],
];
const mo = new IntersectionObserver(
  (es) => {
    for (const e of es) if (e.isIntersecting) mood(e.target.dataset.sky);
  },
  { rootMargin: "-45% 0px -45% 0px" },
);
for (const [sel, m] of moods) {
  $(sel).dataset.sky = m;
  mo.observe($(sel));
}

// cierre: el equipo completo y el comprobante del día
const end = nube($("#end"), {
  ticket: true,
  follow: true,
  amount: "$6,050",
  label: "",
});
const crewEnd = CREW.filter((c) => c.kind !== "nube").map((c) => {
  const d = document.createElement("div");
  d.className = "cl";
  $("#team").append(d);
  return bot(d, c.kind, { small: true });
});
new IntersectionObserver(
  ([e], o) => {
    if (!e.isIntersecting) return;
    o.disconnect();
    end.set("yacayo");
    setTimeout(() => end.receipt(Number.POSITIVE_INFINITY), 50);
    for (const [i, n] of crewEnd.entries())
      setTimeout(() => n.set("yacayo"), still ? 0 : 200 + i * 120);
  },
  { threshold: 0.6 },
).observe($("#end"));
$("#again").addEventListener("click", () =>
  setTimeout(() => inp.focus({ preventScroll: true }), 400),
);
