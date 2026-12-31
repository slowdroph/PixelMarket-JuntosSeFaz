# PixelMarket

PixelMarket is a digital products e-commerce application built as a Full Stack technical assessment. The repository is an npm workspaces monorepo with two independent applications: a React frontend in `client/` and an Express API in `server/`.

> **Current milestone: Stage 3 — Storefront and checkout UI.** The React storefront now connects to the Express/MongoDB API with product browsing, product details, checkout, order creation, pending-payment initiation and a public order/payment status page. Payment gateway integration is intentionally not implemented yet.

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, Tailwind CSS (Vite plugin) |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB with Mongoose |
| Validation | Zod |
| API docs | OpenAPI 3.0 + Swagger UI |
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
| `/checkout/:productId` | Order summary, customer form validation, order creation and pending-payment start |
| `/orders/:orderId` | Public order summary and payment status tracker with refresh and payment history |
| `*` | Not-found page with a route back to the storefront |

The environment examples contain local-only values and no real credentials.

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

Server variables are loaded with `dotenv` and validated with Zod before the API starts. Invalid configuration stops startup with a descriptive error. These values are private and must never be exposed to the frontend.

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
| `POST` | `/api/payments` | Create a pending payment for an existing order |
| `GET` | `/api/payments?orderId=` | List payment attempts for one order, newest first |
| `GET` | `/api/payments/:id` | Get a persisted payment |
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

### Example: create a pending payment

```http
POST /api/payments
Content-Type: application/json

{
  "orderId": "<24-character MongoDB ObjectId>",
  "provider": "manual"
}
```

`provider` defaults to `manual`. The payment amount and currency are copied from the order, status always starts as `pending`, and no gateway is contacted. There is intentionally no public endpoint to approve or change payment status; transitions are restricted to trusted backend services. If an active payment already exists for the order, the API returns `409 PAYMENT_ALREADY_EXISTS`, and the checkout page treats that order as ready to view on its status page.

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
- Payment initiation, retries and every payment status (`pending`, `processing`, `approved`, `rejected`, `cancelled`, `failed`)
- Order status missing order, network errors and refresh behavior
- Central API client URL, envelope, error and network handling

### Backend tests

The integration tests use Vitest and Supertest against a real isolated MongoDB database named `pixelmarket_test` on `127.0.0.1:27017`. The suite refuses to run against a database whose name does not end in `_test`, clears collections between tests and drops the test database on teardown.

To use another test connection string with the same safety rule, set `MONGODB_TEST_URI`:

```powershell
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27017/pixelmarket_test"
npm test
```

## Stage 3 scope

Included:

- Responsive storefront at `/` with featured product, catalog cards, loading skeletons, empty and error states
- Product details at `/products/:id` with availability handling and purchase action
- Checkout at `/checkout/:productId` with customer validation, server-confirmed totals, duplicate-submit protection, and pending-payment initiation
- Public order/payment status page at `/orders/:orderId` with refresh, all payment statuses, earlier payment attempts, missing/network failure handling and return to storefront
- Centralized typed API client using `VITE_API_URL` and consistent `ApiError` handling
- Backend support changes: strict CORS for the storefront origin, read-only payment lookup by order, and customer PII redaction on the public order status endpoint
- Frontend tests with mocked API responses and backend integration tests

Deliberately not included:

- Real payment gateway integration, webhook handling or simulated approvals
- Marking orders or payments approved from the frontend (no public status-change endpoint exists)
- Shopping cart, multi-item orders or user accounts
- Authentication and authorization or admin product management
- Storing customers, tokens or order state in browser storage

See [docs/architecture.md](docs/architecture.md) for frontend architecture, backend schemas, indexes, payment architecture and design decisions.
