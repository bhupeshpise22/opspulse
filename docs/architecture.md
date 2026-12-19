# OpsPulse — Architecture & API Reference

## System Overview

```mermaid
flowchart LR
    UI["React + Vite Client\n(Tailwind CSS, Recharts)"] -->|REST JSON + Bearer JWT| API["Node.js + Express API\n(Zod Validation, Error Middleware)"]
    API --> SVC["Domain Service\n(syncServiceStatus)"]
    API --> DB[("MongoDB\n(Mongoose Models & Aggregation)")]
    SVC --> DB
```

## Request Lifecycle (`server/`)

1. **`routes/`** — Declares HTTP endpoints, applies `requireAuth` and Zod `validate(...)` middleware.
2. **`controllers/`** — Handles HTTP inputs/outputs, wrapped in `asyncHandler` so rejections flow straight to `errorHandler`.
3. **`services/`** — Houses domain rules shared across operations (`syncServiceStatus` computes service health from unresolved incidents while honoring manual `maintenance` locks).
4. **`models/`** — Mongoose schemas with indexes (`User`, `Service`, `Incident`, `IncidentUpdate`, `Counter`).
5. **`middleware/errorHandler.js`** — Maps `AppError`, Mongoose `CastError`/`ValidationError`, MongoDB duplicate key `11000`, and malformed JSON into consistent JSON responses.

## Data Model Relationships

```mermaid
erDiagram
    USER ||--o{ SERVICE : "creates"
    USER ||--o{ INCIDENT : "reports / assigned"
    USER ||--o{ INCIDENT_UPDATE : "authors"
    SERVICE ||--o{ INCIDENT : "impacts"
    INCIDENT ||--o{ INCIDENT_UPDATE : "logs timeline"
```

## REST API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | No | Service & MongoDB connection health check |
| `POST` | `/api/auth/register` | No | Create user account and return JWT |
| `POST` | `/api/auth/login` | No | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Yes | Fetch authenticated user profile |
| `GET` | `/api/auth/users` | Yes | List users for incident assignment |
| `GET` | `/api/services` | Yes | List services with active/total incident counts |
| `GET` | `/api/services/:id` | Yes | Get single service |
| `POST` | `/api/services` | Yes | Register new service |
| `PATCH` | `/api/services/:id` | Yes | Update service (re-syncs when leaving maintenance) |
| `DELETE` | `/api/services/:id` | Yes | Safe delete (returns `409` if incidents exist) |
| `GET` | `/api/incidents` | Yes | List with search, status/severity/service filters, sort & pagination |
| `GET` | `/api/incidents/:id` | Yes | Get incident details with chronological timeline |
| `POST` | `/api/incidents` | Yes | Create incident (`INC-XXX` auto-code + health sync) |
| `PATCH` | `/api/incidents/:id` | Yes | Update status/details (requires `resolutionSummary` on resolve) |
| `DELETE` | `/api/incidents/:id` | Yes | Delete incident + timeline updates + re-sync service |
| `POST` | `/api/incidents/:id/updates` | Yes | Append comment or postmortem update to timeline |
| `GET` | `/api/dashboard/summary` | Yes | Aggregated KPIs, MTTR, severity/status breakdown, 14-day trend |
