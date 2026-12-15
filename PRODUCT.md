# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary (current surface audience): independent professionals who schedule and charge their patients** (the landing presents En Corto as a complete product; user decision 2026-12-08). The hackathon is the context, not the audience.
- **The product's user: an independent professional** (the demo persona is Mariana, a fictional nutritionist with a list of appointments for the day). She works in the mobile app and the web dashboard: she talks to her assistant, approves plans, creates and charges appointments, and wants to know who actually paid without chasing anyone.
- **The paying patient:** never signs in. Everything reaches them by WhatsApp: the invitation to book, the CoDi payment, reminders and reschedules. They pay from their own banking app with CoDi.

## Product Purpose

En Corto lets a professional run appointments, reminders and payment collection from one mobile app and one web dashboard, while her patients are reached on WhatsApp, and tells her «¡Ya cayó!» only when a payment is verified on the server. Success means one verified real payment shown end to end, without screenshots or a "ya te pagué" counting as proof. That has not happened yet.

## Positioning

One way of working, two things that weigh the same:
1. **The professional works in the app and the dashboard; WhatsApp belongs to the patient.** The mobile app (Expo) and the web dashboard (React, served at `/app/` on the API origin) are the professional's only surfaces. Both are clients of API v1 (`/v1/*`) and hold no business rules: sign-up, sign-in with a 6-digit code delivered by a WhatsApp authentication template, bank account (CLABE, CoDi registration through pey), Google Calendar connection, chat with «tu equipo», plans, charges, rescheduling, messages to patients inside the 24-hour window with consent, attendance, reminders, payments, patients, memory, patient alerts, and «¡Ya cayó!» over push and live events (SSE). «Tu equipo» (En Corto, La Agenda, El Recordatorio, Memoria, Quién es quién, El Banco) is a presentation layer mapped in the client from plan step types; underneath there is a single assistant with tools. Never present it as a real multi-agent system. WhatsApp reaches the patient with approved templates outside the 24-hour window and with free-form messages and buttons inside it.
2. **Money is verified, not believed.** The assistant or a form proposes, the professional approves (tapping «Aprobar» is the approval), the worker executes, the server verifies. A payment counts only when a signed pey webhook (`codi.pn.payment_received` for push, `codi.qr.payment_received` for QR) and a `GET /transaction/{id}` with `PAID` and matching ID, amount, `MXN`, `CODI` and type agree. Neither the LLM, a click, nor a screenshot replaces that. The API process never writes payment charges (its Atlas role has no write on `payment_charges`); the worker does. «¡Ya cayó!» arrives only after the bank confirms.

Production status, stated plainly: the code is on `main` of every submodule, but production runs with `API_V1=off`, so `/v1` answers 404 and the app and the dashboard do not work in production today. Production still serves the previous operator path while it is retired (see `docs/tecnico/deuda-arquitectura.md#en-retiro`); it is not an alternative and the docs do not describe it as one. Turning v1 on requires Atlas roles, a phone migration, secrets and Meta's approval of the access-code template.

Product source of truth for the story (user, 2026-12-08): `~/Downloads/hackaton-mexico-codi-plan-tecnico.md` («En Corto»). A small server between Kapso and pey; the agent proposes, the professional decides; identity resolution (name → patient → 10-digit phone) is the heart of the agent; per-patient memory (who paid, who missed, who sent a fake capture) is the differentiator; the agenda counts «X de Y» and only moves on verified payments; reminders only to those still missing. Where the plan and the newer repo decision differ (plan: webhook + CEP; repo: signed webhook + `GET /transaction/{id}` PAID, CEP as supporting evidence), technical claims follow the repo: backend `docs/api/DECISIONS.md` and `docs/api/openapi.yaml`.

Main emphasis (user research «Ganadores — onboarding y auth», 8 dic 2026, `~/Downloads/Ganadores — onboarding y auth (1).html`): «Tu número es tu cuenta.» Entry is phone number → 6-digit code by WhatsApp → session in the app or the dashboard. No email and no password. Show the sequence once instead of claiming difference; do not name or attack other hackathon projects on the landing.

Refinement lens (user research «Landing humana — referencias de diseño», 8 dic 2026, `~/Downloads/Landing humana — referencias de diseño.html`): the user keeps the current UI (color blocks incl. pink, giant words, shapes, glass, phones, wordmark) and uses the research only to refine it: chats that read as the product really working (names, amounts, times, waiting states), each headline a different sentence shape with a checkable number from the example, numbers over adjectives, proof placed where the doubt is born, decoration subordinate to content, closing repeats the hero CTA. No testimonial quotes (user rule), no invented location or live metrics.

## Operating Context

- Professional flow (app or dashboard, API v1): phone → code by WhatsApp → sign-up if new (practice data, CLABE with check digit, summary, confirm) → Hoy («Van X de Y»), Planes (approve all, some steps, or reject), Chat, Cobros, Pacientes, Avisos, Ajustes; live updates over `/v1/events` (SSE) and push for «¡Ya cayó!», plans waiting for approval, assistant replies and patient alerts.
- Patient flow (WhatsApp only, through Kapso): templates when the 24-hour window is closed (book appointment, appointment reminder, payment reminder); inside the window, buttons to pay a deposit or the total, learn to activate CoDi, choose push or QR, confirm the CoDi phone, get the receipt, confirm attendance or ask to reschedule (up to 3 free slots; the professional approves the move in the app). The patient only picks options the professional set. `BAJA` stops all messages.
- CoDi payments through pey; CEP from Banxico as supporting evidence.
- «Confirmo» from the patient records a reply; it is not a payment and does not authorize a CoDi charge.

## Capabilities and Constraints

- **Implemented:** the patient's WhatsApp flow and the synthetic E2E demo `pnpm e2e --all` (no real provider calls, no real messages, no payments).
- **Implemented, switched off in production:** everything on API v1 (mobile app and web dashboard), covered end to end by the `app-v1` E2E flow and the clients' simulators. Contract and decisions: backend `docs/api/openapi.yaml` and `docs/api/DECISIONS.md`.
- **Proposed (not verified with real money):** a real CoDi charge end to end. Push and QR creation, the signed webhook, reconciliation, «¡Ya cayó!», optional CEP and CLABE registration in pey are coded and tested only with simulators.
- **Next (proposed, in PR, not merged):** the team's «alma» (soul). The assistant is described as three pieces: memory (what it remembers, implemented), connections (Google Calendar, bank account via pey, WhatsApp to patients; implemented) and soul (how the team works and speaks). Proposed contract `GET/PUT /v1/soul` with `{voice: cercana|formal|directa, treatment: tu|usted, introduction (≤160 chars), rules (≤600 chars), updatedAt}`, used by the planner to draft and propose. It never alters approval, payment verification, consent, the 24-hour window or the fixed WhatsApp templates. Do not present it as implemented.
- No real verified payments yet. Payment verified, appointment confirmed, and CoDi activated are three different metrics.
- Out of scope: full clinical agenda, CFDI, inventory, subscriptions, custody, charging on behalf of third parties.

## Brand Commitments

- Name: **En Corto** (user decision, 2026-12-09). The notification phrase is **«¡Ya cayó!»**. The code scope stays `@encorto/*`.
- Not an official WhatsApp product: never use WhatsApp's logo or claim affiliation.
- Copy in Mexican Spanish, direct and short.
- Standing visual preference (user, 2026-12-08): sit alongside current AI/startup product sites — Anthropic, Claude, OpenAI Codex/ChatGPT, Muse, Deskathon — at their craft level. Rejected: vernacular/folk costume (hand-painted signage), Phantom Workspace ADE look, and generic "AI slop" templates. The simulated WhatsApp conversations are the hero material.

## Evidence on Hand

- Docs: `README.md`, `docs/guia/*` (para personas), backend `docs/api/DECISIONS.md` and `docs/api/openapi.yaml` (API v1), `docs/tecnico/dudas-hackaton.md`, `docs/tecnico/prueba-plantillas.md`, `docs/tecnico/architecture.md`, `docs/tecnico/integrations/*`.
- Client code: mobile and dashboard `src/lib/agents.ts` (the «tu equipo» table), their demo/simulator modes, and real bot texts in the backend `apps/` and `packages/`.
- Absent and must not be fabricated: real verified payments, customers, testimonials, metrics, pricing, prizes or hackathon dates beyond the docs, a public demo URL or video, and any claim that the app or the dashboard work in production today.

## Product Principles

1. The landing presents the complete product (user decision 2026-12-08: no Hoy/Próximo labels). Still never fabricate customers, testimonials, metrics or pricing.
2. One way of working: the professional uses the app and the dashboard; WhatsApp is the patient's channel. Nothing moves money or messages a patient without the professional's explicit approval.
3. Propose → approve → worker executes → server verifies. Proof over promises: verification rules are the story, not a footnote.
4. «Tu equipo» is a presentation of one assistant with tools; never sell it as a real multi-agent system.
5. Personas and amounts in examples are fictional and labelled as such.

## Accessibility & Inclusion

WCAG AA contrast, keyboard access, visible focus, and respect for reduced-motion preferences.
