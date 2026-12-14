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
  // API v1: el api crea, aprueba y rechaza planes (backend D10) pero nunca
  // lee conversaciones del asistente ni escribe cobros (D11).
  assert.ok(!granted("api", "FIND").has("assistant_conversations"));
  assert.ok(!granted("api", "INSERT").has("payment_charges"));
  assert.ok(!granted("api", "UPDATE").has("payment_charges"));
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

// Cada colección que abren los openers que usa apps/api (llamándolos de verdad
// contra Mongo) tiene CREATE_INDEX y CREATE_COLLECTION en el rol del api: sin
// ellos /v1 se cae al arrancar. Necesita MONGO_AUTH_TEST_URI (replica set) y
// el backend compilado (`pnpm build`); sin ellos se omite.
test("every collection the API opens is granted to the API", async (t) => {
  const uri = process.env.MONGO_AUTH_TEST_URI;
  if (!uri) return t.skip("MONGO_AUTH_TEST_URI sin definir");
  const { createRequire } = await import("node:module");
  const adapterDist = join(
    root,
    "backend/packages/adapters/mongo/dist/index.js",
  );
  const require = createRequire(adapterDist);
  const { Db } = require("mongodb");
  const opened = new Set();
  const original = Db.prototype.collection;
  Db.prototype.collection = function (name, ...rest) {
    opened.add(name);
    return original.call(this, name, ...rest);
  };
  const apiSrc = join(root, "backend/apps/api/src");
  const openers = new Set(
    files(apiSrc).flatMap((file) =>
      [
        ...readFileSync(file, "utf8").matchAll(/\.(open[A-Z][A-Za-z]*)\(\)/g),
      ].map((m) => m[1]),
    ),
  );
  const { connectTemplateStore } = await import(adapterDist);
  const mongo = await connectTemplateStore(
    `${uri.replace(/\/\?/, "/atlas_contract?")}`,
    {
      businessId: "platform",
      phoneNumberId: "123",
      mode: "preview",
    },
  );
  try {
    const scopes = [mongo, mongo.forBusiness("c0123456789abcdef0123")];
    for (const name of openers)
      for (const scope of scopes)
        if (typeof scope[name] === "function") await scope[name]();
  } finally {
    Db.prototype.collection = original;
    await mongo.close();
  }
  assert.ok(opened.size > 10, [...opened].join(","));
  for (const action of ["CREATE_INDEX", "CREATE_COLLECTION"]) {
    const allowed = granted("api", action);
    const missing = [...opened].filter(
      (c) => !LAB_ONLY.has(c) && !allowed.has(c),
    );
    assert.deepEqual(missing, [], `${action} del api`);
  }
});
