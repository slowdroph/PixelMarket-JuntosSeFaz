# PixelMarket

PixelMarket is a digital products e-commerce application built as a Full Stack technical assessment. The repository is an npm workspaces monorepo with two independent applications: a React frontend in `client/` and an Express API in `server/`.

> **Current milestone: Stage 2 — Backend core and persistence.** The API now persists products, single-product orders and payment intents in MongoDB. It includes seed data, OpenAPI/Swagger documentation and automated tests. Frontend storefront features and payment gateway integration are not implemented yet.

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS (Vite plugin) |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB with Mongoose |
| Validation | Zod |
| API docs | OpenAPI 3.0 + Swagger UI |
| Tests | Vitest + Supertest |
| Linting | ESLint (flat config, type-aware TypeScript rules) |
| Package manager | npm workspaces |

## Project structure

```text
pixelmarket/
├── client/                  # Frontend application (Vite + React + Tailwind CSS)
│   ├── public/              # Static assets
│   ├── src/                 # Application source
│   ├── .env.example         # Public browser configuration example
│   └── ...
├── server/                  # Backend application (Express + TypeScript)
│   ├── src/
│   │   ├── app.ts           # Express app, routes, docs and error middleware
│   │   ├── index.ts         # Startup: connect DB, initialize models, listen
│   │   ├── common/          # AppError, validation helpers and error middleware
│   │   ├── config/          # Env validation, database lifecycle, model init
│   │   ├── docs/            # OpenAPI document
│   │   ├── modules/
│   │   │   ├── health/      # Liveness and database readiness
│   │   │   ├── products/    # Product model, service, routes and seed
│   │   │   ├── orders/      # Order model, schemas, service and routes
│   │   │   └── payments/    # Payment model, service, routes and provider contract
│   │   └── scripts/         # Seed entry point
│   ├── tests/               # Vitest + Supertest integration tests
│   ├── .env.example         # Server configuration example
│   ├── tsconfig.json        # Type-check config (src + tests)
│   ├── tsconfig.build.json  # Production build config (src only)
│   └── vitest.config.ts
├── docs/
│   └── architecture.md      # Architecture, data model and design decisions
├── eslint.config.mjs        # Shared ESLint configuration
├── package.json             # Workspace scripts and shared tooling
└── README.md
```

## Requirements

- Node.js `>=22.12.0`
- npm (tested with npm 11)
- A running MongoDB instance reachable through `MONGODB_URI` (local MongoDB 7+ or MongoDB Atlas). The server will not start listening if MongoDB is unavailable.

## Getting started

Run the following commands from the repository root.

```bash
npm install
cp server/.env.example server/.env
cp client/.env.example client/.env
npm run seed
npm run dev
```

On Windows PowerShell, copy the environment files with:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

`npm run seed` inserts the initial catalog and is safe to run repeatedly. `npm run dev` starts both applications:

| Application | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| API liveness | http://localhost:5000/api/health |
| API database readiness | http://localhost:5000/api/health/ready |
| Swagger UI | http://localhost:5000/api/docs/ |
| OpenAPI JSON | http://localhost:5000/api/openapi.json |

The environment examples contain local-only values and no real credentials.

## Available scripts

Run these from the repository root:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the frontend and backend in watch mode |
| `npm run seed` | Insert the initial digital products (idempotent) |
| `npm test` | Run the backend integration test suite |
| `npm run build` | Build the frontend, then compile the backend |
| `npm run lint` | Lint the whole repository with ESLint |
| `npm run typecheck` | Run strict TypeScript checks for both workspaces |

Each workspace also exposes its own scripts:

```bash
# Frontend
npm run dev -w @pixelmarket/client
npm run build -w @pixelmarket/client
npm run preview -w @pixelmarket/client
npm run lint -w @pixelmarket/client
npm run typecheck -w @pixelmarket/client

# Backend
npm run dev -w @pixelmarket/server
npm run build -w @pixelmarket/server
npm run start -w @pixelmarket/server
npm run seed -w @pixelmarket/server
npm run test -w @pixelmarket/server
npm run test:watch -w @pixelmarket/server
npm run lint -w @pixelmarket/server
npm run typecheck -w @pixelmarket/server
```

## Environment variables

Each application owns its own `.env` file. Environment files are ignored by Git; only `.env.example` files are committed.

### Server (`server/.env`)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | Runtime mode: `development`, `test` or `production` |
| `PORT` | No | `5000` | HTTP port for the Express API |
| `MONGODB_URI` | Yes | — | MongoDB connection string (`mongodb://` or `mongodb+srv://`) |

Server variables are loaded with `dotenv` and validated with Zod before the API starts. Invalid configuration stops startup with a descriptive error. These values are private and must never be exposed to the frontend.

### Client (`client/.env`)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_URL` | No | — | Public base URL of the API, displayed on the starter screen and ready for future integration |

Vite only exposes variables prefixed with `VITE_` to the browser bundle. Treat everything in `client/.env` as public and never place server secrets or credentials there.

## API overview

All endpoints return JSON. Successful responses use `{ "data": ... }`. Errors use `{ "error": { "code", "message", "details?" } }` with stable machine-readable codes and no stack traces.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Process liveness (does not check MongoDB) |
| `GET` | `/api/health/ready` | Database readiness via MongoDB ping (`200` or `503`) |
| `GET` | `/api/products` | List active products, newest first |
| `GET` | `/api/products/:id` | Get one active product |
| `POST` | `/api/orders` | Create a pending order for one active product |
| `GET` | `/api/orders/:id` | Get a persisted order |
| `POST` | `/api/payments` | Create a pending payment for an existing order |
| `GET` | `/api/payments/:id` | Get a persisted payment |
| `GET` | `/api/openapi.json` | OpenAPI document |
| `GET` | `/api/docs/` | Interactive Swagger UI |

Swagger UI at `/api/docs/` documents request schemas, response schemas and status codes for every endpoint.

### Example: create an order

Only customer data, product reference and quantity are accepted. Prices, totals, currency and status always come from the server.

```http
POST /api/orders
Content-Type: application/json

{
  "customerName": "Ada Lovelace",
  "customerEmail": "ada@example.com",
  "productId": "<24-character MongoDB ObjectId>",
  "quantity": 2
}
```

`unitPrice` is read from the persisted product, `totalAmount = unitPrice * quantity`, and `status` starts as `pending`. Unknown fields such as `totalAmount`, `unitPrice`, `currency` or `status` are rejected with `400 VALIDATION_ERROR`.

### Example: create a pending payment

```http
POST /api/payments
Content-Type: application/json

{
  "orderId": "<24-character MongoDB ObjectId>",
  "provider": "manual"
}
```

`provider` defaults to `manual`. The payment amount and currency are copied from the order, status always starts as `pending`, and no gateway is contacted. There is intentionally no public endpoint to approve or change payment status; transitions are restricted to trusted backend services.

## Health checks

Application liveness (`GET /api/health`) only confirms the API process is running:

```json
{
  "status": "ok",
  "service": "pixelmarket-api",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

Database readiness (`GET /api/health/ready`) pings MongoDB:

```json
{
  "status": "ready",
  "service": "pixelmarket-api",
  "database": "connected",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

When MongoDB is unavailable it returns `503` with `"status": "not_ready"` and `"database": "disconnected"`, while liveness keeps returning `200`. On startup the API connects to MongoDB and initializes collections/indexes before listening; connection failure exits the process with an error.

In PowerShell, use `Invoke-RestMethod http://localhost:5000/api/health`.

## Tests

```bash
npm test
```

The integration tests use Vitest and Supertest against a real isolated MongoDB database named `pixelmarket_test` on `127.0.0.1:27017`. The suite refuses to run against a database whose name does not end in `_test`, clears collections between tests and drops the test database on teardown.

To use another test connection string with the same safety rule, set `MONGODB_TEST_URI`:

```powershell
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27017/pixelmarket_test"
npm test
```

## Stage 2 scope

Included:

- MongoDB connection lifecycle, startup/shutdown handling, model/index initialization and readiness checks
- Products API with active-only visibility and idempotent seed data (6 digital products)
- Single-product orders with Zod validation, server-side pricing and persisted totals
- Independent payment domain with explicit status transition rules, duplicate-payment protection and a future gateway provider interface
- OpenAPI 3.0 documentation and Swagger UI
- Consistent error handling, mass-assignment protection and automated tests

Deliberately not included yet:

- Storefront pages, cart, checkout UI or any frontend feature work
- Payment gateway integration or mock gateway calls
- Authentication and authorization
- Admin product management endpoints

See [docs/architecture.md](docs/architecture.md) for schemas, indexes, payment architecture and design decisions.
