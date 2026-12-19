# OpsPulse — Incident & Postmortem Tracker

## 1. Project Name & Description

**OpsPulse** is a full-stack MERN application built for engineering teams to **log, triage, investigate, and resolve operational incidents** while maintaining an automatic health view of registered services and documented postmortems.

**Problem it solves:** Small teams frequently manage outages inside scattered chat messages, losing track of incident timelines, root causes, service health status, and resolution metrics (MTTR). OpsPulse centralizes the full incident lifecycle in one clean, structured workspace.

---

## 2. Features & Functionality

- **Authentication & Authorization:** Register, login, and protected API routes using `bcryptjs` password hashing and JWT bearer tokens.
- **Service Catalog Management:** Full CRUD for services with environment tags (`production`, `staging`, `development`), active/total incident counts, manual `maintenance` mode, and safe deletion checks (`409 Conflict` when linked incidents exist).
- **Automatic Service Health Sync:** Unresolved `SEV1` incidents automatically mark the affected service as `outage`; `SEV2` incidents (or mitigated `SEV1`) mark it `degraded`; resolving them restores it to `operational`.
- **Incident Lifecycle & Guardrails:**
  - Auto-generated sequential human-readable IDs (`INC-001`, `INC-002`, ...) using an atomic MongoDB counter.
  - Status workflow (`open → investigating → mitigated → resolved`).
  - **Validation rule:** Incidents cannot be marked `resolved` without a documented `resolutionSummary`.
  - Chronological **Incident Timeline** logging automatic status changes, investigation notes, and postmortem learnings.
- **Search, Multi-Filter, Sort & Pagination:** Debounced keyword search (with regex escaping), status/severity/service filters, sorting, and server-side pagination.
- **Operational Dashboard (MongoDB Aggregation):** KPI cards (Active Incidents, Critical SEV1/SEV2, MTTR, Services Affected), 14-day trend bar chart, severity distribution chart, and recent incidents table.
- **Robust Validation & Error Handling:** Zod schema validation for `body`, `query`, and `params`; centralized error middleware mapping `CastError`, `ValidationError`, duplicate keys (`11000`), and malformed JSON cleanly.

---

## 3. Technologies Used

- **Frontend:** React 18, Vite, React Router, Tailwind CSS v4, Axios, Recharts, Lucide Icons, React Hot Toast
- **Backend:** Node.js, Express.js, Mongoose, Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `morgan`
- **Database:** MongoDB (local or MongoDB Atlas)
- **Testing & Tooling:** Vitest, Supertest, Postman Collection (`docs/postman_collection.json`), **Code0 (`frigga.code0`)**

---

## 4. Application Architecture

```mermaid
flowchart LR
    UI["React + Vite Client\n(Tailwind CSS, Recharts)"] -->|REST JSON + Bearer JWT| API["Node.js + Express API\n(Zod Validation, Error Middleware)"]
    API --> SVC["Domain Service\n(syncServiceStatus)"]
    API --> DB[("MongoDB\n(Mongoose Models & Aggregation)")]
    SVC --> DB
```

See [docs/architecture.md](docs/architecture.md) for the ER diagram, request lifecycle, and complete REST API endpoint table.

---

## 5. Setup & Installation Instructions

### Prerequisites
- Node.js 18+ (tested on Node 24)
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas connection string)
- Git

### Installation
```bash
git clone <YOUR_PUBLIC_GITHUB_REPO_URL>
cd opspulse

# Backend setup
cd server
npm install
cp .env.example .env

# Frontend setup
cd ../client
npm install
cp .env.example .env
```

*(On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.)*

Configure `server/.env`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/opspulse
JWT_SECRET=your_strong_secret_key_here
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
```

Seed realistic sample data:
```bash
cd server
npm run seed
```

---

## 6. Instructions to Run & Test the Application

### Start Backend (`server/`)
```bash
cd server
npm run dev
# API runs at http://localhost:5000
# Health check: http://localhost:5000/api/health
```

### Start Frontend (`client/`)
```bash
cd client
npm run dev
# UI runs at http://localhost:5173
```

### Demo Login Credentials (after `npm run seed`)
- **Admin:** `bhupesh@opspulse.dev` / `Password123!`
- **Engineer:** `ananya@opspulse.dev` / `Password123!`

### Run Automated API Tests (`server/`)
Uses a separate `opspulse_test` MongoDB database so your dev data stays untouched:
```bash
cd server
npm test
```

---

## 7. Screenshots & Demonstration

- **Live Demo:** https://opspulse-cyan.vercel.app *(Demo login: `bhupesh@opspulse.dev` / `Password123!` — or click **Auto-fill**)*
- **API Health:** https://opspulse-api-silk.vercel.app/api/health
- **Demo Video:** `<ADD_DEMO_VIDEO_LINK>` *(optional 60–90s walkthrough)*

### Operations Overview (Dashboard)
![Dashboard](docs/screenshots/dashboard.png)

### Incidents List (Search, Multi-Filter & Pagination)
![Incidents List](docs/screenshots/incidents.jpg)

### Incident Detail Timeline & Postmortem Workflow
![Incident Detail Timeline](docs/screenshots/incident-detail.png)

### Service Catalog (Auto-Synced Health Status)
![Services Catalog](docs/screenshots/services.png)

---

## 8. AI Development Experience (Code0)

> **TODO before submitting:** Summarize honestly in your own words how you used the **Code0 VS Code Extension (`frigga.code0`)** during development—what you asked it to help with, how you reviewed/verified its suggestions, and how you kept ownership of the final code.

---

## 9. Specific Tasks Using Code0

> **TODO before submitting:** Copy your 3–5 completed real entries from [docs/code0-log.md](docs/code0-log.md) here.

| # | Task | How Code0 Helped | What I Independently Verified | Final Outcome |
| :-: | :--- | :--- | :--- | :--- |
| 1 | *Replace with real task* | | | |
| 2 | *Replace with real task* | | | |
| 3 | *Replace with real task* | | | |
| 4 | *Replace with real task* | | | |
| 5 | *Replace with real task* | | | |

---

## Known Limitations & Future Improvements

- Single-team scope (no multi-tenant workspaces or granular RBAC permissions yet).
- No real-time WebSocket updates; dashboard refreshes on load or via the **Refresh** button.
- Alerting integrations (Slack, email, PagerDuty) are out of scope for the initial version.
- Automated test suite currently covers backend integration tests; adding React component tests (`Vitest` + React Testing Library) and E2E tests (`Playwright`) is planned next.
