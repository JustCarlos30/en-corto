// Contrato entre submodules: cada colección que abre el adaptador de Mongo
// (backend) necesita permiso en el rol de Atlas (infra/aws/atlas/users.tf).
// Sin CREATE_COLLECTION/CREATE_INDEX el servicio se cae al arrancar en
// producción aunque todas las pruebas de cada repo pasen por separado.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = new URL("..", import.meta.url).pathname;
const src = join(root, "backend/packages/adapters/mongo/src");
const users = readFileSync(join(root, "infra/aws/atlas/users.tf"), "utf8");
// Solo existe en el laboratorio sin empresa (preview), nunca en Atlas.
const LAB_ONLY = new Set(["test_replies"]);

const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return name.endsWith(".ts") && !name.endsWith(".test.ts") ? [path] : [];
  });

const used = new Set(
  files(src).flatMap((file) =>
    [
      ...readFileSync(file, "utf8").matchAll(
        /collection(?:<[^>]*>)?\(\s*"([a-z_]+)"/g,
      ),
    ].map((m) => m[1] ?? ""),
  ),
);

const granted = (service, action) => {
  const block = users.split(`    ${service} = {`)[1]?.split("    }")[0] ?? "";
  const list = new RegExp(`${action}\\s*=\\s*\\[([^\\]]*)\\]`).exec(block)?.[1];
  return new Set([...(list ?? "").matchAll(/"([a-z_]+)"/g)].map((m) => m[1]));
};

test("every collection the adapter opens can be created and indexed by the worker", () => {
  assert.ok(used.size > 5);
  for (const action of ["CREATE_COLLECTION", "CREATE_INDEX"]) {
    const allowed = granted("worker", action);
    const missing = [...used].filter(
      (c) => !LAB_ONLY.has(c) && !allowed.has(c),
    );
    assert.deepEqual(missing, [], `${action} del worker`);
  }
});

test("the patient inbox is writable by the API and claimable by the worker", () => {
  assert.ok(granted("api", "INSERT").has("patient_inbox"));
  assert.ok(granted("api", "CREATE_INDEX").has("patient_inbox"));
  assert.ok(granted("worker", "FIND").has("patient_inbox"));
  assert.ok(granted("worker", "UPDATE").has("patient_inbox"));
  // La API nunca escribe cobros: un webhook comprometido no puede acreditar.
  assert.ok(!granted("api", "UPDATE").has("payment_charges"));
});

test("the panel reads and forgets memory and starts OAuth, nothing more", () => {
  assert.ok(granted("api", "FIND").has("business_memory"));
  assert.ok(granted("api", "UPDATE").has("business_memory"));
  assert.ok(granted("api", "CREATE_INDEX").has("business_memory"));
  assert.ok(!granted("api", "INSERT").has("business_memory"));
  assert.ok(granted("api", "INSERT").has("oauth_requests"));
  assert.ok(granted("api", "UPDATE").has("oauth_connections"));
  assert.ok(granted("worker", "UPDATE").has("oauth_connections"));
  assert.ok(!granted("api", "FIND").has("assistant_plans"));
  assert.doesNotMatch(users, /REMOVE/);
});

test("Google login: the API starts and proposes, the worker confirms, nobody deletes", () => {
  for (const action of ["FIND", "INSERT", "UPDATE"])
    for (const collection of ["web_login_requests", "web_identities"])
      assert.ok(granted("api", action).has(collection), `${action} api`);
  assert.ok(granted("worker", "INSERT").has("web_login_requests"));
  assert.ok(!granted("worker", "FIND").has("web_login_requests"));
  assert.ok(!granted("worker", "UPDATE").has("web_login_requests"));
  assert.ok(granted("worker", "FIND").has("web_identities"));
  assert.ok(granted("worker", "UPDATE").has("web_identities"));
  assert.ok(!granted("worker", "INSERT").has("web_identities"));
  for (const service of ["api", "worker"])
    for (const action of ["CREATE_INDEX", "CREATE_COLLECTION"])
      for (const collection of ["web_login_requests", "web_identities"])
        assert.ok(granted(service, action).has(collection));
  assert.doesNotMatch(users, /REMOVE/);
});
