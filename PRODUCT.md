# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary (current surface audience): professionals who charge by WhatsApp** (the landing presents En Corto as a complete product; user decision 2026-12-08). The hackathon is the context, not the audience.
- **The product's user: an independent professional who charges by WhatsApp** (the demo persona is Mariana, a nutritionist with a list of appointments for the day). She dictates her appointments, approves whom to charge, and wants to know who actually paid without chasing anyone.
- **The paying patient:** receives a WhatsApp reminder and pays from their own banking app with CoDi.

## Product Purpose

En Corto lets a professional run appointment reminders and payment collection from WhatsApp, and tells her «¡Ya cayó!» only when a payment is verified on the server. WhatsApp is enough on its own; the mobile app and the web dashboard are there for whoever prefers a screen. Success means one verified real payment shown end to end, without screenshots or a "ya te pagué" counting as proof.

## Positioning

Two things weigh the same:
1. **WhatsApp is the main channel.** Everything can be done from the chat, with nothing to install. The mobile app (Expo) and the web dashboard (served at `/app/` on the API origin) are full channels too, built on API v1 and switched on with `API_V1`: sign-up, sign-in, chat with the assistant, plans, charges, payments, patients, memory, connections and push. The older web panel (`/panel`, "Entrar con Google", ADR 0020) stays. Every channel goes through the same backend rules; none adds rules of its own.
2. **Money is verified, not believed.** For a CoDi push started with pey, a payment counts only when a signed `codi.pn.payment_received` event and a `GET /transaction/{id}` with `status=PAID` and matching ID, amount and type agree. Neither the LLM, a click, nor a screenshot replaces that. The LLM proposes, the professional authorizes, the server verifies. In the app and the dashboard, tapping «Aprobar» is that authorization and runs the same use cases as the «Sí» in WhatsApp; the API never writes payment charges (the worker does), and «¡Ya cayó!» arrives by WhatsApp, live event or push only after the bank confirms.

Product source of truth for the story (user, 2026-12-08): `~/Downloads/hackaton-mexico-codi-plan-tecnico.md` («En Corto»). A small server between Kapso and pey; the agent proposes, the professional decides; identity resolution (name → WhatsApp contact → 10-digit phone) is the heart of the agent; per-patient memory (who paid, who missed, who sent a fake capture) is the differentiator; the agenda counts «X de 12» and only moves on verified payments; reminders only to those still missing. The payment side is being built in parallel outside this repo (user, 2026-12-08); the landing presents the full product as working. Where the plan and the newer repo decision differ (plan: webhook + CEP; repo: signed webhook + `GET /transaction/{id}` PAID for pey push, CEP as supporting evidence; SPEI-outside-pey rule still open), technical claims follow the repo.

Main emphasis (user research «Ganadores — onboarding y auth», 8 dic 2026, `~/Downloads/Ganadores — onboarding y auth (1).html`): «Tu número es tu cuenta — vinculado con un OTP, en un toque.» Entry is a quick-action link → phone number → OTP → «✓ Cuenta vinculada», and from that same chat the professional delegates («cóbrales»), approves and receives «¡Ya cayó!». Each window can ask to re-authenticate via the same quick action. No email, no Google, no password, and nothing to install to work from WhatsApp. The app signs in the same way: phone → 6-digit code sent by WhatsApp → session. Show the sequence once instead of claiming difference; do not name or attack other hackathon projects on the landing.

Refinement lens (user research «Landing humana — referencias de diseño», 8 dic 2026, `~/Downloads/Landing humana — referencias de diseño.html`): the user keeps the current UI (color blocks incl. pink, giant words, shapes, glass, phones, wordmark) and uses the research only to refine it: chats that read as the product really working (names, amounts, times, waiting states), each headline a different sentence shape with a checkable number from the example, numbers over adjectives, proof placed where the doubt is born, decoration subordinate to content, closing repeats the hero CTA. No testimonial quotes (user rule), no invented location or live metrics.

## Operating Context

- Operator flow in WhatsApp (works today): Entrar → Ayuda → Uso → Recordatorio → Confirmación → Última respuesta → Salir, waiting for each result.
- Operator flow in the app or the dashboard (API v1, behind `API_V1`): phone → code by WhatsApp → Hoy, Planes (approve or reject), Chat, Cobros, Pacientes; live updates over `/v1/events` and push for «¡Ya cayó!», plans waiting for approval and assistant replies.
- WhatsApp goes through Kapso; CoDi payment pushes through pey; CEP from Banxico as supporting evidence for interbank payments.
- «Confirmo» from the patient records a reply; it is not a payment and does not authorize a CoDi charge.

## Capabilities and Constraints

- **Today:** WhatsApp access for pre-authorized operators and own accounts, template reminders and replies tested in one chat, synthetic E2E demo `pnpm e2e --all` (no real provider calls, no real messages, no payments).
- **API v1 (behind `API_V1`):** mobile app and web dashboard as full channels, covered end to end by the `app-v1` E2E flow. Contract and decisions: backend `docs/api/openapi.yaml` and `docs/api/DECISIONS.md`.
- **Next (proposed, not delivered):** recipient approval, real CoDi push with pey, payment reconciliation.
- **Cut of 7 December 2026:** no real verified payments yet. Payment verified, appointment confirmed, and CoDi activated are three different metrics.
- Out of scope: full clinical agenda, CFDI, inventory, subscriptions, custody, charging on behalf of third parties.

## Brand Commitments

- Name: **En Corto** (user decision, 2026-12-09). The notification phrase is **«¡Ya cayó!»**. The code scope stays `@encorto/*`.
- Not an official WhatsApp product: never use WhatsApp's logo or claim affiliation.
- Copy in Mexican Spanish, direct and short.
- Standing visual preference (user, 2026-12-08): sit alongside current AI/startup product sites — Anthropic, Claude, OpenAI Codex/ChatGPT, Muse, Deskathon — at their craft level. Rejected: vernacular/folk costume (hand-painted signage), Phantom Workspace ADE look, and generic "AI slop" templates. The simulated WhatsApp conversations are the hero material.

## Evidence on Hand

- Docs: `README.md`, `docs/guia/*` (para personas), backend `docs/api/DECISIONS.md` (API v1), `docs/tecnico/dudas-hackaton.md`, `docs/tecnico/acceso-empresa.md`, `docs/tecnico/prueba-plantillas.md`, `docs/tecnico/architecture.md`, `docs/tecnico/integrations/*`.
- Real bot texts in `apps/` and `packages/` (access invitation, template acceptance, last reply, session closed).
- Absent and must not be fabricated: real verified payments, customers, testimonials, metrics, pricing, prizes or hackathon dates beyond the docs, a public demo URL or video.

## Product Principles

1. The landing presents the complete product (user decision 2026-12-08: no Hoy/Próximo labels). Still never fabricate customers, testimonials, metrics or pricing.
2. WhatsApp is the main product surface. The app and the dashboard are full channels on the same API v1 and the same rules: nothing moves money or messages a patient without the professional's explicit approval, in any channel.
3. Proof over promises: verification rules are the story, not a footnote.
4. Personas and amounts in examples are fictional and labelled as such.

## Accessibility & Inclusion

WCAG AA contrast, keyboard access, visible focus, and respect for reduced-motion preferences.
