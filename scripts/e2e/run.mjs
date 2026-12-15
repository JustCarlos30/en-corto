import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runAppV1 } from "../../testing/e2e/app-v1.mjs";
import { runOperatorPointer } from "../../testing/e2e/operator-pointer.mjs";
import { runPatientFlow } from "../../testing/e2e/patient-flow.mjs";
import { runPayments } from "../../testing/e2e/payments.mjs";
import { runSignup } from "../../testing/e2e/signup.mjs";
import { flows, getPlan } from "./impact.mjs";

// Operadoras fijas del stack `app` (México, 52 + 10 dígitos): una por
// recorrido, para que cada uno entre con su propio código sin chocar con el
// tope de 1 código por minuto por teléfono.
const OPERATORS = [
  "525512340199", // app-v1
  "525512340198", // payments
  "525512340197", // patient-flow
  "525512340196", // operator-pointer
];

const cwd = fileURLToPath(new URL("../../", import.meta.url));
const args = process.argv.slice(2);
const plan = getPlan(
  args.filter((arg) => arg !== "--plan"),
  cwd,
);
console.log(`Flujos: ${plan.selected.join(", ") || "ninguno"}`);
for (const reason of plan.reasons) console.log(`  ${reason}`);
if (args.includes("--plan") && process.env.GITHUB_OUTPUT) {
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `required=${plan.selected.length > 0}\n`,
  );
}

if (!args.includes("--plan") && plan.selected.length) {
  try {
    await run();
  } catch (error) {
    console.error(`E2E: ${error.message}`);
    process.exitCode = 1;
  }
}

async function run() {
  for (const id of plan.selected)
    if (!flows[id]) throw new Error(`Flujo desconocido: ${id}`);
  // Un stack por perfil, en orden: primero el laboratorio sin empresa, luego
  // la empresa con API v1. Las imágenes se construyen una vez.
  for (const stack of ["lab", "app"]) {
    const ids = plan.selected.filter((id) => flows[id].stack === stack);
    if (ids.length) await runStack(stack, ids);
  }
}

async function runStack(stack, ids) {
  const services = [...new Set(ids.flatMap((id) => flows[id].services))];
  const app = stack === "app";
  const webhook = app || ids.includes("kapso-replies");
  const project = `yacayo-e2e-${randomBytes(10).toString("hex")}`;
  // Never inherit application credentials, Compose variables, or Node preload flags.
  const env = Object.fromEntries(
    [
      "PATH",
      "HOME",
      "TMPDIR",
      "DOCKER_HOST",
      "DOCKER_CONTEXT",
      "DOCKER_CONFIG",
      "BUILDX_BUILDER",
      "DOCKER_TLS_VERIFY",
      "DOCKER_CERT_PATH",
      "XDG_RUNTIME_DIR",
    ]
      .filter((key) => process.env[key] !== undefined)
      .map((key) => [key, process.env[key]]),
  );
  const safe = {
    PAYMENTS_ENABLED: app ? "1" : "0",
    PEY_API_KEY_ID: app ? "01AAAAAAAAAAAAAAAAAAAAAAAA" : "",
    PEY_BANK_ACCOUNT_ID: app ? "01BBBBBBBBBBBBBBBBBBBBBBBB" : "",
    PEY_WEBHOOK_SECRET: app
      ? `whsec_${randomBytes(32).toString("base64")}`
      : "",
    PEY_API_KEY: "",
    MONGO_URI: "mongodb://mongo:27017/yacayo?replicaSet=rs0",
    TEMPLATE_TEST_MODE: "preview",
    AUTH_EXCHANGE_PER_PEER: "10",
    AUTH_EXCHANGE_PER_BUSINESS: "60",
    TEMPLATE_POLL_MS: "100",
    TEMPLATE_TEST_TOKEN: webhook ? randomBytes(32).toString("hex") : "",
    KAPSO_WEBHOOK_SECRET: webhook ? randomBytes(32).toString("hex") : "",
    KAPSO_API_KEY: "",
    KAPSO_PHONE_NUMBER_ID: webhook ? "123456789012345" : "",
    KAPSO_TEST_TO: webhook ? "12025550100" : "",
    BUSINESS_ID: app ? "e2e-business" : "",
    // Números de México: /v1 identifica a la operadora por sus 10 dígitos.
    BUSINESS_OPERATOR_PHONES: app ? OPERATORS.join(",") : "",
    BUSINESS_PUBLIC_ORIGIN: app ? "http://localhost:3000" : "",
    // Alta de cuentas propias por /v1/signup (ADR 0017).
    BUSINESS_SIGNUP: app ? "on" : "off",
    // Flujo de cita: aprobar ofrece la cita y el paciente elige cómo pagar.
    PATIENT_FLOW: app ? "on" : "off",
    // WhatsApp solo del paciente (D16). El backend con el #27 ya no lee esta
    // variable (es su único comportamiento); el anterior la necesita en
    // `pointer` para comportarse igual. Ver docs/tecnico/e2e.md.
    OPERATOR_WHATSAPP: app ? "pointer" : "",
    KAPSO_TEMPLATE_LANGUAGE: "es_MX",
    KAPSO_TEMPLATE_RECORDATORIO: "",
    KAPSO_TEMPLATE_CONFIRMACION: "",
    // API v1 con secretos efímeros; sin plantilla OTP ni Expo (preview).
    API_V1: app ? "on" : "off",
    APP_OTP_SECRET: app ? randomBytes(32).toString("hex") : "",
    APP_RATE_SECRET: app ? randomBytes(32).toString("hex") : "",
    APP_EVENTS_POLL_MS: "200",
    APP_PUSH_POLL_MS: "200",
    KAPSO_TEMPLATE_OTP: "",
    EXPO_ACCESS_TOKEN: "",
  };
  Object.assign(env, safe, { API_PORT: "0" });
  const compose = [
    "compose",
    "--project-name",
    project,
    "--env-file",
    "/dev/null",
    "-f",
    join(cwd, "compose.yaml"),
  ];
  let child;
  let interrupted;
  let cleaning = false;
  const stop = (signal) => {
    interrupted = signal;
    process.exitCode = signal === "SIGINT" ? 130 : 143;
    if (!cleaning) child?.kill("SIGTERM");
  };
  const onInt = () => stop("SIGINT");
  const onTerm = () => stop("SIGTERM");
  process.on("SIGINT", onInt);
  process.on("SIGTERM", onTerm);

  function command(program, argv, { capture = false, cleanup = false } = {}) {
    if (interrupted && !cleanup)
      throw new Error(`Interrumpido (${interrupted})`);
    return new Promise((accept, reject) => {
      let output = "";
      child = spawn(program, argv, {
        cwd,
        env,
        stdio: ["ignore", capture ? "pipe" : "inherit", "inherit"],
      });
      if (capture)
        child.stdout.setEncoding("utf8").on("data", (data) => {
          output += data;
        });
      child.on("error", reject);
      child.on("close", (code, signal) => {
        child = undefined;
        if (code === 0) accept(output.trim());
        else
          reject(new Error(`${program} ${argv[0]} falló (${signal ?? code})`));
      });
    });
  }
  const docker = (argv, options) =>
    command("docker", [...compose, ...argv], options);
  const seconds = (start) =>
    `${((performance.now() - start) / 1000).toFixed(1)} s`;
  const readPrivate = (operatorId, kind) => {
    if (!/^[a-f0-9]{64}$/.test(operatorId) || kind !== "reply")
      throw new Error("Lectura privada inválida");
    return docker(
      [
        "exec",
        "-T",
        "worker",
        "node",
        "--input-type=module",
        "-e",
        `import { lstat, readFile } from 'node:fs/promises';
                const dir = '/tmp/yacayo-business-preview';
                try {
                  const mounts = await readFile('/proc/mounts', 'utf8');
                  if (!mounts.split('\\n').some(line => line.split(' ')[1] === '/tmp' && line.split(' ')[2] === 'tmpfs')) process.exit(1);
                  const path = dir + '/${operatorId}.${kind}';
                  const directory = await lstat(dir);
                  const file = await lstat(path);
                  if (!directory.isDirectory() || (directory.mode & 0o777) !== 0o700 ||
                      directory.uid !== process.getuid() || file.uid !== directory.uid || file.nlink !== 1 ||
                      !file.isFile() || (file.mode & 0o777) !== 0o600) process.exit(1);
                  process.stdout.write(await readFile(path, 'utf8'));
                } catch (error) {
                  if (error.code !== 'ENOENT') process.exit(1);
                }`,
      ],
      { capture: true },
    );
  };
  let started = false;
  try {
    console.log(`Proyecto: ${project}; servicios: ${services.join(", ")}`);
    const start = performance.now();
    started = true;
    try {
      await docker([
        "up",
        "--build",
        "--wait",
        "--wait-timeout",
        "90",
        ...services,
      ]);
    } finally {
      console.log(`Arranque: ${seconds(start)}`);
    }
    const address = await docker(["port", "api", "3000"], { capture: true });
    const port = address.match(/^127\.0\.0\.1:(\d+)$/)?.[1];
    if (!port) throw new Error(`Puerto API inesperado: ${address}`);
    env.TEMPLATE_TEST_BASE_URL = `http://127.0.0.1:${port}`;
    const mongo = (script) =>
      docker(
        [
          "exec",
          "-T",
          "mongo",
          "mongosh",
          "--quiet",
          "mongodb://127.0.0.1:27017/yacayo?directConnection=true",
          "--eval",
          script,
        ],
        { capture: true },
      );
    const worker = (script) =>
      docker(
        ["exec", "-T", "worker", "node", "--input-type=module", "-e", script],
        { capture: true },
      );
    const workerLogs = () =>
      docker(["logs", "--no-color", "worker"], { capture: true });
    const ipOf = async (service) =>
      command(
        "docker",
        [
          "inspect",
          "-f",
          "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}",
          await docker(["ps", "-q", service], { capture: true }),
        ],
        { capture: true },
      );
    for (const id of ids) {
      const start = performance.now();
      console.log(`Ejecutando ${id}`);
      try {
        if (id === "app-v1")
          await runAppV1(env, { mongo, worker, ipOf, workerLogs });
        else if (id === "signup") await runSignup(env);
        else if (id === "payments")
          await runPayments(env, { mongo, worker, workerLogs });
        else if (id === "patient-flow") await runPatientFlow(env, { mongo });
        else if (id === "operator-pointer")
          await runOperatorPointer(env, readPrivate);
        else await command(process.execPath, [resolve(cwd, flows[id].script)]);
      } catch (error) {
        throw new Error(`Flujo ${id}: ${error.message}`);
      } finally {
        console.log(`${id}: ${seconds(start)}`);
      }
    }
  } finally {
    cleaning = true;
    try {
      if (started) {
        await docker(
          [
            "down",
            "--volumes",
            "--remove-orphans",
            "--rmi",
            "local",
            "--timeout",
            "10",
          ],
          { cleanup: true },
        );
      }
    } finally {
      process.off("SIGINT", onInt);
      process.off("SIGTERM", onTerm);
    }
  }
}
