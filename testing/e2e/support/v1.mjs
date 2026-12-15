import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";

// Cliente mínimo de la API v1 para los recorridos E2E: peticiones con forma de
// contrato, espera con plazo, SSE con bearer en la cabecera y entrada por
// código de WhatsApp (preview devuelve `testCode`). Ningún cuerpo de
// respuesta, token ni teléfono entra a los mensajes de error.

export const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** @param {Record<string, string>} env  Entorno del runner aislado. */
export function createV1(env) {
  assert.equal(env.API_V1, "on");
  assert.equal(env.TEMPLATE_TEST_MODE, "preview");
  assert.ok(!env.KAPSO_API_KEY && !env.PEY_API_KEY, "Sin proveedores reales");
  const base = env.TEMPLATE_TEST_BASE_URL;
  assert.match(base ?? "", /^http:\/\/127\.0\.0\.1:\d+$/);

  async function call(label, path, status, { token, body, method } = {}) {
    let response;
    try {
      response = await fetch(new URL(`/v1${path}`, base), {
        method: method ?? (body === undefined ? "GET" : "POST"),
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: {
          accept: "application/json",
          ...(body === undefined ? {} : { "content-type": "application/json" }),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new Error(`v1 ${label}: no se pudo completar la petición`);
    }
    const allowed = Array.isArray(status) ? status : [status];
    assert.ok(
      allowed.includes(response.status),
      `v1 ${label}: estado HTTP inesperado ${response.status}`,
    );
    const text = await response.text();
    let json = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error(`v1 ${label}: respuesta no es JSON`);
      }
    }
    if (response.status >= 400)
      assert.ok(
        typeof json?.error?.code === "string" &&
          typeof json.error.message === "string",
        `v1 ${label}: error con forma de contrato`,
      );
    return { status: response.status, json };
  }

  async function until(label, check, ms = 15000) {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
      const value = await check();
      if (value) return value;
      await sleep(150);
    }
    throw new Error(`v1: ${label} no ocurrió en ${ms / 1000} s`);
  }

  // Cliente SSE con el bearer en la cabecera (como la app y el dashboard).
  async function openEvents(token) {
    const controller = new AbortController();
    const seen = [];
    let response;
    try {
      response = await fetch(new URL("/v1/events", base), {
        headers: {
          accept: "text/event-stream",
          authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });
    } catch {
      throw new Error("v1 events: no se pudo conectar");
    }
    assert.equal(response.status, 200, "v1 events: conexión SSE");
    assert.match(
      response.headers.get("content-type") ?? "",
      /^text\/event-stream/,
      "v1 events: content-type SSE",
    );
    let failure;
    const reading = (async () => {
      const decoder = new TextDecoder();
      let buffer = "";
      for await (const chunk of response.body) {
        buffer += decoder.decode(chunk, { stream: true });
        let end = buffer.indexOf("\n\n");
        while (end >= 0) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          end = buffer.indexOf("\n\n");
          const fields = {};
          for (const line of block.split("\n")) {
            if (!line || line.startsWith(":")) continue;
            const at = line.indexOf(":");
            const key = at < 0 ? line : line.slice(0, at);
            fields[key] =
              (fields[key] ? `${fields[key]}\n` : "") +
              (at < 0 ? "" : line.slice(at + 1).replace(/^ /, ""));
          }
          if (!fields.event) continue;
          try {
            // `data:` es el AppEvent completo; su `id` y `type` repiten el marco.
            const event = JSON.parse(fields.data ?? "null");
            if (event?.id !== fields.id || event.type !== fields.event)
              failure = new Error("v1 events: marco y AppEvent no coinciden");
            else seen.push(event);
          } catch {
            failure = new Error("v1 events: data no es JSON");
          }
        }
      }
    })().catch((error) => {
      if (!controller.signal.aborted) failure = error;
    });
    return {
      async wait(label, predicate, ms = 15000) {
        return until(
          `evento ${label}`,
          () => {
            if (failure) throw failure;
            return seen.find(predicate);
          },
          ms,
        );
      },
      seen: () => {
        if (failure) throw failure;
        return [...seen];
      },
      async close() {
        controller.abort();
        await reading;
      },
    };
  }

  /**
   * Entra con el código por WhatsApp (preview lo devuelve en `testCode`).
   * `phone` son 10 dígitos de México. Devuelve el par de tokens y su alcance.
   */
  async function login(phone, label = "login") {
    const otp = await call(`${label} otp`, "/auth/otp", 202, {
      body: { phone: `+52${phone}` },
    });
    assert.match(otp.json.testCode ?? "", /^\d{6}$/, "preview da testCode");
    const pair = (
      await call(`${label} verify`, "/auth/otp/verify", 200, {
        body: { phone, code: otp.json.testCode, deviceLabel: "E2E" },
      })
    ).json;
    assert.ok(TOKEN.test(pair.accessToken) && TOKEN.test(pair.refreshToken));
    return pair;
  }

  /** Planes de la app: propone, aprueba y espera a que el worker termine. */
  async function runPlan(label, token, steps) {
    const created = (
      await call(`${label} propone`, "/plans", 201, {
        token,
        body: { steps },
      })
    ).json;
    assert.equal(created.status, "pending", `${label}: plan pendiente`);
    assert.equal(created.source, "app");
    await call(`${label} aprueba`, `/plans/${created.id}/approve`, 200, {
      token,
      body: {},
    });
    return until(`${label} ejecutado`, async () => {
      const plan = (
        await call(`${label} plan`, `/plans/${created.id}`, 200, { token })
      ).json;
      return plan.status === "done" &&
        plan.steps.every((s) => s.state !== "pending")
        ? plan
        : null;
    });
  }

  return { base, call, until, openEvents, login, runPlan };
}

/** Día de la Ciudad de México (UTC−6) dentro de `days` días, AAAA-MM-DD. */
export const dayIn = (days) =>
  new Date(Date.now() - 6 * 3600000 + days * 86400000)
    .toISOString()
    .slice(0, 10);
