import assert from "node:assert/strict";
import { createV1 } from "./support/v1.mjs";

// Alta de una profesional nueva desde la app (ADR 0017, /v1/signup): código
// por WhatsApp a un número sin cuenta → sesión `signup` que solo ve /signup →
// borrador validado → confirmar activa la cuenta con su propio consultorio y
// promueve la sesión a `operator` sin pedir otro código.

const PHONE = "5512340180";

/** CLABE sintética con dígito verificador válido (pesos 3, 7, 1). */
function clabe(seventeen) {
  const weights = [3, 7, 1];
  const sum = [...seventeen].reduce(
    (total, digit, i) => total + ((Number(digit) * weights[i % 3]) % 10),
    0,
  );
  return `${seventeen}${(10 - (sum % 10)) % 10}`;
}

/** @param {Record<string, string>} env  Entorno del runner aislado. */
export async function runSignup(env) {
  assert.ok(
    !env.BUSINESS_OPERATOR_PHONES.split(",").includes(`52${PHONE}`),
    "El número del alta no es una operadora fija",
  );
  const { call, login } = createV1(env);
  const pair = await login(PHONE, "signup");
  assert.equal(pair.scope, "signup", "Sin cuenta, la sesión es de alta");
  const token = pair.accessToken;
  const denied = await call("me antes del alta", "/me", 403, { token });
  assert.equal(denied.json.error.code, "signup_required");
  await call("charges antes del alta", "/charges", 403, { token });
  assert.deepEqual(
    (await call("draft vacío", "/signup/draft", 200, { token })).json,
    { status: "prospecto", draft: null },
  );
  const input = {
    name: "Dra. Prueba",
    clinic: "Consultorio E2E",
    priceMinor: 70000,
    depositMinor: 20000,
    clabe: clabe("00218000011835971"),
    holder: "Prueba Sintética",
  };
  await call("draft CLABE inválida", "/signup/draft", 422, {
    token,
    method: "PUT",
    body: { ...input, clabe: "000000000000000001" },
  });
  const { draft } = (
    await call("draft", "/signup/draft", 200, {
      token,
      method: "PUT",
      body: input,
    })
  ).json;
  assert.equal(draft.clinic, input.clinic);
  assert.ok(
    !JSON.stringify(draft).includes(input.clabe),
    "El borrador no devuelve la CLABE completa",
  );
  const me = (
    await call("confirm", "/signup/confirm", 200, { token, method: "POST" })
  ).json;
  assert.equal(me.phone, PHONE);
  assert.notEqual(me.businessId, env.BUSINESS_ID, "Consultorio propio");
  assert.ok(["en-corto", "propio"].includes(me.channel));
  assert.equal(me.profile.depositMinor, 20000);
  await call("confirm repetido", "/signup/confirm", 409, {
    token,
    method: "POST",
  });
  // La misma sesión ya es de operadora: sin otro código.
  const promoted = (await call("me tras el alta", "/me", 200, { token })).json;
  assert.equal(promoted.businessId, me.businessId);
  const refreshed = (
    await call("refresh", "/auth/refresh", 200, {
      body: { refreshToken: pair.refreshToken },
    })
  ).json;
  assert.equal(refreshed.scope, "operator", "El refresh ya es de operadora");
  assert.deepEqual(
    (
      await call("charges propios", "/charges", 200, {
        token: refreshed.accessToken,
      })
    ).json.items,
    [],
    "Consultorio nuevo y aislado: sin cobros de otros",
  );
  console.log(
    "Alta v1: sesión signup, borrador validado, confirmación con consultorio propio y promoción a operadora verificados.",
  );
}
