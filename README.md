# Advisor Appointment Scheduler

An accessible, full-stack sample project by **Venkata Lakshmi Kothapalli** (Full Stack Developer) for booking 45-minute meetings with financial advisors — with **fictional sample data only**. No real advisors, clients, appointments, or proprietary data.

![Architecture diagram](docs/architecture.svg)

## Features
- Three sample advisors with specialties/languages, five meeting topics, and video / phone / in-person channels
- Weekday calendar slots (9:00 AM–4:00 PM starts, 45 minutes each) within a 30-day booking window; weekends are closed with a clear reason
- Taken slots stay visible but disabled and labelled "(taken)" — never hidden or color-only
- **Conflict-safe booking**: the server re-checks availability at booking time, so two people can't take the same advisor slot (`422` with per-field errors)
- Reminder preferences (none / 1 day before / 1 hour before / both) turned into a concrete reminder plan on the confirmation
- Cancel frees the slot immediately; reschedule reuses the same validation and only mutates after every check passes
- Accessible UI (WCAG): every field labelled, slot buttons with `aria-pressed`, `role="alert"` error summary, live-region confirmation, visible focus

## Tech stack
React.js, TypeScript, JavaScript (ES6+), HTML5, CSS3, Node.js (built-in `http` REST API), REST APIs, WCAG accessibility. Tests use Node's built-in test runner; the same logic is structured for Jest / React Testing Library in a larger app.

## Architecture / flowchart
```mermaid
flowchart LR
  A[Scheduler UI<br/>React + TypeScript] -->|GET /api/slots| B[Availability<br/>weekdays · 30-day window]
  B --> C[Slot buttons<br/>taken = disabled]
  C -->|POST /api/appointments| D{Conflict check<br/>server-side}
  D -->|taken / invalid| E[422 field errors] --> A
  D -->|free| F[Confirmed booking<br/>+ reminder plan]
  F --> G[Cancel frees slot<br/>Reschedule re-validates]
```

## Run it (zero install)
```bash
node server/server.js
# open http://localhost:3008
```
The Node server serves a demo page (`public/index.html`) plus the API, so it runs with no dependencies. The React/TypeScript source for the same scheduler lives in `src/` (`App.tsx`, `components/AppointmentScheduler.tsx`, `types.ts`).

Try it: book the first slot, notice it becomes "(taken)" for that advisor but stays open for another advisor, try a Saturday date, then cancel and watch the slot reopen.

## API
- `GET /api/meta` — advisors, topics, channels, reminder options, slot times
- `GET /api/slots?advisorId=adv-101&date=2026-12-21` — availability → `200` or `422 { ok: false, errors }`
- `POST /api/appointments` — book → `201 { ok, booking }` or `422`
- `GET /api/appointments` — all appointments, sorted by date/time
- `POST /api/appointments/:id/cancel` — cancel and free the slot
- `POST /api/appointments/:id/reschedule` — move a booking (same validation)
- `GET /api/health` — `{ status: "ok", sampleDataOnly: true }`

## Tests
```bash
npm test   # node --test tests/scheduler.test.js
```
11 tests cover weekend closure, past/far/invalid dates, booking + per-advisor slot marking, double-booking conflicts, all-fields validation, reminder plans, cancel freeing slots, reschedule success and conflict atomicity, time formatting, and list sorting.

## What this demonstrates
A single shared booking core (`lib/scheduler.js`) used by the API and tests; treating availability as server-owned state (the UI can suggest, the server decides); state transitions that free resources (cancel) and validate-before-mutate (reschedule); and accessible calendar-slot UX — the core patterns behind advisor/client scheduling in insurance and finance.
