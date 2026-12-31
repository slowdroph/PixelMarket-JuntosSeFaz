# PixelMarket

PixelMarket is a digital products e-commerce application built as a Full Stack technical assessment. The repository is an npm workspaces monorepo with two independent applications: a React frontend in `client/` and an Express API in `server/`.

> **Current milestone: Stage 4 — Payment gateway integration.** Payments now go through the `PaymentProvider` abstraction with two server-selected implementations: a local `mock` provider (the default) and a `juntos-se-faz` adapter for the Juntos Se Faz staging gateway. Staging and mock operations are simulated, do not persist on the gateway and cannot move real money. The storefront displays provider/environment labels, non-payable PIX instructions when available and an explicit simulation notice.

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, Tailwind CSS (Vite plugin) |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB with Mongoose |
| Validation | Zod |
| API docs | OpenAPI 3.0 + Swagger UI |
| Payments | Provider abstraction with local mock and Juntos Se Faz staging adapter (PIX) |
| Tests | Vitest, Testing Library (frontend) + Supertest (backend) |
| Linting | ESLint (flat config, type-aware TypeScript rules) |
| Package manager | npm workspaces |

## Project structure

```text
pixelmarket/
├── client/                  # Frontend application (Vite + React + Tailwind CSS)
│   ├── public/              # Static assets
│   ├── src/
│   │   ├── components/      # Shared layout, product, feedback and status components
│   │   ├── hooks/           # Data fetching and checkout submission hooks
│   │   ├── pages/           # Storefront, product detail, checkout, order status, 404
│   │   ├── services/        # Central fetch client and typed API modules
│   │   ├── test/            # Testing setup, fixtures and mock API helpers
│   │   ├── types/           # TypeScript API, product, order and payment types
│   │   ├── utilities/       # Formatting, validation, status and error helpers
│   │   ├── App.tsx          # Route table
│   │   ├── main.tsx         # BrowserRouter entry point
│   │   └── index.css        # Tailwind theme tokens and base styles
│   ├── vitest.config.ts     # jsdom test configuration
│   ├── .env.example         # Public browser configuration example
│   └── ...
├── server/                  # Backend application (Express + TypeScript)
│   ├── src/
│   │   ├── app.ts           # Express app, CORS, routes, docs and error middleware
│   │   ├── index.ts         # Startup: connect DB, initialize models, listen
│   │   ├── common/          # AppError, validation helpers and error middleware
│   │   ├── config/          # Env validation, database lifecycle, model init
│   │   ├── docs/            # OpenAPI document
│   │   ├── modules/
│   │   │   ├── health/      # Liveness and database readiness
│   │   │   ├── products/    # Product model, service, routes and seed
│   │   │   ├── orders/      # Order model, schemas, service and routes
│   │   │   └── payments/    # Payment model, service, routes and provider adapters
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
| Storefront | http://localhost:5173 |
| API liveness | http://localhost:5000/api/health |
| API database readiness | http://localhost:5000/api/health/ready |
| Swagger UI | http://localhost:5000/api/docs/ |
| OpenAPI JSON | http://localhost:5000/api/openapi.json |

### Storefront routes

| Route | Purpose |
| --- | --- |
| `/` | Storefront catalog with loading, empty and error states, featured product and how-it-works section |
| `/products/:id` | Product details, availability handling and purchase action |
| `/checkout/:productId` | Order summary, customer form validation, order creation and payment start through the configured provider |
| `/orders/:orderId` | Public order summary and payment status tracker with provider/environment labels, PIX instructions, simulation notices, refresh and payment history |
| `*` | Not-found page with a route back to the storefront |

The environment examples contain local-only values and no real credentials. Copying `server/.env.example` selects `PAYMENT_PROVIDER=mock`, so the full checkout and payment status flow works locally without any gateway credentials. To use the Juntos Se Faz staging adapter, set `PAYMENT_PROVIDER=juntos-se-faz` and provide a server-side `JUNTOS_SEFAZ_API_TOKEN`; the server refuses to start if the token is missing or blank.

## Available scripts

Run these from the repository root:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the frontend and backend in watch mode |
| `npm run seed` | Insert the initial digital products (idempotent) |
| `npm test` | Run the frontend unit/UI tests, then the backend integration tests |
| `npm run build` | Build the frontend, then compile the backend |
| `npm run lint` | Lint the whole repository with ESLint |
| `npm run typecheck` | Run strict TypeScript checks for both workspaces |

Each workspace also exposes its own scripts:

```bash
# Frontend
npm run dev -w @pixelmarket/client
npm run build -w @pixelmarket/client
npm run preview -w @pixelmarket/client
npm run test -w @pixelmarket/client
npm run test:watch -w @pixelmarket/client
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
| `CORS_ORIGIN` | No | `http://localhost:5173` | Browser origin allowed to call the API (trailing slashes are stripped) |
| `PAYMENT_PROVIDER` | No | `mock` | Server-selected payment provider: `mock` or `juntos-se-faz` |
| `JUNTOS_SEFAZ_API_TOKEN` | Only when `PAYMENT_PROVIDER=juntos-se-faz` | — | Server-only Bearer token for the Juntos Se Faz staging gateway; never exposed to the browser |
| `JUNTOS_SEFAZ_TIMEOUT_MS` | No | `10000` | Request timeout in milliseconds for Juntos Se Faz gateway calls (1–60000) |

Server variables are loaded with `dotenv` and validated with Zod before the API starts. Invalid configuration stops startup with a descriptive error, including selecting `juntos-se-faz` without a non-empty `JUNTOS_SEFAZ_API_TOKEN`. The token is sent only in the `Authorization` request header from the server and is never logged, persisted in payment records or returned to clients. There is no silent fallback to the mock provider when the configured gateway fails. These values are private and must never be exposed to the frontend or placed in `VITE_` variables.

### Payment provider modes

| Mode | Behavior |
| --- | --- |
| `mock` (default) | Local adapter that makes no network request, always returns a pending simulated payment (`provider: "mock"`, `providerEnvironment: "mock"`, `simulated: true`) with a clearly non-payable placeholder PIX code. It never auto-approves. |
| `juntos-se-faz` | Calls `POST https://www.juntosefaz.com.br/gateway/api/v1/payments` with `Authorization: Bearer <token>` and `{ amount, currency, reference, method: "pix" }`. Amounts are converted from integer cents to decimal values only at this boundary. The adapter never sends a `status` field, customer name/email or approval/decline requests, validates the response and maps gateway statuses into internal statuses. |

Juntos Se Faz staging is a **sandbox**: operations are simulated and not persisted by the gateway. Its `pix_code` values (`SIMULATED_PIX_NOT_PAYABLE_...`) cannot be paid and cannot transfer real money. The UI labels every staging/mock payment as simulated and never treats a staging response as confirmation of a real payment.

CORS allows only requests without an `Origin` header (same-origin, curl, server-to-server) or requests from `CORS_ORIGIN`, with `GET`, `POST` and `OPTIONS` methods and `Content-Type`/`Accept` headers. Update `CORS_ORIGIN` if the frontend is served from another origin.

### Client (`client/.env`)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_URL` | No | `http://localhost:5000` | Public base URL of the PixelMarket API used by the centralized API client |

Vite only exposes variables prefixed with `VITE_` to the browser bundle. Treat everything in `client/.env` as public and never place server secrets or credentials there. The frontend stores no tokens or customer data in `localStorage` or `sessionStorage`.

## API overview

All endpoints return JSON. Successful responses use `{ "data": ... }`. Errors use `{ "error": { "code", "message", "details?" } }` with stable machine-readable codes and no stack traces.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Process liveness (does not check MongoDB) |
| `GET` | `/api/health/ready` | Database readiness via MongoDB ping (`200` or `503`) |
| `GET` | `/api/products` | List active products, newest first |
| `GET` | `/api/products/:id` | Get one active product |
| `POST` | `/api/orders` | Create a pending order for one active product |
| `GET` | `/api/orders/:id` | Get the public status view of an order (customer name and email omitted) |
| `POST` | `/api/payments` | Start a payment for an existing order through the server-configured provider |
| `GET` | `/api/payments?orderId=` | List payment attempts for one order, newest first |
| `GET` | `/api/payments/:id` | Get a persisted payment with provider and PIX metadata |
| `GET` | `/api/openapi.json` | OpenAPI document |
| `GET` | `/api/docs/` | Interactive Swagger UI |

Swagger UI at `/api/docs/` documents request schemas, response schemas and status codes for every endpoint.

### Example: create an order

Only customer data, product reference and quantity are accepted. Prices, totals, currency and status always come from the server. The checkout page sends only these fields; totals shown after order creation come from the API response.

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

The `POST /api/orders` response includes the customer details the caller just submitted. The public status endpoint `GET /api/orders/:id` returns only `id`, `productId`, `quantity`, `unitPrice`, `totalAmount`, `currency`, `status`, `createdAt` and `updatedAt` so the status page never exposes customer PII.

### Example: start a payment

```http
POST /api/payments
Content-Type: application/json

{
  "orderId": "<24-character MongoDB ObjectId>"
}
```

Only `orderId` is accepted; `provider`, `status`, `amount`, `currency`, `instructions` and other fields are rejected with `400 VALIDATION_ERROR`. The provider is selected on the server through `PAYMENT_PROVIDER`, and the amount and currency are copied from the persisted order. The API creates an internal pending payment, calls the configured provider, stores the normalized provider transaction ID, environment, simulation flag and PIX instructions, and returns the updated payment DTO with `201`. The returned status depends on the provider result:

| Provider result | Internal status |
| --- | --- |
| `pending` | `pending` |
| `approved` | `approved` (via trusted `processing` transition) |
| `declined` | `rejected` (via trusted `processing` transition) |
| `failed` | `failed` |

Unknown or malformed provider statuses fail closed and never approve a payment. A sample mock/development response is:

```json
{
  "data": {
    "id": "64b7f0c2a1b2c3d4e5f6071a",
    "orderId": "64b7f0c2a1b2c3d4e5f60719",
    "provider": "mock",
    "providerTransactionId": "mock_64b7f0c2a1b2c3d4e5f6071a",
    "providerEnvironment": "mock",
    "simulated": true,
    "instructions": {
      "method": "pix",
      "code": "MOCK_PIX_NOT_PAYABLE_64b7f0c2a1b2c3d4e5f6071a",
      "payable": false
    },
    "amount": 4900,
    "currency": "USD",
    "status": "pending",
    "createdAt": "2026-01-01T12:06:00.000Z",
    "updatedAt": "2026-01-01T12:06:00.000Z"
  }
}
```

Staging responses use `provider: "juntos-se-faz"`, `providerEnvironment: "staging"` and `simulated: true`; their PIX codes are simulated and never payable. The adapter persists `instructions` only for pending results and marks every staging/mock instruction as `payable: false`.

If an active (`pending`, `processing` or `approved`) payment already exists for the order, the API returns `409 PAYMENT_ALREADY_EXISTS` before contacting the provider, and the checkout page treats that order as ready to view on its status page. If the provider fails after the internal payment was created, the record is moved to `failed` through the trusted transition service and the API returns a safe error (`502`/`503`/`504`) with no raw provider body, token or stack trace. A later request for the same order can then create a new attempt. There is intentionally no public endpoint to approve or change payment status, and no public implementation of provider polling.

### Example: list payments for an order

```http
GET /api/payments?orderId=<24-character MongoDB ObjectId>
```

Returns an array of payments for the order ordered newest first (`createdAt`, then `_id`). It returns an empty array when no payment has been started. This read-only lookup lets the public order status page display the latest payment status and earlier attempts without storing payment identifiers in the browser.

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

`npm test` runs the frontend test suite first, then the backend integration suite.

### Frontend tests

Vitest runs in a jsdom environment with Testing Library and `fetch` mocked per test; no backend or network is required. Coverage includes:

- Storefront product listing, loading, empty and error/retry states
- Product details, unavailable/invalid products and loading errors
- Checkout form validation with no order request on invalid input
- Order creation payload containing no client pricing fields
- Duplicate-submission blocking while a request is in flight
- Order failure preserving form context and payment retry creating no second order
- Payment initiation, retries, provider failure messages and every payment status (`pending`, `processing`, `approved`, `rejected`, `cancelled`, `failed`)
- Provider/environment labels, staging and mock simulation notices, simulated PIX instructions, missing PIX instructions, terminal payments without PIX and legacy manual records
- Order status missing order, network errors and refresh behavior
- Central API client URL, envelope, error and network handling

### Backend tests

The integration tests use Vitest and Supertest against a real isolated MongoDB database named `pixelmarket_test` on `127.0.0.1:27017`. The suite refuses to run against a database whose name does not end in `_test`, clears collections between tests and drops the test database on teardown. All payment gateway tests use a mocked `fetch` or a fake `PaymentProvider`; no test calls the real Juntos Se Faz staging API or needs real credentials, and the test environment runs with `PAYMENT_PROVIDER=mock`.

Backend coverage includes provider configuration validation (mock default, missing/blank token failures, timeout bounds), the mock provider staying pending, the Juntos Se Faz adapter URL/method/Bearer header/amount conversion/currency/reference/PIX method, absence of a `status` or customer fields in gateway requests, response validation, status mapping, unknown-status fail-closed behavior, timeouts, network failures, HTTP error mapping, PIX and transaction ID persistence, duplicate transaction conflicts, provider failures after internal creation, valid trusted transitions, duplicate-payment protection and safe serialization of provider errors.

To use another test connection string with the same safety rule, set `MONGODB_TEST_URI`:

```powershell
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27017/pixelmarket_test"
npm test
```

## Stage 4 scope

Included:

- Provider abstraction with normalized input/result/error types and a server-side factory driven by `PAYMENT_PROVIDER`
- Local `mock` provider (default) that is explicitly identifiable, returns pending only and never auto-approves
- Juntos Se Faz staging adapter for `POST /payments` using Bearer auth, PIX requests, integer-cent to decimal conversion at the provider boundary, response validation, status mapping, timeout and safe error normalization
- Payment creation flow that creates the internal record first, calls the configured provider, persists transaction/environment/simulation/PIX metadata, applies valid status transitions only through `transitionPaymentStatus` and marks the payment failed if provider initiation fails
- Extended payment DTO/model with `providerEnvironment`, `simulated` and safe `instructions` (`method`, `code`, `payable`), including serialization of legacy `manual` records
- Frontend order status panel showing provider/environment, explicit staging/mock simulation labels, non-payable PIX instructions when available, graceful missing-PIX handling and provider failure states
- Environment validation and `.env.example` placeholders, OpenAPI updates, architecture/README documentation and mocked-fetch provider tests

Deliberately not included:

- Real money movement, real PIX settlement or production gateway credentials
- Webhook handling, public provider polling, automatic approval or public payment-status mutation endpoints (calls to gateway approve/decline endpoints are never made)
- Authentication, admin management, shopping cart, multi-item orders or user accounts
- Silent fallback to mock when a configured gateway fails
- Storing customers, tokens or order state in browser storage

### Staging verification status

The Juntos Se Faz adapter is credential-ready for the public staging gateway, but this repository contains no real staging token. Automated verification uses mocked `fetch` responses that follow the official gateway documentation plus local mock-provider runs. A live staging request was not executed as part of this stage's automated checks; to try it, set `PAYMENT_PROVIDER=juntos-se-faz` and a real `JUNTOS_SEFAZ_API_TOKEN` in `server/.env`, then run the checkout flow. Staging operations are simulated and not persisted, and the returned PIX codes cannot transfer money.

## AI usage

Stage 4's code, tests and documentation were produced with AI assistance (an OpenCode coding agent) under the developer's direction. The AI assistant inspected the official Juntos Se Faz gateway documentation, implemented the provider abstraction, adapters, payment flow, frontend presentation, tests and docs, and ran the local checks. The developer remains responsible for reviewing, validating and accepting all changes before production use. No AI-assisted output should be treated as a substitute for human review, and no real staging credentials were available to the assistant for live verification.

See [docs/architecture.md](docs/architecture.md) for frontend architecture, backend schemas, indexes, payment architecture and design decisions.
