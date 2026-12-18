# FlotteMaestro

Enterprise GPS Fleet Management and Real-Time Telematics Platform.

FlotteMaestro provides centralized fleet monitoring, driver assignment governance, geospatial geofencing, fuel anomaly detection, remote engine immobilization, and regulatory reporting. Built for enterprise and Moroccan public-sector fleet operations, the platform supports French, Arabic (full RTL layout), and English interfaces alongside compliance with Moroccan CNDP Law 09-08 data retention policies.

---

## Table of Contents

- [Core Capabilities](#core-capabilities)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [Repository Structure](#repository-structure)
- [Local Development Setup](#local-development-setup)
- [Production Deployment (Docker Compose)](#production-deployment-docker-compose)
- [Environment Configuration](#environment-configuration)
- [API and WebSocket Reference](#api-and-websocket-reference)
- [Security and Compliance](#security-and-compliance)
- [Testing and Verification](#testing-and-verification)
- [Additional Documentation](#additional-documentation)

---

## Core Capabilities

- **Live GPS Telemetry & Interactive Mapping**: Real-time vehicle tracking with Leaflet marker clustering, directional heading indicators, trip history replay, and WebSocket delta broadcasting.
- **Traccar Core Protocol Gateway**: Hybrid architecture pairing Traccar Core for raw hardware protocol decoding (Teltonika, GT06, Queclink, Ruptela) with a custom Express business API and alerting engine.
- **Fleet & Hardware Governance**: Full CRUD lifecycle for vehicles and GPS trackers with two-way IMEI binding synchronization and remote immobilizer command dispatch (`engineStop` / `engineResume`).
- **Multi-Vehicle Driver Management & Performance**: One-to-many driver-to-vehicle affectations with active vehicle switching, driving-time compliance tracking, eco-driving scoring, and a monthly driver recognition workflow ("Chauffeur du mois").
- **Moroccan Administrative Geofencing**: Built-in catalog of 12 official Moroccan regions and 20 major cities formatted as RFC 7946 GeoJSON polygons/multipolygons, supporting confinement, exclusion, and speed-limit breach rules.
- **Fuel Intelligence & Predictive Maintenance**: Stationary fuel-siphoning detection, consumption telemetry, and OBD-II diagnostic alert workflows.
- **Customer Live ETA Sharing**: Tokenized, time-bound public delivery tracking links with optional PIN protection.
- **Departmental & Hierarchical Reporting**: Aggregated analytics filterable by department, division, and driver, with PDF (jsPDF) and CSV exports.
- **Role-Based Access Control (RBAC)**: Strict permission isolation across `admin`, `manager`, and `viewer` profiles.

---

## System Architecture

FlotteMaestro uses a hybrid telemetry architecture separating low-level GPS protocol ingestion from domain logic and client delivery:

```
+-----------------------+         TCP/UDP (5001, 5013, 5023, 5027)
| Hardware GPS Trackers | -----------------------------------------+
| (Teltonika, GT06,     |                                          |
|  Queclink, Ruptela)   |                                          v
+-----------------------+                          +-------------------------------+
                                                   |       Traccar Core Engine      |
                                                   |    (traccar/traccar:latest)    |
                                                   +-------------------------------+
                                                      |                       |
                                JDBC (traccar_db)     |                       | JSON Webhook Forwarder
                                                      v                       v (POST /api/ingest/traccar)
+-----------------------+                  +---------------------+   +----------------------------------+
|    PostgreSQL 16      | <--------------- |    Redis 7 Cache    |   |   FlotteMaestro Business API     |
|     + PostGIS 3.4     |   Parameterized  |  (Stream Buffering) |   |   (Express + ws + React SPA)     |
|  (flottemaestro_db)   |   SQL (pg Pool)  +---------------------+   +----------------------------------+
+-----------------------+                                                     ^
                                                                              | HTTP / WebSocket (/ws)
                                                                     +----------------------------------+
                                                                     |      Nginx Reverse Proxy         |
                                                                     |          (Port 80/443)           |
                                                                     +----------------------------------+
                                                                              ^
                                                                              | HTTPS / WSS
                                                                     +----------------------------------+
                                                                     |   Web Clients & Mobile Portal    |
                                                                     +----------------------------------+
```

### Persistence Modes

1. **PostgreSQL + PostGIS Mode (Production)**: Enabled automatically when `DATABASE_URL` is provided. Stores spatial telemetry points, GIST-indexed geofences, transactional driver assignments, audit logs, and ETA links across relational tables defined in `src/db/schema.sql`.
2. **Standalone File Mode (Local Preview / Development)**: When `DATABASE_URL` is omitted, the backend initializes an atomic JSON datastore in `.data/flottemaestro-db.json` with pre-seeded enterprise reference data so the application runs without external infrastructure dependencies.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Leaflet + MarkerCluster, Recharts, Lucide Icons, jsPDF / jspdf-autotable.
- **Backend**: Node.js 22, Express 4, `ws` WebSocket server, `pg` PostgreSQL driver, `tsx` runtime.
- **GPS Ingestion Engine**: Traccar Core (`traccar/traccar:latest`) forwarding normalized JSON packets over internal Docker networking.
- **Database & Cache**: PostgreSQL 16 with PostGIS 3.4, Redis 7 (Append-Only persistence).
- **Infrastructure & Proxy**: Docker Compose, multi-stage Dockerfile, Nginx 1.27 reverse proxy with WebSocket upgrade support.

---

## Repository Structure

```text
.
├── docker/
│   ├── nginx/
│   │   └── default.conf            # Nginx reverse proxy for HTTP, REST API, and /ws upgrades
│   ├── postgres/
│   │   └── init-databases.sql      # Initializes traccar_db and enables PostGIS on flottemaestro_db
│   └── traccar/
│       └── traccar.xml             # Traccar JDBC config, JSON forwarder, and protocol ports
├── server/
│   ├── auth.ts                     # scrypt password hashing, HMAC-SHA256 tokens, RBAC guards
│   ├── db.ts                       # Dual-mode PostgreSQL / atomic file persistence layer
│   ├── realtime.ts                 # Role-scoped WebSocket connection hub and event broadcaster
│   ├── telemetryEngine.ts          # Packet normalization, fuel theft, overspeed, and geofence rules
│   └── traccarClient.ts            # Traccar REST API client (health checks, device sync, engine commands)
├── src/
│   ├── components/                 # Modular feature views (Dashboard, Map, Drivers, Geofences, Fuel, ETA, Reports)
│   ├── data/                       # Enterprise seed dataset and Moroccan city/region GeoJSON boundaries
│   ├── db/
│   │   └── schema.sql              # Complete PostgreSQL + PostGIS DDL schema
│   ├── i18n/                       # French, Arabic (RTL), and English translation dictionaries
│   ├── services/
│   │   └── apiClient.ts            # Typed frontend REST and WebSocket client (in-memory Bearer token)
│   ├── tests/
│   │   └── fleet-telemetry.test.ts # Automated unit and integration test suite
│   ├── types/
│   │   └── fleet.ts                # Shared domain TypeScript interfaces
│   ├── utils/                      # Spatial math, geofence evaluation, and organization helpers
│   └── App.tsx                     # Root application state and workspace controller
├── server.ts                       # Unified Express HTTP + WebSocket + Vite/Static entrypoint
├── docker-compose.yml              # Full multi-container orchestration stack
├── Dockerfile                      # Production container build
├── package.json                    # Dependencies and operational scripts
└── .env.example                    # Environment configuration template
```

---

## Local Development Setup

### Prerequisites

- Node.js 20+ (Node.js 22 recommended)
- npm or Bun package manager

### Installation and Startup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a local environment file from the template:
   ```bash
   cp .env.example .env
   ```
   For standalone local development, `DATABASE_URL` and `TRACCAR_URL` may be left empty; the server will operate in standalone file persistence mode.

3. Start the unified development server (Express API + WebSockets + Vite HMR/middleware on port `3000`):
   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000` in your browser. On first launch, use the **First-Run Admin Setup** screen to set the initial administrator password.

---

## Production Deployment (Docker Compose)

The repository includes a production-ready Docker Compose stack for deployment on a VPS or on-premise data center.

### Services Provisioned

| Service | Image / Build | Internal Port | Exposed Ports | Role |
| :--- | :--- | :--- | :--- | :--- |
| `nginx` | `nginx:1.27-alpine` | `80` | `80/tcp` | Public reverse proxy for SPA, `/api/*`, and `/ws` |
| `flottemaestro-api` | Local `Dockerfile` | `3000` | Internal | Business API, RBAC auth, WebSockets, static frontend |
| `traccar` | `traccar/traccar:latest` | `8082` | `5001`, `5013`, `5023`, `5027` | GPS device protocol decoding and webhook forwarding |
| `postgres` | `postgis/postgis:16-3.4-alpine` | `5432` | Internal | Relational and spatial storage (`flottemaestro_db`, `traccar_db`) |
| `redis` | `redis:7-alpine` | `6379` | Internal | Telemetry stream buffering |

### Deployment Steps

1. Prepare environment variables on the host server:
   ```bash
   cp .env.example .env
   ```
   Configure strong production values for `POSTGRES_PASSWORD`, `JWT_SECRET`, `ADMIN_PASSCODE`, `TRACCAR_USER`, `TRACCAR_PASSWORD` (or `TRACCAR_API_TOKEN`), `TRACCAR_INGEST_SECRET`, and `CORS_ALLOWED_ORIGINS`.

2. Update the PostgreSQL credentials in `docker/traccar/traccar.xml` to match `POSTGRES_USER` and `POSTGRES_PASSWORD` before starting the containers.

3. Build and launch all services:
   ```bash
   docker compose up -d --build
   ```

4. Verify service health and schema initialization:
   ```bash
   docker compose ps
   curl -s http://localhost/api/health
   ```
   Expected response confirms `"ok": true` and `"storageMode": "postgres"`.

5. Configure TLS termination (Let's Encrypt / Certbot or upstream corporate load balancer) in front of Nginx on port `443` before pointing physical GPS trackers to ports `5001` (Queclink), `5013` (Ruptela), `5023` (GT06), or `5027` (Teltonika).

---

## Environment Configuration

| Variable | Required | Description |
| :--- | :--- | :--- |
| `APP_URL` | Yes | Base public URL of the application (e.g., `https://fleet.example.com`). |
| `DATABASE_URL` | Production | PostgreSQL connection string (`postgres://user:pass@host:5432/flottemaestro_db`). Leave blank for standalone file storage. |
| `TRACCAR_URL` | Production | Base URL of the Traccar server (e.g., `http://traccar:8082` inside Docker). |
| `TRACCAR_USER` / `TRACCAR_PASSWORD` | Optional | Basic authentication credentials for Traccar REST API device sync and engine commands. |
| `TRACCAR_API_TOKEN` | Optional | Bearer token alternative for authenticating requests to Traccar REST API. |
| `TRACCAR_INGEST_SECRET` | Recommended | Shared secret validated against `X-Traccar-Secret` on `/api/ingest/traccar`. |
| `REDIS_URL` | Production | Redis connection URI (`redis://redis:6379`). |
| `ADMIN_PASSCODE` | Recommended | Optional pre-configured bootstrap password for the initial admin account. If unset, the first-run UI prompts to set it. |
| `JWT_SECRET` | Production | Secret key used to sign HMAC-SHA256 session tokens. |
| `CORS_ALLOWED_ORIGINS` | Production | Comma-separated allowlist of permitted browser origins. |

---

## API and WebSocket Reference

### Authentication & System Diagnostics

- `GET /api/health` — Returns server status, active storage mode (`postgres` or `file`), and Traccar gateway reachability.
- `GET /api/auth/status` — Returns initialization state and non-sensitive profile hints for login selection.
- `POST /api/auth/bootstrap` — One-time initial administrator password configuration when uninitialized.
- `POST /api/auth/login` — Authenticates credentials and issues a signed Bearer token.
- `GET /api/auth/me` — Returns the authenticated user profile.

### Fleet Operations (Authenticated & Role-Scoped)

- `GET /api/fleet/state` — Hydrates vehicles, trackers, geofences, alerts, drivers, awards, and ETA links filtered by user perimeter.
- `POST /api/vehicles`, `PUT /api/vehicles/:id`, `DELETE /api/vehicles/:id` — Vehicle CRUD operations.
- `POST /api/vehicles/:id/immobilizer` — Dispatches engine stop/resume commands to Traccar and logs critical audit alerts.
- `POST /api/trackers`, `PUT /api/trackers/:id`, `DELETE /api/trackers/:id` — GPS hardware inventory and Traccar device registration.
- `POST /api/trackers/:id/bind`, `POST /api/trackers/unbind` — Two-way vehicle-tracker assignment synchronization.
- `GET /api/drivers`, `POST /api/drivers`, `PUT /api/drivers/:id`, `PUT /api/drivers/:id/vehicles` — Driver records and multi-vehicle assignment endpoints.
- `POST /api/geofences`, `PUT /api/geofences/:id`, `DELETE /api/geofences/:id` — Spatial perimeter management.
- `POST /api/alerts`, `POST /api/alerts/:id/acknowledge` — Alert creation and operator acknowledgment.
- `POST /api/awards` — Records monthly driver leaderboard awards.
- `POST /api/users` — Admin-only collaborator account creation.
- `GET /api/reports/summary` — Filtered KPI metrics by department, division, and driver.
- `GET /api/audit-logs` — Admin-only immutable security and operational audit trail.
- `POST /api/cndp/purge` — Triggers immediate CNDP 6-month telemetry retention cleanup.

### Telemetry Ingestion & Public ETA

- `POST /api/ingest/traccar` — Accepts forwarded GPS packets from Traccar Core (authenticated via `X-Traccar-Secret` or operator Bearer token).
- `POST /api/simulator/packet` — Injects synthetic speed and fuel deltas for controlled scenario testing.
- `POST /api/eta` — Generates tokenized customer delivery tracking links.
- `GET /api/eta/public/:token`, `POST /api/eta/public/:token/verify` — Public recipient tracking endpoints with optional PIN verification.

### Real-Time WebSocket Stream

Connect to `/ws?token=<BEARER_TOKEN>`. Events emitted by `RealtimeHub` are filtered by user perimeter (`admin` receives all fleet updates; `manager` and `viewer` receive updates restricted to authorized vehicles):

- `fleet:snapshot`
- `vehicle:updated` / `vehicle:deleted`
- `tracker:synced`
- `driver:updated`
- `geofence:synced`
- `alert:created` / `alert:updated`
- `award:updated`

---

## Security and Compliance

- **Credential Storage**: User passwords and ETA link PINs are hashed with Node.js `crypto.scrypt` and unique per-record salts, verified using constant-time `crypto.timingSafeEqual`.
- **Stateless Memory Tokens**: Bearer session tokens are stored exclusively in browser JavaScript memory (`src/services/apiClient.ts`) rather than `localStorage` or `sessionStorage`.
- **SQL Injection Prevention**: All PostgreSQL database queries in `server/db.ts` use parameterized queries (`$1, $2, ...`).
- **Perimeter & Role Enforcement**: Every REST route and WebSocket subscription verifies role capabilities (`admin`, `manager`, `viewer`) and vehicle-level access permissions.
- **CNDP Law 09-08 Retention**: A background scheduler runs every 24 hours (`purgeExpiredTelemetryCNDP`) to purge historical GPS telemetry rows older than 6 months, backed by an explicit admin trigger at `/api/cndp/purge`.
- **Audit Logging**: Logins, failed attempts, role switches, vehicle deletions, user creation, and immobilizer dispatches are recorded in `audit_logs`.

---

## Testing and Verification

Run the automated test suite, TypeScript type-checker, and production bundle build:

```bash
# Run telematics, geofencing, i18n parity, and fleet assignment tests (77 assertions)
npm test

# Run strict TypeScript static analysis across frontend and backend
npm run lint

# Build optimized production client bundle into dist/
npm run build
```

---

## Additional Documentation

- `USER_MANUAL.md` — End-user operational guide covering daily portal workflows.
- `FLEET_RUNBOOK.md` — Operational procedures and incident response guidelines.
