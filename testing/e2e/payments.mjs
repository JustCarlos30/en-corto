import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createV1, dayIn } from "./support/v1.mjs";
import { createWebhooks } from "./support/webhooks.mjs";

// Cobro de punta a punta por la API v1, como trabaja la profesional desde la
// app: plan «Cobrar» con anticipo → aprobar → el worker crea el cobro y le
// ofrece la cita al paciente → el paciente elige anticipo y notificación por
// WhatsApp → el worker manda el cobro CoDi (pey simulado) → webhook firmado de
// pey + consulta PAID → conciliación → «¡Ya cayó!» (evento, push y pago en
// /v1/payments) → recordatorio y asistencia → BAJA del paciente. Sin
// WhatsApp de la operadora: todo lo de ella va por /v1.

const PHONE = "5512340198";
const PATIENT = { alias: "Paty Pago", phone: "5522223333" };
const FROM = `52${PATIENT.phone}`;

/**
 * @param {Record<string, string>} env  Entorno del runner aislado.
 * @param {{
 *   mongo: (script: string) => Promise<string>,
 *   worker: (script: string) => Promise<string>,
 *   workerLogs: () => Promise<string>,
 * }} stack
 */
export async function runPayments(env, stack) {
  assert.equal(env.PAYMENTS_ENABLED, "1");
  assert.ok(
    env.BUSINESS_OPERATOR_PHONES.split(",").includes(`52${PHONE}`),
    "La operadora fija de payments está en el registro",
  );
  const { call, until, openEvents, login, runPlan } = createV1(env);
  const hooks = createWebhooks(env);
  const step = flowStep(stack);
  const logsBefore = (await stack.workerLogs()).split("\n").length;

  const { accessToken: token } = await login(PHONE, "payments");
  const events = await openEvents(token);
  try {
    // Un dispositivo para que el worker tenga a quién mandar el push.
    await call("devices", "/devices", 201, {
      token,
      body: {
        expoToken: `ExponentPushToken[e2e-${randomUUID().slice(0, 12)}]`,
        platform: "android",
      },
    });
    await call("patients", "/patients", 200, {
      token,
      body: { patients: [{ ...PATIENT, consent: true }] },
    });
    const ofPatient = async () =>
      (
        await call("charges", "/charges?limit=200", 200, { token })
      ).json.items.filter((c) => c.patient.alias === PATIENT.alias);
    assert.deepEqual(await ofPatient(), [], "Sin cobros previos");

    // ── Plan «Cobrar» con anticipo: aprobar crea el cobro y ofrece la cita ──
    const day = dayIn(2);
    const plan = await runPlan("cobrar", token, [
      `Cobrar ${PATIENT.alias} | 500 | ${day}T10:00:00-06:00 | Consulta | anticipo 200`,
    ]);
    assert.equal(plan.steps[0].kind, "chargeNew");
    assert.equal(plan.steps[0].state, "done", "El worker ejecutó el cobro");
    const [offered] = await until("cobro creado", ofPatient);
    assert.equal(offered.status, "offered", "Se le ofreció la cita");
    assert.deepEqual(
      [offered.depositMinor, offered.totalMinor],
      [20000, 50000],
      "Anticipo y total del plan",
    );
    assert.ok(!offered.verifiedAt);
    const id = offered.id;
    assert.equal(await step(id), "offer", "El paciente recibe la oferta");

    // ── El paciente elige por WhatsApp (webhooks firmados de Kapso) ──
    await hooks.kapso(FROM, { button: "pac_pagar" }).forged();
    const pagar = hooks.kapso(FROM, { button: "pac_pagar" });
    const acks = await Promise.all([
      pagar.deliver(["queued", "duplicate"]),
      pagar.deliver(["queued", "duplicate"]),
    ]);
    assert.deepEqual(acks.sort(), ["duplicate", "queued"], "Una sola entrega");
    await until("paso amount", async () => (await step(id)) === "amount");
    await hooks.kapso(FROM, { button: "pac_anticipo" }).deliver(["queued"]);
    await until("paso codi", async () => (await step(id)) === "codi");
    const chosen = (await call("charge", `/charges/${id}`, 200, { token }))
      .json;
    assert.equal(chosen.amountMinor, 20000, "Eligió pagar el anticipo");
    assert.equal(chosen.status, "offered", "Elegir no cobra todavía");
    await hooks.kapso(FROM, { button: "pac_codi_si" }).deliver(["queued"]);
    await until("paso method", async () => (await step(id)) === "method");
    await hooks.kapso(FROM, { button: "pac_push" }).deliver(["queued"]);
    await until("paso phone", async () => (await step(id)) === "phone");
    await hooks.kapso(FROM, { button: "pac_tel_si" }).deliver(["queued"]);
    const sent = await until("cobro CoDi enviado", async () => {
      const charge = (await call("charge", `/charges/${id}`, 200, { token }))
        .json;
      return charge.status === "pending" ? charge : null;
    });
    assert.equal(sent.payMethod, "push");
    await events.wait(
      "patient.alert payment_sent",
      (e) =>
        e.type === "patient.alert" &&
        e.data.chargeId === id &&
        e.data.kind === "payment_sent",
    );

    // ── Recordatorio del pago: paso de plan, lo programa el worker ──
    const at = new Date(Date.now() + 3600000)
      .toISOString()
      .replace(/\.\d{3}Z$/, "Z");
    const remind = await runPlan("recordar", token, [`Recordar ${id} | ${at}`]);
    assert.equal(remind.steps[0].kind, "remind");
    assert.equal(remind.steps[0].state, "done", "Recordatorio programado");

    // ── Webhook firmado de pey + consulta PAID → conciliación ──
    const paid = hooks.pey(id, 20000);
    await paid.forged();
    assert.notEqual(
      (await call("charge", `/charges/${id}`, 200, { token })).json.status,
      "verified",
      "Una firma inválida no acredita",
    );
    await paid.deliver();
    const verified = await until("pago verificado", async () => {
      const charge = (await call("charge", `/charges/${id}`, 200, { token }))
        .json;
      return charge.status === "verified" ? charge : null;
    });
    assert.ok(Date.parse(verified.verifiedAt) > 0, "verifiedAt del banco");
    assert.equal(verified.amountMinor, 20000);
    assert.equal(
      (await paid.deliver()).status,
      "duplicate",
      "La reentrega del aviso no acredita dos veces",
    );
    const payment = await until("pago en /payments", async () =>
      (await call("payments", "/payments", 200, { token })).json.items.find(
        (p) => p.chargeId === id,
      ),
    );
    assert.equal(payment.amountMinor, 20000);
    assert.equal(payment.alias, PATIENT.alias);

    // ── «¡Ya cayó!»: evento, push (preview) y comprobante al paciente ──
    const notice = await events.wait(
      "payment.verified",
      (e) => e.type === "payment.verified" && e.data.chargeId === id,
    );
    assert.equal(notice.data.amountMinor, 20000);
    assert.equal(notice.data.alias, PATIENT.alias);
    await events.wait(
      "charge.updated verified",
      (e) =>
        e.type === "charge.updated" &&
        e.data.chargeId === id &&
        e.data.status === "verified",
    );
    await until("push de ¡Ya cayó! en preview", async () =>
      (await stack.workerLogs())
        .split("\n")
        .slice(logsBefore - 1)
        .some((line) => /Push \(preview\):.*payment\.verified/.test(line)),
    );
    await until("comprobante al paciente", async () =>
      ["paid", "remind"].includes(await step(id)),
    );

    // ── Asistencia: cambia la cita, nunca el pago ──
    const attendance = await runPlan("asistencia", token, [
      `Asistencia ${id} | asistio`,
    ]);
    assert.equal(attendance.steps[0].state, "done");
    const after = (await call("charge", `/charges/${id}`, 200, { token })).json;
    assert.deepEqual(
      [after.attendance, after.status],
      ["attended", "verified"],
      "La asistencia no cambia el estado del pago",
    );

    // ── BAJA del paciente: firmada, sin sesión de nadie ──
    const stepBefore = await step(id);
    await hooks.kapso(FROM, "BAJA").deliver(["opted_out"]);
    const [patient] = (
      await call(
        "patients q",
        `/patients?q=${encodeURIComponent(PATIENT.alias)}`,
        200,
        { token },
      )
    ).json.items;
    assert.equal(patient.consent, false, "BAJA retira el consentimiento");
    const refused = await call("cobrar tras BAJA", "/plans", 422, {
      token,
      body: {
        steps: [
          `Cobrar ${PATIENT.alias} | 10 | ${dayIn(3)}T12:00:00-06:00 | Consulta`,
        ],
      },
    });
    assert.match(
      refused.json.error.message,
      /no tiene permiso/,
      "Sin consentimiento no se propone cobrar",
    );
    assert.equal(
      (await call("charge", `/charges/${id}`, 200, { token })).json.status,
      "verified",
      "BAJA no toca un pago verificado",
    );
    assert.equal(await step(id), stepBefore);
    console.log(
      "Pagos v1: plan con anticipo, oferta al paciente, elección por WhatsApp, cobro CoDi simulado, webhook firmado de pey, conciliación, ¡Ya cayó! (evento, push y /payments), recordatorio, asistencia y BAJA verificados sin proveedores reales.",
    );
  } finally {
    await events.close();
  }

  // Concurrencia del store de pagos con Mongo real (CAS, dedupe, pago tardío).
  console.log(
    await stack.worker(
      readFileSync(new URL("./support/payment-store.mjs", import.meta.url), {
        encoding: "utf8",
      }),
    ),
  );
}

/** Paso del flujo de cita guardado en Mongo (solo lectura, para esperar). */
export function flowStep(stack) {
  return async (id) => {
    assert.match(id, /^[a-f0-9]{16}$/);
    const raw = await stack.mongo(
      `print(JSON.stringify(db.payment_charges.findOne({ id: "${id}" }, { _id: 0, "flow.step": 1 })?.flow?.step ?? null))`,
    );
    return JSON.parse(raw.trim().split("\n").at(-1));
  };
}
