import assert from "node:assert/strict";
import { createHash, createHmac, randomUUID } from "node:crypto";

// Simuladores de los proveedores para el stack aislado: webhooks firmados de
// Kapso (mensajes entrantes de WhatsApp) y de pey (pago CoDi recibido). La
// consulta del pago la contesta el gateway de preview del worker; nada sale a
// Kapso, pey ni Expo.

export const hash = (...parts) =>
  createHash("sha256").update(JSON.stringify(parts)).digest("hex");

/** @param {Record<string, string>} env  Entorno del runner aislado. */
export function createWebhooks(env) {
  assert.ok(
    env.KAPSO_WEBHOOK_SECRET &&
      /^\d+$/.test(env.KAPSO_PHONE_NUMBER_ID ?? "") &&
      env.TEMPLATE_TEST_MODE === "preview",
    "Se requiere el runner aislado con secretos efímeros",
  );
  const base = env.TEMPLATE_TEST_BASE_URL;

  async function post(path, status, options) {
    let response;
    try {
      response = await fetch(new URL(path, base), {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
        ...options,
      });
    } catch {
      throw new Error(`${path}: no se pudo completar la petición`);
    }
    assert.equal(response.status, status, `${path}: HTTP ${response.status}`);
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  /**
   * Mensaje entrante firmado de Kapso. `from` es el número completo
   * (52 + 10 dígitos). `input` es texto o `{ button: "pac_…" }` (botón de un
   * mensaje interactivo). `id` es el id del comando que el worker usa para
   * correlacionar su respuesta en el buzón privado de preview.
   */
  function kapso(from, input) {
    const delivery = randomUUID();
    const providerId = `wamid.${randomUUID()}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const scope = hash(
      "kapso.receiver.v1",
      env.KAPSO_PHONE_NUMBER_ID,
      from,
      "preview",
    );
    const content =
      typeof input === "string"
        ? { type: "text", text: { body: input } }
        : {
            type: "interactive",
            interactive: {
              type: "button_reply",
              button_reply: { id: input.button, title: "Opción" },
            },
          };
    const body = JSON.stringify({
      phone_number_id: env.KAPSO_PHONE_NUMBER_ID,
      message: {
        id: providerId,
        timestamp: String(timestamp),
        from,
        ...content,
        kapso: { direction: "inbound" },
      },
      conversation: { phone_number: from },
    });
    const sign = (raw) =>
      createHmac("sha256", env.KAPSO_WEBHOOK_SECRET).update(raw).digest("hex");
    const headers = {
      "content-type": "application/json",
      "x-webhook-event": "whatsapp.message.received",
      "x-webhook-payload-version": "v2",
      "x-idempotency-key": delivery,
      "x-webhook-signature": sign(body),
    };
    return {
      id: hash("kapso.message.v1", scope, providerId),
      /** Entrega el mensaje y devuelve el `status` del ACK. */
      async deliver(allowed) {
        const ack = await post("/webhooks/kapso", 200, { body, headers });
        assert.ok(
          ack && Object.keys(ack).length === 1 && allowed.includes(ack.status),
          `ACK de Kapso inesperado: ${ack?.status}`,
        );
        return ack.status;
      },
      /** El mismo cuerpo con una firma que no corresponde: 401. */
      forged: () =>
        post("/webhooks/kapso", 401, {
          body: `${body} `,
          headers,
        }),
    };
  }

  /**
   * Aviso firmado de pey (Standard Webhooks) de un cobro CoDi pagado. El id de
   * la transacción es el que el gateway de preview asignó al crear el cobro.
   */
  function pey(chargeId, amountMinor) {
    assert.match(env.PEY_WEBHOOK_SECRET ?? "", /^whsec_/);
    const transactionId = createHash("sha256")
      .update(chargeId)
      .digest("hex")
      .slice(0, 26)
      .toUpperCase();
    const event = JSON.stringify({
      type: "codi.pn.payment_received",
      apiKeyId: env.PEY_API_KEY_ID,
      bankAccountId: env.PEY_BANK_ACCOUNT_ID,
      transactionId,
      amount: amountMinor / 100,
      datePaid: Math.floor(Date.now() / 1000),
      metadata: { externalMetadata: { chargeId } },
    });
    const id = randomUUID();
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac(
      "sha256",
      Buffer.from(env.PEY_WEBHOOK_SECRET.slice(6), "base64"),
    )
      .update(`${id}.${timestamp}.${event}`)
      .digest("base64");
    const headers = {
      "content-type": "application/json",
      "webhook-id": id,
      "webhook-timestamp": timestamp,
      "webhook-signature": `v1,${signature}`,
    };
    return {
      deliver: () => post("/webhooks/pey", 200, { body: event, headers }),
      forged: () => post("/webhooks/pey", 401, { body: `${event} `, headers }),
    };
  }

  return { kapso, pey };
}

/**
 * Buzón privado de preview del worker: la respuesta de texto a quien escribió
 * al WhatsApp del consultorio. `readPrivate` lo provee el runner (lee el
 * archivo 0600 del tmpfs del worker sin imprimirlo).
 */
export function createMailbox(readPrivate, operatorId) {
  assert.match(operatorId, /^[a-f0-9]{64}$/);
  async function latest() {
    const raw = await readPrivate(operatorId, "reply");
    if (!raw) return null;
    try {
      const reply = JSON.parse(raw);
      assert.ok(
        Object.keys(reply).sort().join(",") === "id,text" &&
          typeof reply.text === "string",
        "Formato del buzón privado",
      );
      return reply;
    } catch (error) {
      if (error instanceof SyntaxError) return null; // el worker escribe
      throw error;
    }
  }
  return { latest };
}
