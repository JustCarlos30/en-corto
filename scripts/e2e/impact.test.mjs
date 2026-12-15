import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { flows, getPlan } from "./impact.mjs";

const all = [
  "templates",
  "kapso-replies",
  "app-v1",
  "signup",
  "payments",
  "patient-flow",
  "operator-pointer",
];
const paths = (...values) => getPlan(["--paths", ...values]);

test("ningún recorrido ejecutable queda fuera del selector ni de --all", () => {
  const scripts = readdirSync(new URL("../../testing/e2e/", import.meta.url))
    .filter((path) => path.endsWith(".mjs"))
    .map((path) => `testing/e2e/${path}`);
  assert.deepEqual(
    Object.values(flows)
      .map((flow) => flow.script)
      .sort(),
    scripts.sort(),
  );
  for (const [id, flow] of Object.entries(flows)) {
    assert.deepEqual(paths(flow.script).selected, [id]);
  }
});

test("acceso de la operadora: sesión y WhatsApp, incluido config extra y nuevos archivos", () => {
  for (const path of [
    "apps/api/src/business-access.ts",
    "apps/api/src/business-access.test.ts",
    "apps/api/src/business-access-page.ts",
    "apps/worker/src/business-access.ts",
    "packages/application/src/business-access.ts",
    "packages/adapters/mongo/src/business-access.ts",
    "packages/adapters/mongo/src/business-exchange-limit.ts",
    "packages/adapters/kapso/src/business-access.test.ts",
    "packages/config/src/business-access-extra.ts",
    "packages/config/src/business-access.config.ts",
    "packages/application/src/operator-chat.ts",
    "apps/api/src/operator-chat.test.ts",
    "apps/worker/src/operator-chat.ts",
    "packages/adapters/kapso/src/operator-chat.ts",
    "packages/adapters/mongo/src/operator-chat.test.ts",
    "packages/adapters/mongo/src/operator-chat/store.ts",
    "packages/adapters/mongo/src/business-access/exchange-limit.ts",
    "packages/adapters/kapso/src/operator-decoder.ts",
    "packages/application/src/use-cases/process-next-operator-command.ts",
  ])
    assert.deepEqual(
      paths(path).selected,
      ["app-v1", "operator-pointer"],
      path,
    );
  assert.deepEqual(paths("testing/e2e/operator-pointer.mjs").selected, [
    "operator-pointer",
  ]);
  for (const [id, flow] of Object.entries(flows)) {
    assert.ok(["lab", "app"].includes(flow.stack), id);
    assert.ok(flow.services.includes("api"), id);
  }
  assert.deepEqual(
    getPlan(["--all"]).selected.slice(0, 2),
    ["templates", "kapso-replies"],
    "--all corre primero el laboratorio",
  );
});

test("flujo de cita y pey seleccionan pagos y flujo del paciente", () => {
  for (const path of [
    "packages/application/src/use-cases/patient-flow.ts",
    "packages/application/src/use-cases/patient-message.ts",
    "packages/application/src/use-cases/operator-move.ts",
    "packages/adapters/kapso/src/patient-decoder.ts",
    "packages/adapters/mongo/src/patient-inbox.ts",
    "packages/adapters/mongo/src/payments/flow.ts",
    "packages/adapters/pey/src/preview.ts",
  ])
    assert.deepEqual(paths(path).selected, ["payments", "patient-flow"], path);
});

test("los submodules que no son backend no levantan servicios", () => {
  for (const path of ["landing", "dashboard", "mobile", "infra"])
    assert.deepEqual(paths(path).selected, [], path);
  assert.deepEqual(paths("backend").selected, all);
  assert.match(paths("backend").reasons[0], /API v1/);
});

test("infra, puntos compartidos y código nuevo desconocido cubren todos", () => {
  for (const path of [
    "apps/api/src/index.ts",
    "apps/worker/src/index.ts",
    "apps/worker/src/new-behavior.ts",
    "packages/adapters/kapso/src/receiver.ts",
    "packages/adapters/kapso/src/receiver.test.ts",
    "testing/e2e/support/v1.mjs",
    "testing/e2e/support/new-helper.mjs",
    "apps/api/src/main.ts",
    "packages/application/src/index.ts",
    "packages/application/src/index.test.ts",
    "packages/domain/src/index.ts",
    "packages/domain/src/index.test.ts",
    "packages/adapters/kapso/src/index.test.ts",
    "packages/adapters/mongo/src/index.ts",
    "packages/adapters/kapso/src/index.ts",
    "packages/config/src/index.ts",
    "pnpm-lock.yaml",
    "package.json",
    "apps/worker/package.json",
    "apps/worker/Dockerfile",
    "apps/worker/pnpm-lock.yaml",
    "apps/worker/.env.example",
    "apps/worker/config/runtime.ts",
    "compose.yaml",
    "docker/init.js",
    ".github/workflows/e2e.yml",
    "scripts/endpoints.mjs",
    "scripts/e2e/run.mjs",
    "testing/e2e/playwright.config.ts",
    "docs/executable.ts",
    "packages/domain/src/new.ts",
    "new-code.ts",
    "README.mdx",
  ]) {
    const plan = paths(path);
    assert.deepEqual(plan.selected, all, path);
    assert.match(plan.reasons[0], /compartid|desconocid|infraestructura/);
  }
});

test("solo documentación no requiere Docker; no oculta código mezclado", () => {
  const plan = paths(
    "README.md",
    "docs/guide.markdown",
    "packages/adapters/kapso/README.md",
  );
  assert.deepEqual(plan.selected, []);
  assert.equal(plan.reasons.length, 3);
  assert.deepEqual(paths("README.md", "new.ts").selected, all);
  assert.deepEqual(
    paths(
      "docs/archify/mariana.workflow.json",
      "docs/archify/sistema.html",
      "docs/archify/sistema.svg",
    ).selected,
    [],
  );
  assert.deepEqual(
    paths("docs/archify/sistema.html", "docs/archify/nuevo.mjs").selected,
    all,
  );
});

test("salida determinista, deduplicada y legible con nombres especiales", () => {
  const first = paths(
    "apps/worker/src/a.ts",
    "packages/application/src/test-replies.ts",
    "a\nb.ts",
  );
  assert.deepEqual(
    first,
    paths(
      "a\nb.ts",
      "packages/application/src/test-replies.ts",
      "apps/worker/src/a.ts",
      "a\nb.ts",
    ),
  );
  assert.deepEqual(first.selected, all);
  assert.equal(first.reasons.length, 3);
  assert.match(first.reasons[0], /a\\nb\.ts/);
});

test("modos explícitos no necesitan Git y rechazan ambigüedades", () => {
  assert.deepEqual(getPlan(["--all"], "/does-not-exist").selected, all);
  for (const id of all)
    assert.deepEqual(getPlan(["--flow", id]).selected, [id]);
  for (const args of [
    ["--flow"],
    ["--flow", "unknown"],
    ["--all", "--flow", "templates"],
    ["--base"],
    ["--base", ""],
    ["--base", "-x"],
    ["--base", "main", "--all"],
    ["--paths"],
    ["--paths", "../outside"],
    ["--paths", "/absolute"],
    ["--paths", "a.ts", "--all"],
    ["--wat"],
    ["stray"],
    null,
    [42],
  ])
    assert.throws(
      () => getPlan(args),
      /argumentos|Uso exclusivo/i,
      JSON.stringify(args),
    );
});

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "yacayo-impact-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  const write = (path, content = "initial\n") => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  };
  git("init", "--initial-branch=main");
  git("config", "user.email", "impact@example.invalid");
  git("config", "user.name", "Impact fixture");
  git("config", "commit.gpgsign", "false");
  return { root, git, write };
}

test("Git: vacío, staged + unstaged + untracked, borrados y ambas caras de renombre", (t) => {
  const { root, git, write } = fixture(t);
  write("apps/worker/src/old.ts");
  write("packages/application/src/test-replies.ts");
  write("README.md");
  git("add", ".");
  git("commit", "-m", "initial");
  assert.deepEqual(getPlan([], root).selected, []);
  write("README.md", "documentation\n");
  assert.deepEqual(getPlan([], root).selected, []);
  // Staged changes remain relevant even if worktree content returns to HEAD.
  write("packages/application/src/test-replies.ts", "staged\n");
  git("add", ".");
  write("packages/application/src/test-replies.ts");
  assert.deepEqual(getPlan([], root).selected, ["kapso-replies"]);
  const destination = "packages/adapters/kapso/src/receiver-renamed.ts";
  mkdirSync(dirname(join(root, destination)), { recursive: true });
  renameSync(join(root, "apps/worker/src/old.ts"), join(root, destination));
  git("add", "-A");
  write("packages/application/src/test-replies.ts", "unstaged\n");
  write("packages/adapters/mongo/src/test-replies space\nname.ts");
  const plan = getPlan([], root);
  assert.deepEqual(plan.selected, all);
  for (const path of [
    "apps/worker/src/old.ts",
    destination,
    "packages/application/src/test-replies.ts",
    "packages/adapters/mongo/src/test-replies space\nname.ts",
  ]) {
    assert.ok(
      plan.reasons.some((reason) => reason.startsWith(JSON.stringify(path))),
      path,
    );
  }
  assert.deepEqual(getPlan([], join(root, "apps/worker")), plan);
});

test("Git: --base usa merge-base, checkout HEAD exacto y cambios locales", (t) => {
  const { root, git, write } = fixture(t);
  write("README.md");
  git("add", ".");
  git("commit", "-m", "ancestor");
  git("branch", "feature");
  write("unrelated-on-main.ts");
  git("add", ".");
  git("commit", "-m", "base advanced");
  git("checkout", "feature");
  write("packages/application/src/test-replies.ts");
  git("add", ".");
  git("commit", "-m", "reply change");
  git("checkout", "--detach", "HEAD");
  assert.deepEqual(getPlan([], root).selected, []);
  const plan = getPlan(["--base", "main"], root);
  assert.deepEqual(plan.selected, ["kapso-replies"]);
  assert.equal(plan.reasons.length, 1);
  write("apps/worker/src/untracked.ts");
  assert.deepEqual(getPlan(["--base", "main"], root).selected, all);
  assert.throws(
    () => getPlan(["--base", "missing-ref"], root),
    /No se pudo comparar/,
  );
  git("checkout", "--orphan", "unrelated");
  git("rm", "-rf", ".");
  write("README.md", "unrelated\n");
  git("add", ".");
  git("commit", "-m", "unrelated root");
  assert.throws(() => getPlan(["--base", "main"], root), /merge-base/);
});

test("Git: errores de repositorio o HEAD ausente nunca producen éxito vacío", (t) => {
  const { root } = fixture(t);
  assert.throws(() => getPlan([], root), /No se pudo comparar/);
  const outside = mkdtempSync(join(tmpdir(), "yacayo-impact-outside-"));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  assert.throws(() => getPlan([], outside), /No se pudo comparar/);
});
