import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { createV1 } from "./support/v1.mjs";
import { createMailbox, createWebhooks, hash } from "./support/webhooks.mjs";

// WhatsApp es solo del paciente (D16): si la profesional le escribe al bot,
// el worker contesta una sola vez cada 24 h dónde está la app, sin LLM, sin
// comandos y sin abrir sesión. Lo que mande después (incluido «Entrar») no
// recibe respuesta ni abre nada. La respuesta se lee del buzón privado de
// preview del worker.

const PHONE = "525512340196";
const QUIET_MS = 3000;

/**
 * @param {Record<string, string>} env  Entorno del runner aislado.
 * @param {(operatorId: string, kind: "reply") => Promise<string>} readPrivate
 */
export async function runOperatorPointer(env, readPrivate) {
  assert.ok(
    env.BUSINESS_OPERATOR_PHONES.split(",").includes(PHONE),
    "La operadora fija de operator-pointer está en el registro",
  );
  const { base, call } = createV1(env);
  const hooks = createWebhooks(env);
  // operatorId sobre el número canónico (52 + 10 dígitos), como el registro.
  const operatorId = hash(
    "kapso.business.operator.v1",
    env.BUSINESS_ID,
    env.KAPSO_PHONE_NUMBER_ID,
    PHONE,
  );
  const mailbox = createMailbox(readPrivate, operatorId);
  assert.equal(await mailbox.latest(), null, "Buzón vacío al empezar");

  const first = hooks.kapso(PHONE, "¿Qué tengo mañana?");
  await first.deliver(["queued"]);
  const deadline = Date.now() + 30000;
  let reply = null;
  while (!reply && Date.now() < deadline) {
    const latest = await mailbox.latest();
    if (latest?.id === first.id) reply = latest.text;
    else await sleep(100);
  }
  assert.ok(reply, "El worker contestó en 30 s");
  assert.ok(
    reply.includes(`${env.BUSINESS_PUBLIC_ORIGIN}/app/`),
    "La respuesta dice dónde está la app",
  );
  assert.ok(
    !/Solicitudes:|PRUEBA|Última respuesta|SIMULACIÓN/.test(reply),
    "Sin comandos ni asistente por WhatsApp",
  );

  // Una vez cada 24 h: ni otro texto ni «Entrar» reciben respuesta.
  for (const text of ["Entrar", "Uso"]) {
    await hooks.kapso(PHONE, text).deliver(["queued"]);
  }
  await sleep(QUIET_MS);
  assert.equal(
    (await mailbox.latest())?.id,
    first.id,
    "Una sola respuesta por ventana",
  );
  // «Entrar» por WhatsApp no abre sesión: la sesión web por cookie ya no
  // existe (su ruta da 404) y la de la app sigue pidiendo token.
  const me = await fetch(new URL("/auth/me", base), {
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(me.status, 404, "La sesión web por cookie ya no existe");
  await me.body?.cancel();
  await call("me sin token", "/me", 401);
  console.log(
    "WhatsApp de la operadora: una sola respuesta «la app está en…», sin comandos ni sesión verificado.",
  );
}
