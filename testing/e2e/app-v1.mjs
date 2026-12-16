import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { createV1, TOKEN } from "./support/v1.mjs";

// API v1 (app móvil y dashboard) contra el stack aislado en preview: código
// por WhatsApp (testCode), tokens que rotan, /me, SSE, plan → aprobación →
// el worker ejecuta y crea el cobro, cancelación, push y chat. Nada sale a
// proveedores reales. Ningún cuerpo de respuesta, token ni teléfono entra a
// los mensajes de error.

const PHONE = "5512340199";
const PATIENT = { alias: "Ana App", phone: "5511112222" };
const SENT = ["offered", "sending", "pending"];

/**
 * @param {Record<string, string>} env  Entorno del runner aislado.
 * @param {{
 *   mongo: (script: string) => Promise<string>,
 *   worker: (script: string) => Promise<string>,
 *   ipOf: (service: string) => Promise<string>,
 *   workerLogs: () => Promise<string>,
 * }} stack
 */
export async function runAppV1(env, stack) {
  assert.ok(
    env.BUSINESS_OPERATOR_PHONES.split(",").includes(`52${PHONE}`),
    "La operadora fija de app-v1 está en el registro",
  );
  const { call, until, openEvents } = createV1(env);

  // Solo el worker escribe `payment_charges` (D11). El perfilador de Mongo
  // registra quién (IP del contenedor) escribió esa colección.
  const profile = {
    start: () =>
      stack.mongo(
        `db.setProfilingLevel(0); db.system.profile.drop();
         db.setProfilingLevel(2, { filter: { ns: "yacayo.payment_charges" } });
         print("ok")`,
      ),
    async writes() {
      const raw = await stack.mongo(
        // Solo lo que cambió documentos: el worker sondea con findAndModify
        // que no encuentra nada, y eso no es escribir un cobro.
        `print(EJSON.stringify(db.system.profile.find({ ns: "yacayo.payment_charges", $or: [
           { ninserted: { $gt: 0 } }, { nModified: { $gt: 0 } },
           { nUpserted: { $gt: 0 } }, { ndeleted: { $gt: 0 } } ] })
           .toArray().map(p => ({ client: p.client, at: p.ts.toISOString() })), { relaxed: true }))`,
      );
      return JSON.parse(raw.trim().split("\n").at(-1));
    },
    stop: () => stack.mongo(`db.setProfilingLevel(0); print("ok")`),
  };
  // En serie: el runner ejecuta un comando de Docker a la vez.
  const apiIp = await stack.ipOf("api");
  const workerIp = await stack.ipOf("worker");
  assert.ok(apiIp && workerIp && apiIp !== workerIp, "IPs de api y worker");

  let events;
  const pushesBefore = (await stack.workerLogs()).split("\n").length;
  try {
    // ── Entrar: código por WhatsApp (preview lo devuelve) → tokens ──
    await call("me sin sesión", "/me", 401);
    await call("me con token falso", "/me", 401, { token: "x".repeat(43) });
    await call("otp teléfono inválido", "/auth/otp", 400, {
      body: { phone: "123" },
    });
    const otp = await call("otp", "/auth/otp", 202, {
      body: { phone: `+52${PHONE}` },
    });
    assert.match(
      otp.json.testCode ?? "",
      /^\d{6}$/,
      "preview devuelve testCode",
    );
    assert.ok(Date.parse(otp.json.expiresAt) > Date.now(), "expiresAt futuro");
    await call("otp repetido", "/auth/otp", 429, { body: { phone: PHONE } });
    const wrong = otp.json.testCode === "000000" ? "111111" : "000000";
    await call("otp incorrecto", "/auth/otp/verify", 401, {
      body: { phone: PHONE, code: wrong },
    });
    const first = (
      await call("otp verify", "/auth/otp/verify", 200, {
        body: { phone: PHONE, code: otp.json.testCode, deviceLabel: "E2E" },
      })
    ).json;
    assert.equal(first.scope, "operator", "Operadora fija entra como operator");
    assert.ok(TOKEN.test(first.accessToken) && TOKEN.test(first.refreshToken));
    await call("otp ya canjeado", "/auth/otp/verify", 401, {
      body: { phone: PHONE, code: otp.json.testCode },
    });

    // ── Rotación del refresh ──
    const second = (
      await call("refresh", "/auth/refresh", 200, {
        body: { refreshToken: first.refreshToken },
      })
    ).json;
    assert.ok(
      second.refreshToken !== first.refreshToken &&
        second.accessToken !== first.accessToken &&
        second.scope === "operator",
      "El refresh rota ambos tokens",
    );
    const token = second.accessToken;
    const me = (await call("me", "/me", 200, { token })).json;
    assert.equal(me.businessId, env.BUSINESS_ID);
    assert.equal(me.phone, PHONE);
    assert.match(me.operatorId, /^[a-f0-9]{64}$/);
    const sessions = (await call("sessions", "/auth/sessions", 200, { token }))
      .json.items;
    assert.equal(sessions.filter((s) => s.current).length, 1, "Sesión actual");

    // ── Eventos en vivo ──
    events = await openEvents(token);
    await sleep(500);

    // ── Push: dispositivo y preferencias ──
    const expoToken = `ExponentPushToken[e2e-${randomUUID().slice(0, 12)}]`;
    const device = (
      await call("devices", "/devices", 201, {
        token,
        body: { expoToken, platform: "ios" },
      })
    ).json;
    assert.equal(device.platform, "ios");
    const again = (
      await call("devices repetido", "/devices", 201, {
        token,
        body: { expoToken, platform: "ios" },
      })
    ).json;
    assert.equal(again.id, device.id, "Registro idempotente por token");
    await call("devices token inválido", "/devices", [400, 422], {
      token,
      body: { expoToken: "no-es-expo", platform: "ios" },
    });
    const prefs = (
      await call("prefs", "/notifications/preferences", 200, { token })
    ).json;
    assert.deepEqual(
      [prefs.paymentVerified, prefs.planCreated, prefs.chatMessage],
      [true, true, true],
      "Preferencias por omisión",
    );
    const patched = (
      await call("prefs patch", "/notifications/preferences", 200, {
        token,
        method: "PATCH",
        body: { chatMessage: false },
      })
    ).json;
    assert.equal(patched.chatMessage, false);
    assert.equal(patched.planCreated, true);
    assert.equal(
      (await call("prefs", "/notifications/preferences", 200, { token })).json
        .chatMessage,
      false,
      "La preferencia se guarda",
    );
    await call("prefs inválidas", "/notifications/preferences", [400, 422], {
      token,
      method: "PATCH",
      body: { inventada: true },
    });

    // ── Paciente con consentimiento ──
    const saved = (
      await call("patients", "/patients", 200, {
        token,
        body: { patients: [{ ...PATIENT, consent: true }] },
      })
    ).json;
    assert.equal(saved.saved, 1);
    const [patient] = (
      await call(
        "patients q",
        `/patients?q=${encodeURIComponent("Ana App")}`,
        200,
        {
          token,
        },
      )
    ).json.items;
    assert.ok(patient?.alias === PATIENT.alias && patient.consent);
    assert.match(patient.id, /^[0-9a-f]{24}$/);

    // ── Plan desde la app: solo propone; el api no crea cobros ──
    await profile.start();
    const day = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const charges = async () =>
      (await call("charges", "/charges?limit=200", 200, { token })).json.items;
    const ofPatient = async () =>
      (await charges()).filter((c) => c.patient.alias === PATIENT.alias);
    assert.deepEqual(await ofPatient(), [], "Sin cobros previos");
    await call("plans paso inválido", "/plans", 422, {
      token,
      body: { steps: ["Transferir todo a otra cuenta"] },
    });
    const created = (
      await call("plans", "/plans", 201, {
        token,
        body: {
          steps: [
            `Cobrar ${PATIENT.alias} | 650 | ${day}T10:00:00-06:00 | Consulta`,
          ],
        },
      })
    ).json;
    assert.equal(created.status, "pending");
    assert.equal(created.source, "app");
    assert.equal(created.steps.length, 1);
    assert.equal(created.steps[0].kind, "chargeNew");
    await events.wait(
      "plan.created",
      (e) => e.type === "plan.created" && e.data.planId === created.id,
    );
    await sleep(1000);
    assert.deepEqual(await ofPatient(), [], "Proponer no crea cobros");
    assert.deepEqual(await profile.writes(), [], "Nadie escribió cobros aún");

    // ── Aprobar: el worker ejecuta y crea el cobro ──
    const approvedAt = Date.now();
    const approved = (
      await call("plans approve", `/plans/${created.id}/approve`, 200, {
        token,
        body: {},
      })
    ).json.plan;
    assert.ok(["pending", "done"].includes(approved.status));
    await call("plans approve repetido", `/plans/${created.id}/approve`, 409, {
      token,
      body: {},
    });
    const done = await until("plan ejecutado", async () => {
      const plan = (await call("plan", `/plans/${created.id}`, 200, { token }))
        .json;
      return plan.status === "done" &&
        plan.steps.every((s) => s.state !== "pending")
        ? plan
        : null;
    });
    assert.equal(done.steps[0].state, "done", "El paso del cobro se ejecutó");
    await events.wait(
      "plan.updated",
      (e) =>
        e.type === "plan.updated" &&
        e.data.planId === created.id &&
        e.data.status === "done",
    );
    const [charge] = await until("cobro creado", ofPatient);
    assert.equal(charge.amountMinor, 65000);
    assert.equal(charge.patient.id, patient.id, "Mismo id opaco de paciente");
    assert.match(charge.patient.phoneLast4, /^\d{4}$/);
    assert.ok(
      SENT.includes(charge.status),
      "Cobro aprobado y enviado (simulado)",
    );
    assert.ok(!charge.verifiedAt, "Sin pago confirmado no hay verifiedAt");
    const writes = await profile.writes();
    assert.ok(writes.length > 0, "El perfilador vio la escritura del cobro");
    assert.deepEqual(
      [...new Set(writes.map((w) => w.client))],
      [workerIp],
      "Solo el worker escribe payment_charges",
    );
    assert.ok(
      writes.every((w) => Date.parse(w.at) >= approvedAt - 1000),
      "El cobro se escribe al ejecutar el plan aprobado",
    );
    assert.equal(
      (await call("payments", "/payments", 200, { token })).json.items.filter(
        (p) => p.chargeId === charge.id,
      ).length,
      0,
      "Un cobro enviado no es un pago",
    );

    // ── Cancelar: un cobro enviado y sin pagar sí (D24), igual que un
    // borrador; siempre lo escribe el worker ──
    const cancelSent = await call(
      "cancel enviado",
      `/charges/${charge.id}/cancel`,
      [200, 202],
      { token, body: {} },
    );
    if (cancelSent.status === 200)
      assert.equal(cancelSent.json.status, "cancelled");
    await until(
      "cobro enviado cancelado",
      async () =>
        (await call("charge", `/charges/${charge.id}`, 200, { token })).json
          .status === "cancelled",
    );
    await call("cancel enviado repetido", `/charges/${charge.id}/cancel`, 409, {
      token,
      body: {},
    });
    // Por /v1 un `chargeNew` aprobado nunca deja borrador: lo crea y lo manda
    // el worker en el mismo paso. Los borradores solo salen del asistente
    // (LLM, apagado en E2E), así que el borrador se siembra con el store del
    // worker, dentro del contenedor del worker (sigue siendo la única IP que
    // escribe cobros para el perfilador).
    const draftId = randomBytes(8).toString("hex");
    await stack.worker(seedDraft(env.BUSINESS_ID, me.operatorId, draftId, day));
    assert.equal(
      (await call("charge", `/charges/${draftId}`, 200, { token })).json.status,
      "draft",
    );
    const cancel = await call(
      "cancel",
      `/charges/${draftId}/cancel`,
      [200, 202],
      {
        token,
        body: {},
      },
    );
    if (cancel.status === 200) assert.equal(cancel.json.status, "cancelled");
    await until(
      "borrador cancelado",
      async () =>
        (await call("charge", `/charges/${draftId}`, 200, { token })).json
          .status === "cancelled",
    );
    await events.wait(
      "charge.updated",
      (e) =>
        e.type === "charge.updated" &&
        e.data.chargeId === draftId &&
        e.data.status === "cancelled",
    );
    await call("cancel repetido", `/charges/${draftId}/cancel`, 409, {
      token,
      body: {},
    });
    assert.ok(
      (await profile.writes()).every((w) => w.client === workerIp),
      "Cancelar tampoco escribe cobros desde el api",
    );

    // ── Chat con el asistente: se guarda y se encola, idempotente ──
    const clientId = randomUUID();
    const sent = (
      await call("chat", "/chat/messages", 202, {
        token,
        body: { text: "¿Qué tengo mañana?", clientId },
      })
    ).json;
    assert.equal(sent.role, "operadora");
    assert.equal(sent.channel, "app");
    const resent = (
      await call("chat repetido", "/chat/messages", 202, {
        token,
        body: { text: "¿Qué tengo mañana?", clientId },
      })
    ).json;
    assert.equal(resent.id, sent.id, "Mismo clientId, mismo mensaje");
    const history = (
      await call("chat historial", "/chat/messages", 200, { token })
    ).json.items;
    assert.equal(
      history.filter((m) => m.id === sent.id).length,
      1,
      "El mensaje queda guardado una vez",
    );
    await events.wait(
      "chat.message",
      (e) => e.type === "chat.message" && e.data.messageId === sent.id,
    );
    const reply = await events.wait(
      "respuesta del asistente",
      (e) => e.type === "chat.message" && e.data.role === "asistente",
      30000,
    );
    await until("respuesta en el historial", async () =>
      (
        await call("chat historial", "/chat/messages", 200, { token })
      ).json.items.some(
        (m) => m.id === reply.data.messageId && m.role === "asistente",
      ),
    );

    // ── Push en preview: plan.created avisa sin salir a Expo ──
    const logs = (await stack.workerLogs()).split("\n").slice(pushesBefore - 1);
    assert.ok(
      logs.some((line) => /push.*preview/i.test(line)),
      "El worker simuló el push en preview",
    );
    assert.ok(
      !logs.some((line) => /Push failed/.test(line)),
      "El push no intentó salir a Expo",
    );
    await call("devices delete", `/devices/${device.id}`, 204, {
      token,
      method: "DELETE",
    });
    await call("devices delete repetido", `/devices/${device.id}`, 404, {
      token,
      method: "DELETE",
    });

    // ── Reúso del refresh: revoca toda la familia ──
    await call("refresh reusado", "/auth/refresh", 401, {
      body: { refreshToken: first.refreshToken },
    });
    await call("refresh tras reúso", "/auth/refresh", 401, {
      body: { refreshToken: second.refreshToken },
    });
    await call("me tras reúso", "/me", 401, { token });
    console.log(
      "App v1: código por WhatsApp, rotación y reúso del refresh, /me, SSE, plan aprobado ejecutado por el worker (solo el worker escribe cobros), cancelación, push en preview, preferencias y chat verificados.",
    );
  } finally {
    await events?.close();
    await profile.stop().catch(() => {});
  }
}

/** Script del worker que guarda un borrador de cobro de PATIENT (fixture). */
function seedDraft(businessId, operatorId, id, day) {
  assert.match(businessId, /^[a-z0-9][a-z0-9_-]{0,63}$/);
  assert.match(operatorId, /^[a-f0-9]{64}$/);
  assert.match(id, /^[a-f0-9]{16}$/);
  assert.match(day, /^\d{4}-\d{2}-\d{2}$/);
  const now = new Date();
  const charge = {
    id,
    operatorId,
    patient: { ...PATIENT, consent: true, reminders: true },
    amountMinor: 30000,
    concept: "Consulta",
    appointmentAt: `${day}T12:00:00-06:00`,
    createdAt: now.toISOString(),
    draftExpiresAt: new Date(now.getTime() + 600000).toISOString(),
    status: "draft",
    attendance: "scheduled",
  };
  return `import { connectTemplateStore } from "@encorto/adapter-mongo";
const mongo = await connectTemplateStore(process.env.MONGO_URI, {
  businessId: ${JSON.stringify(businessId)}, mode: "preview" });
try {
  await (await mongo.openPaymentStore()).draft(${JSON.stringify(charge)});
} finally {
  await mongo.close();
}`;
}
