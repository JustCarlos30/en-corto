import assert from "node:assert/strict";
import { flowStep } from "./payments.mjs";
import { createV1, dayIn } from "./support/v1.mjs";
import { createWebhooks } from "./support/webhooks.mjs";

// Flujo de cita del paciente y los pasos de la profesional que lo acompañan,
// todo por /v1: el paciente pide cambio y escribe (patient.alert), la
// profesional mueve la cita por su cuenta (Mover) y le escribe dentro de la
// ventana de 24 h (Mensaje); fuera de la ventana el plan se rechaza. Después
// el paciente elige el total, aprende a activar CoDi y paga con QR.

const PHONE = "5512340197";
const PATIENT = { alias: "Pepe Cambio", phone: "5533334444" };
const QUIET = { alias: "Sin Ventana", phone: "5544445555" };
const FROM = `52${PATIENT.phone}`;

/**
 * @param {Record<string, string>} env  Entorno del runner aislado.
 * @param {{ mongo: (script: string) => Promise<string> }} stack
 */
export async function runPatientFlow(env, stack) {
  assert.ok(
    env.BUSINESS_OPERATOR_PHONES.split(",").includes(`52${PHONE}`),
    "La operadora fija de patient-flow está en el registro",
  );
  const { call, until, openEvents, login, runPlan } = createV1(env);
  const hooks = createWebhooks(env);
  const step = flowStep(stack);
  const { accessToken: token } = await login(PHONE, "patient-flow");
  const events = await openEvents(token);
  const charge = async (id) =>
    (await call("charge", `/charges/${id}`, 200, { token })).json;
  const press = async (button, next) => {
    await hooks.kapso(FROM, { button }).deliver(["queued"]);
    if (next)
      await until(`paso ${next}`, async () => (await step(id)) === next);
  };
  let id = "";
  try {
    await call("patients", "/patients", 200, {
      token,
      body: {
        patients: [
          { ...PATIENT, consent: true },
          { ...QUIET, consent: true },
        ],
      },
    });
    const day = dayIn(2);
    const plan = await runPlan("cobrar", token, [
      `Cobrar ${PATIENT.alias} | 800 | ${day}T12:00:00-06:00 | Consulta | anticipo 300`,
    ]);
    assert.equal(plan.steps[0].state, "done");
    const [offered] = await until("cobro ofrecido", async () =>
      (await call("charges", "/charges?limit=200", 200, { token })).json.items
        .filter((c) => c.patient.alias === PATIENT.alias)
        .filter((c) => c.status === "offered"),
    );
    id = offered.id;
    assert.equal(await step(id), "offer");

    // ── El paciente pide cambio y escribe: la profesional lo ve en la app ──
    await press("pac_cambiar", "reschedule");
    await hooks
      .kapso(FROM, "¿Puede ser el jueves en la tarde?")
      .deliver(["queued"]);
    await until("paso handoff", async () => (await step(id)) === "handoff");
    await events.wait(
      "patient.alert patient_message",
      (e) =>
        e.type === "patient.alert" &&
        e.data.chargeId === id &&
        e.data.kind === "patient_message",
    );

    // ── Mover: la profesional reagenda por su cuenta ──
    const past = await call("mover al pasado", "/plans", 422, {
      token,
      body: { steps: [`Mover ${id} | 2020-01-01T10:00:00-06:00`] },
    });
    assert.match(past.json.error.message, /ya pasó/);
    const newAt = `${dayIn(3)}T16:00:00-06:00`;
    const moved = await runPlan("mover", token, [`Mover ${id} | ${newAt}`]);
    assert.equal(moved.steps[0].kind, "move");
    assert.equal(moved.steps[0].state, "done", moved.steps[0].result);
    const after = await charge(id);
    assert.equal(
      Date.parse(after.appointmentAt),
      Date.parse(newAt),
      "La cita quedó en la fecha nueva",
    );
    assert.deepEqual(
      [after.status, after.amountMinor],
      ["offered", offered.amountMinor],
      "Mover no toca el cobro",
    );
    assert.equal(await step(id), "offer", "La oferta sigue igual");

    // ── Mensaje: ventana de 24 h abierta (el paciente escribió) y cerrada ──
    const text = "Hola Pepe, quedó tu cita el jueves a las 4.";
    const message = await runPlan("mensaje", token, [
      `Mensaje ${PATIENT.phone} | ${text}`,
    ]);
    assert.equal(message.steps[0].kind, "message");
    assert.equal(message.steps[0].state, "done", message.steps[0].result);
    assert.ok(
      message.steps[0].result.includes(text),
      "Mandó el texto aprobado",
    );
    const closed = await call("mensaje sin ventana", "/plans", 422, {
      token,
      body: { steps: [`Mensaje ${QUIET.phone} | Hola`] },
    });
    assert.match(closed.json.error.message, /ventana de 24 h/);
    await call("mensaje a un desconocido", "/plans", 422, {
      token,
      body: { steps: ["Mensaje 5599990000 | Hola"] },
    });

    // ── El paciente elige el total, aprende CoDi y paga con QR ──
    await press("pac_pagar", "amount");
    await press("pac_total", "codi");
    assert.equal((await charge(id)).amountMinor, 80000, "Eligió el total");
    await press("pac_codi_ayuda", "learn");
    await press("pac_codi_listo", "method");
    await press("pac_qr");
    const qr = await until("cobro QR", async () => {
      const current = await charge(id);
      return current.status === "pending" ? current : null;
    });
    assert.equal(qr.payMethod, "qr");
    await events.wait(
      "patient.alert payment_sent (QR)",
      (e) =>
        e.type === "patient.alert" &&
        e.data.chargeId === id &&
        e.data.kind === "payment_sent",
    );
    assert.equal(await step(id), "waiting", "Espera la confirmación del banco");
    console.log(
      "Flujo del paciente: pedir cambio y escribir (patient.alert), Mover, Mensaje con ventana abierta y cerrada, elegir total, aprender CoDi y pagar con QR verificados.",
    );
  } finally {
    await events.close();
  }
}
