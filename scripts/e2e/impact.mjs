import { execFileSync } from "node:child_process";

// Cada recorrido corre en uno de dos stacks (`stack`):
// - `lab`: laboratorio HTTP de preview sin empresa (plantillas y respuestas).
// - `app`: la empresa con API v1, cobros y flujo de cita; la profesional
//   trabaja solo por /v1 y WhatsApp es del paciente (D16).
export const flows = {
  templates: {
    script: "testing/e2e/preview-templates.mjs",
    services: ["api", "worker"],
    stack: "lab",
  },
  "kapso-replies": {
    script: "testing/e2e/kapso-replies.mjs",
    services: ["api"],
    stack: "lab",
  },
  // API v1 (app y dashboard): código, tokens, SSE, planes, cancelación, push, chat.
  "app-v1": {
    script: "testing/e2e/app-v1.mjs",
    services: ["api", "worker"],
    stack: "app",
  },
  // Alta de una profesional nueva por /v1/signup.
  signup: {
    script: "testing/e2e/signup.mjs",
    services: ["api", "worker"],
    stack: "app",
  },
  // Cobro de punta a punta por /v1: pey firmado, conciliación, ¡Ya cayó!, BAJA.
  payments: {
    script: "testing/e2e/payments.mjs",
    services: ["api", "worker"],
    stack: "app",
  },
  // Flujo de cita del paciente, Mover y Mensaje (ventana de 24 h).
  "patient-flow": {
    script: "testing/e2e/patient-flow.mjs",
    services: ["api", "worker"],
    stack: "app",
  },
  // La operadora que escribe al bot recibe una vez «la app está en…».
  "operator-pointer": {
    script: "testing/e2e/operator-pointer.mjs",
    services: ["api", "worker"],
    stack: "app",
  },
};

const flowIds = Object.keys(flows);

function parseArgs(args) {
  if (!Array.isArray(args) || args.some((arg) => typeof arg !== "string")) {
    throw new Error("Los argumentos deben ser un array de strings.");
  }
  if (args.length === 0) return { mode: "local" };
  const [mode, value] = args;
  if (mode === "--all" && args.length === 1) return { mode };
  if (mode === "--flow" && args.length === 2 && flowIds.includes(value)) {
    return { mode, value };
  }
  if (
    mode === "--base" &&
    args.length === 2 &&
    value.trim() &&
    !value.startsWith("-")
  ) {
    return { mode, value };
  }
  // Explicit paths are repository-relative; never silently repair an invalid path.
  if (
    mode === "--paths" &&
    args.length > 1 &&
    args
      .slice(1)
      .every(
        (path) =>
          path &&
          !path.startsWith("-") &&
          !path.startsWith("/") &&
          !path.includes("\0") &&
          !path
            .split("/")
            .some((part) => part === "." || part === ".." || !part),
      )
  ) {
    return { mode, paths: args.slice(1) };
  }
  throw new Error(
    `Uso exclusivo: [] | --base REF | --all | --flow ID | --paths ruta... (flows: ${flowIds.join(", ")}). Argumentos inválidos: ${JSON.stringify(args)}`,
  );
}

function git(cwd, args) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const detail = error.stderr?.toString().trim() || error.message;
    throw new Error(
      `No se pudo comparar con Git (${args.join(" ")}): ${detail}`,
      { cause: error },
    );
  }
}

function changedPaths(cwd, options) {
  // Resolve the root so a caller in a subdirectory still sees the entire repo.
  const root = git(cwd, ["rev-parse", "--show-toplevel"]).trimEnd();
  const head = git(root, [
    "rev-parse",
    "--verify",
    "--end-of-options",
    "HEAD^{commit}",
  ]).trim();
  let baseline = head;
  if (options.mode === "--base") {
    const ref = git(root, [
      "rev-parse",
      "--verify",
      "--end-of-options",
      `${options.value}^{commit}`,
    ]).trim();
    baseline = git(root, ["merge-base", ref, head]).trim();
  }
  const diff = [
    "diff",
    "--name-only",
    "-z",
    "--no-renames",
    "--no-ext-diff",
    "--no-textconv",
  ];
  // Separate layers also retain paths whose staged and unstaged changes cancel.
  const outputs = [
    git(root, [...diff, baseline, head, "--"]),
    git(root, [...diff, "--cached", head, "--"]),
    git(root, [...diff, "--"]),
    git(root, ["ls-files", "--others", "--exclude-standard", "-z", "--"]),
  ];
  return outputs.flatMap((output) => output.split("\0").filter(Boolean));
}

function classify(path) {
  if (/\.(md|markdown)$/i.test(path)) {
    return { ids: [], reason: "documentación sin ejecución" };
  }
  if (
    /^docs\/archify\/(?:[\w-]+\.(?:html|svg)|[\w-]+\.(?:architecture|workflow|sequence|dataflow|lifecycle|erd|class|tree|timeline|waterfall)\.json|\.gitignore|licenses\/(?:LICENSE(?:-MIT)?|NOTICE|JetBrainsMono-OFL\.txt))$/.test(
      path,
    )
  ) {
    return {
      ids: [],
      reason: "documentación visual de Archify, fuera de los servicios",
    };
  }
  // Submodules: solo backend levanta servicios; los demás no tocan api/worker.
  if (/^(?:landing|dashboard|mobile|infra)(?:\/|$)/.test(path)) {
    return { ids: [], reason: "submodule fuera de api/worker" };
  }
  if (path === "backend") {
    return {
      ids: flowIds,
      reason: "submodule backend: api y worker, incluida la API v1",
    };
  }
  // Un recorrido cambiado selecciona solo ese recorrido.
  const own = flowIds.find((id) => flows[id].script === path);
  if (own) return { ids: [own], reason: `recorrido ${own}` };
  if (
    /(^|\/)(?:business-(?:access|exchange-limit)|operator-chat|operator-(?:decoder|directory|pointer)|process-next-operator-command)(?:[^/]*$|\/)/.test(
      path,
    ) &&
    !path.startsWith("testing/e2e/support/")
  ) {
    return {
      ids: ["app-v1", "operator-pointer"],
      reason: "acceso de la operadora: sesión y WhatsApp («la app está en…»)",
    };
  }
  // Build/runtime configuration takes precedence even inside a flow directory.
  if (
    /(^|\/)(Dockerfile(?:\.[^/]*)?|[^/]*\.config\.[^/]+|package\.json|tsconfig[^/]*\.json)$/.test(
      path,
    ) ||
    /(^|\/)(?:[^/]*lock\.(?:yaml|yml|json)|[^/]*\.lock|\.env(?:\.[^/]*)?|\.[^/]*ignore)$/.test(
      path,
    ) ||
    /(^|\/)config\//.test(path) ||
    /(^|\/)(?:docker|compose)(?:[./-]|$)/i.test(path) ||
    path.startsWith(".github/") ||
    path.startsWith("packages/config/") ||
    path.startsWith("scripts/")
  ) {
    return {
      ids: flowIds,
      reason: "infraestructura, configuración o scripts compartidos",
    };
  }
  if (path.startsWith("apps/worker/")) {
    return {
      ids: flowIds,
      reason:
        "worker compartido de API v1, cobros, flujo de cita y laboratorio",
    };
  }
  if (/^packages\/adapters\/kapso\/src\/receiver[^/]*$/.test(path)) {
    return {
      ids: flowIds,
      reason: "decodificación compartida de webhooks Kapso",
    };
  }
  if (
    /^packages\/(?:application\/src\/(?:test-replies|use-cases\/record-test-reply|ports\/test-reply-store)|adapters\/mongo\/src\/test-replies)[^/]*$/.test(
      path,
    ) ||
    path === "apps/api/src/webhooks.test.ts"
  ) {
    return {
      ids: ["kapso-replies"],
      reason: "recepción y persistencia de respuestas Kapso del laboratorio",
    };
  }
  if (
    /^packages\/(?:application\/src\/use-cases\/(?:patient-(?:flow|message)|operator-move)|adapters\/(?:kapso\/src\/patient-(?:decoder|sender)|mongo\/src\/(?:patient-inbox|payments\/flow)))[^/]*$/.test(
      path,
    )
  ) {
    return {
      ids: ["payments", "patient-flow"],
      reason: "flujo de cita del paciente, Mover y Mensaje",
    };
  }
  if (/^packages\/adapters\/pey\//.test(path)) {
    return {
      ids: ["payments", "patient-flow"],
      reason: "adaptador de pey (cobro push/QR y webhook)",
    };
  }
  return {
    ids: flowIds,
    reason: "ruta compartida o desconocida; cobertura conservadora",
  };
}

/** Select E2E flows without starting services. Git failures always throw. */
export function getPlan(args = [], cwd = process.cwd()) {
  const options = parseArgs(args);
  if (options.mode === "--all") {
    return {
      selected: [...flowIds],
      reasons: ["--all: todos los recorridos solicitados explícitamente."],
    };
  }
  if (options.mode === "--flow") {
    return {
      selected: [options.value],
      reasons: [
        `--flow: recorrido ${options.value} solicitado explícitamente.`,
      ],
    };
  }
  const paths = [
    ...new Set(options.paths ?? changedPaths(cwd, options)),
  ].sort();
  if (paths.length === 0) {
    return {
      selected: [],
      reasons: ["Sin cambios: no se requieren recorridos E2E ni Docker."],
    };
  }
  const selected = new Set();
  const reasons = paths.map((path) => {
    const { ids, reason } = classify(path);
    for (const id of ids) selected.add(id);
    return `${JSON.stringify(path)} → ${ids.length ? ids.join(", ") : "ningún E2E"}: ${reason}.`;
  });
  return { selected: flowIds.filter((id) => selected.has(id)), reasons };
}
