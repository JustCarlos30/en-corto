# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary (current surface audience): independent professionals who schedule and charge their patients** (the landing presents En Corto as a complete product; user decision 2026-12-08). The hackathon is the context, not the audience.
- **The product's user: an independent professional** (the demo persona is Mariana, a fictional nutritionist with a list of appointments for the day). She works in the mobile app and the web dashboard: she talks to her assistant, approves plans, creates and charges appointments, and wants to know who actually paid without chasing anyone.
- **The paying patient:** never signs in. Everything reaches them by WhatsApp: the invitation to book, the CoDi payment, reminders and reschedules. They pay from their own banking app with CoDi.

## Product Purpose

En Corto is a new way to charge with CoDi: it charges a professional's whole agenda, appointment by appointment, and the verified payment is what holds the appointment («cita apartada»). She asks and approves in one mobile app and one web dashboard, her patients are reached on WhatsApp and pay with CoDi from their own bank app, money goes straight to her account, and she gets «¡Ya cayó!» only when a payment is verified on the server. Success means one verified real payment shown end to end, without screenshots or a "ya te pagué" counting as proof. That has not happened yet.

## Positioning

**The charge is the product; the team of agents is how it gets done** (user direction, 15 Dec 2026, from the Deskathon lesson and the hackathon rubric: CoDi/pey weighs 30 %). CoDi already charges the person in front of you; En Corto charges the ones who are not: the patients on the agenda. Every text leads with CoDi, then the payment that holds the appointment, then bank verification, then the team, then the surfaces. Message, canonical example and vocabulary: `docs/marca.md`.

One way of working, two things that weigh the same:
1. **The professional works in the app and the dashboard; WhatsApp belongs to the patient.** The mobile app (Expo) and the web dashboard (React, served at `/app/` on the API origin) are the professional's only surfaces. Both are clients of API v1 (`/v1/*`) and hold no business rules: sign-in with Google (the WhatsApp access code is retired), sign-up, bank account (CLABE, CoDi registration through pey), Google Calendar connection, chat with «tu equipo», plans, charges, rescheduling, messages to patients inside the 24-hour window with consent, attendance, reminders, payments, patients, memory, patient alerts, and «¡Ya cayó!» over push and live events (SSE). «Tu equipo» (En Corto, La Agenda, El Recordatorio, Memoria, Quién es quién, El Banco) is a presentation layer mapped in the client from plan step types; underneath there is a single assistant with tools. Never present it as a real multi-agent system. WhatsApp reaches the patient with approved templates outside the 24-hour window and with free-form messages and buttons inside it.
2. **Money is verified, not believed.** The assistant or a form proposes, the professional approves (tapping «Aprobar» is the approval), the worker executes, the server verifies. A payment counts only when a signed pey webhook (`codi.pn.payment_received` for push, `codi.qr.payment_received` for QR) and a `GET /transaction/{id}` with `PAID` and matching ID, amount, `MXN`, `CODI` and type agree. Neither the LLM, a click, nor a screenshot replaces that. The API process never writes payment charges (its Atlas role has no write on `payment_charges`); the worker does. «¡Ya cayó!» arrives only after the bank confirms.

Production status, stated plainly (15 Dec 2026, reported by the team): API v1 and the web dashboard are live at `https://api.en-corto.com` (dashboard at `/app/`; the old CloudFront URL no longer works for sign-in), the Android app 1.0.0 is downloadable from the mobile repo's GitHub Releases (`en-corto.apk`), the landing is at `https://en-corto.com`, any Google account can sign in, and the five WhatsApp templates are approved by Meta and configured (`confirmacion_cita`, `cita_apartado`, `recordatorio_cita`, `recordatorio_confirmacion`, `pago_confirmado`). There is no record in the repos of a real verified payment, and push on the app is unverified. Current status lives in `docs/estado/README.md`; retired paths in `docs/estado/deuda.md#en-retiro`.

Product source of truth for the story (user, 2026-12-08): `~/Downloads/hackaton-mexico-codi-plan-tecnico.md` («En Corto»). A small server between Kapso and pey; the agent proposes, the professional decides; identity resolution (name → patient → 10-digit phone) is the heart of the agent; per-patient memory (who paid, who missed, who sent a fake capture) is the differentiator; the agenda counts «X de Y» and only moves on verified payments; reminders only to those still missing. Where the plan and the newer repo decision differ (plan: webhook + CEP; repo: signed webhook + `GET /transaction/{id}` PAID, CEP as supporting evidence), technical claims follow the repo: backend `docs/api/DECISIONS.md` and `docs/api/openapi.yaml`.

Main emphasis (updated 15 Dec 2026, backend D19): «Tu cuenta de Google es tu cuenta.» Entry is «Entrar con Google» → session in the app or the web. No new password. (The earlier «Tu número es tu cuenta» with a WhatsApp code was dropped because Meta did not approve the authentication template.) Show the sequence once instead of claiming difference; do not name or attack other hackathon projects on the landing.

Refinement lens (user research «Landing humana — referencias de diseño», 8 dic 2026, `~/Downloads/Landing humana — referencias de diseño.html`): the user keeps the current UI (color blocks incl. pink, giant words, shapes, glass, phones, wordmark) and uses the research only to refine it: chats that read as the product really working (names, amounts, times, waiting states), each headline a different sentence shape with a checkable number from the example, numbers over adjectives, proof placed where the doubt is born, decoration subordinate to content, closing repeats the hero CTA. No testimonial quotes (user rule), no invented location or live metrics.

## Operating Context

- Professional flow (app or web, API v1): «Entrar con Google» → sign-up if new (practice data, CLABE with check digit, summary, confirm) → Chat (home, with proposals «Por aprobar» inline), Feed, Finanzas («Van X de N»), Conectores, Apariencia, «Creación de contenido» (próximamente), and under Más: Por aprobar, Agenda, Pacientes, Cobros, Pagos, Avisos, the team's history, Quién es quién, El alma de tu equipo, Ajustes; live updates over `/v1/events` (SSE) and push for «¡Ya cayó!», plans waiting for approval, assistant replies and patient alerts.
- Patient flow (WhatsApp only, through Kapso): approved templates when the 24-hour window is closed (invitation for today `confirmacion_cita` or another day `cita_apartado`, day-before reminder `recordatorio_cita`, today-unconfirmed reminder `recordatorio_confirmacion`); the professional gets «¡Ya cayó!» as the `pago_confirmado` template («van X de N» of today's charges); inside the window, buttons to pay a deposit or the total, learn to activate CoDi, choose push or QR, confirm the CoDi phone, get the receipt, confirm attendance or ask to reschedule (up to 3 free slots; the professional approves the move in the app). The patient only picks options the professional set. `BAJA` stops all messages.
- CoDi payments through pey; CEP from Banxico as supporting evidence.
- «Confirmo» from the patient records a reply; it is not a payment and does not authorize a CoDi charge.

## Capabilities and Constraints

- **Implemented:** the patient's WhatsApp flow and the synthetic E2E demo `pnpm e2e --all` (no real provider calls, no real messages, no payments).
- **Implemented and live:** everything on API v1 (mobile app and web dashboard), covered end to end by the `app-v1` E2E flow and the clients' simulators. Both clients adapt their words to the business type (paciente/consulta, alumno/clase, cliente/cita). Contract and decisions: backend `docs/api/openapi.yaml` and `docs/api/DECISIONS.md`.
- **Not verified with real money:** a real CoDi charge end to end. Push and QR creation, the signed webhook, reconciliation, «¡Ya cayó!» and CLABE registration are deployed and are tested with simulators; there is no record in the repos of a real verified payment. Attaching a CEP was removed (backend PR #30).
- **Live, not separately verified:** the team's «alma» (soul). The assistant is described as three pieces: memory (what it remembers, implemented), connections (Google Calendar, bank account via pey, WhatsApp to patients; implemented) and soul (how the team works and speaks). Contract `GET/PUT /v1/soul` (backend D18) with `{voice: cercana|formal|directa, treatment: tu|usted, introduction (≤160 chars), rules (≤600 chars), updatedAt}`, used by the planner to draft and propose. It never alters approval, payment verification, consent, the 24-hour window or the fixed WhatsApp templates.
- No real verified payments yet. Payment verified, appointment confirmed, and CoDi activated are three different metrics.
- Out of scope: full clinical agenda, CFDI, inventory, subscriptions, custody, charging on behalf of third parties.

## Brand Commitments

- Name: **En Corto** (user decision, 2026-12-09). The notification phrase is **«¡Ya cayó!»**. The code scope stays `@encorto/*`.
- Tagline: **«Cobra toda tu agenda con CoDi. El pago aparta la cita.»** Say «tu equipo» and each character's name; never «bots» or «chatbot». Never claim an unpaid appointment is released automatically or that the day ends with an automatic report: neither exists in the code.
- Not an official WhatsApp product: never use WhatsApp's logo or claim affiliation.
- Copy in Mexican Spanish, direct and short.
- Standing visual preference (user, 2026-12-08): sit alongside current AI/startup product sites — Anthropic, Claude, OpenAI Codex/ChatGPT, Muse, Deskathon — at their craft level. Rejected: vernacular/folk costume (hand-painted signage), Phantom Workspace ADE look, and generic "AI slop" templates. The simulated WhatsApp conversations are the hero material.

## Evidence on Hand

- Docs: `README.md`, `docs/marca.md` (message and vocabulary), `docs/producto/*` (para personas), `docs/arquitectura/*`, `docs/estado/README.md`, `docs/hackaton/*`, backend `docs/api/DECISIONS.md` and `docs/api/openapi.yaml` (API v1).
- Client code: mobile and dashboard `src/lib/agents.ts` (the «tu equipo» table), their demo/simulator modes, and real bot texts in the backend `apps/` and `packages/`.
- Absent and must not be fabricated: real verified payments, customers, testimonials, metrics, pricing, prizes or hackathon dates beyond the docs, and a demo video.

## Product Principles

1. The landing presents the complete product (user decision 2026-12-08: no Hoy/Próximo labels). Still never fabricate customers, testimonials, metrics or pricing.
2. One way of working: the professional uses the app and the dashboard; WhatsApp is the patient's channel. Nothing moves money or messages a patient without the professional's explicit approval.
3. Propose → approve → worker executes → server verifies. Proof over promises: verification rules are the story, not a footnote.
4. «Tu equipo» is a presentation of one assistant with tools; never sell it as a real multi-agent system.
5. Personas and amounts in examples are fictional and labelled as such.

## Accessibility & Inclusion

WCAG AA contrast, keyboard access, visible focus, and respect for reduced-motion preferences.
