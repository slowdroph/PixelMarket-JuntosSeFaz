# Architecture

## Overview

PixelMarket is a monorepo with two independently runnable applications:

- `client/` — a browser application built with React, TypeScript, Vite and Tailwind CSS. It is unchanged from Stage 1.
- `server/` — a Node.js HTTP API built with Express, TypeScript, Zod, Mongoose/MongoDB and Swagger UI.

npm workspaces provide one install and one set of root commands without coupling the applications at runtime. There is no shared package between them; each application owns its dependencies, configuration, environment files and build output.

## Stage 2 backend structure

```text
server/
├── src/
│   ├── app.ts                         # Express wiring, docs, 404 and error middleware
│   ├── index.ts                       # Connect DB -> initialize models -> listen; graceful shutdown
│   ├── common/
│   │   ├── errors.ts                  # AppError and error response contract
│   │   ├── validation.ts              # ObjectId/currency schemas and Zod body/param parsing
│   │   └── middleware/error-handler.ts
│   ├── config/
│   │   ├── env.ts                     # dotenv loading + Zod validation
│   │   ├── database.ts                # Isolated connect/disconnect/ping helpers
│   │   └── model-initialization.ts    # Explicit collection + index initialization
│   ├── docs/openapi.ts                # OpenAPI 3.0 document
│   ├── modules/
│   │   ├── health/health.routes.ts
│   │   ├── products/                  # model, service, routes, seed data
│   │   ├── orders/                    # model, Zod schemas, service, routes
│   │   └── payments/                  # model, schemas, service, routes, providers/
│   └── scripts/seed-products.ts
├── tests/                             # Vitest setup, Supertest suites and response schemas
├── tsconfig.json                      # Type-check src + tests + vitest config (noEmit)
├── tsconfig.build.json                # Production build of src only -> dist/
└── vitest.config.ts
```

The Express `app` stays separate from the listener entry point so Supertest can exercise it without opening a port. Controllers are kept as thin route handlers; each module owns its Mongoose model, Zod input schemas, service logic and explicit DTO serializers (`_id` -> `id`, `Date` -> ISO string).

## Database lifecycle

- `src/config/env.ts` remains the single source of validated configuration (`NODE_ENV`, `PORT`, `MONGODB_URI`).
- `src/config/database.ts` isolates all connection logic:
  - `connectDatabase(uri)` opens the default Mongoose connection with a 5-second server-selection timeout.
  - `disconnectDatabase()` closes it safely, including repeated calls.
  - `pingDatabase()` runs an `admin().ping()` only when connected and returns `false` on failure.
  - `bufferCommands` is disabled so queries fail fast instead of hanging while disconnected.
- Models set `autoCreate: false` and `autoIndex: false`, so importing a model never touches the database. `initializeModels()` explicitly creates collections and ensures indexes after a successful connection.
- `src/index.ts` connects and initializes models **before** `app.listen()`. Startup failures log a concise message and exit with code 1; the server never starts silently disconnected. `SIGINT`/`SIGTERM` close the HTTP server and then disconnect MongoDB.
- `npm run seed` uses the same connection and model-initialization path before inserting products.

### Health endpoints

- `GET /api/health` — process liveness only; always `200` while the process is running, even if MongoDB is down.
- `GET /api/health/ready` — database readiness; `200` when connected and ping succeeds, `503` otherwise.

```json
// GET /api/health (200)
{ "status": "ok", "service": "pixelmarket-api", "timestamp": "<ISO-8601>" }

// GET /api/health/ready (200 or 503)
{ "status": "ready", "service": "pixelmarket-api", "database": "connected", "timestamp": "<ISO-8601>" }
```

## Data model and indexes

All collections use Mongoose timestamps (`createdAt`, `updatedAt`), disable the version key and serialize documents to explicit response DTOs.

### Products (`products`)

Fields: `name`, `slug`, `description`, `price` (integer cents), `currency` (3-letter uppercase ISO code), `imageUrl`, `category`, `isActive`, timestamps.

Indexes:

- `unique_product_slug` — unique `{ slug: 1 }`
- `active_products_by_created_at` — `{ isActive: 1, createdAt: -1, _id: -1 }` for the active catalog listing

### Orders (`orders`)

Fields: `customerName`, `customerEmail`, `product` (ObjectId ref `Product`), `quantity` (integer 1–1000), `unitPrice` (integer cents), `totalAmount` (integer cents), `currency`, `status` (`pending`), timestamps.

Indexes:

- `orders_by_product_created_at` — `{ product: 1, createdAt: -1 }`
- `orders_by_status_created_at` — `{ status: 1, createdAt: -1 }`

One order contains exactly one product; there is no cart or order-items collection.

### Payments (`payments`)

Fields: `order` (ObjectId ref `Order`), `provider`, optional `providerTransactionId`, `amount` (integer cents), `currency`, `status`, timestamps.

Indexes:

- `one_active_payment_per_order` — unique `{ order: 1 }` with `partialFilterExpression: { status: { $in: ["pending", "processing", "approved"] } }`
- `unique_provider_transaction` — unique `{ provider: 1, providerTransactionId: 1 }` where `providerTransactionId` is a string
- `payments_by_order_created_at` — `{ order: 1, createdAt: -1 }`

The partial unique index is the authoritative duplicate-payment guard: the service also checks for an existing active payment first for a clear error, but concurrent requests are resolved by MongoDB and mapped to `409 PAYMENT_ALREADY_EXISTS`. Once a payment reaches a terminal status (`rejected`, `cancelled`, `failed`), a new payment attempt for the order is allowed.

## API conventions

- Success responses: `{ "data": ... }` (single object or array); creation returns `201`.
- Error responses: `{ "error": { "code": "...", "message": "...", "details"?: [{ "path": "body.field", "message": "..." }] } }`.
- Input validation uses Zod. Path IDs must be 24-character hex ObjectIds (`400 VALIDATION_ERROR` otherwise). Unknown body fields are rejected by `.strict()` schemas, preventing mass assignment.
- Order creation accepts only `customerName`, `customerEmail`, `productId` and `quantity`. The service loads the product from MongoDB, rejects missing (`404 PRODUCT_NOT_FOUND`) and inactive (`409 PRODUCT_INACTIVE`) products, copies `price`/`currency`, computes `totalAmount` on the server and checks safe-integer range.
- Payment creation accepts only `orderId` and optional `provider`. Amount and currency are copied from the persisted order and status always starts as `pending`.
- Unexpected failures return `500 INTERNAL_SERVER_ERROR` with a generic message; details are logged server-side only. Malformed JSON and oversized payloads are mapped to safe `400`/`413` responses. `x-powered-by` is disabled.
- No authentication or authorization is implemented in this stage, as specified.

## Payments architecture

### Statuses and transitions

Supported statuses: `pending`, `processing`, `approved`, `rejected`, `cancelled`, `failed`.

```text
pending    -> processing | cancelled | failed
processing -> approved | rejected | cancelled | failed
approved   -> (terminal)
rejected   -> (terminal)
cancelled  -> (terminal)
failed     -> (terminal)
```

The state machine lives in `payment.types.ts` (`canTransitionPaymentStatus`). State changes are only performed by `transitionPaymentStatus()` in `payment.service.ts`, a trusted backend service that validates the transition and uses a status-guarded atomic update to avoid concurrent double transitions. There is intentionally **no HTTP route** that changes payment status, so public requests cannot approve a payment. Attempts such as `PATCH /api/payments/:id`, `POST /api/payments/:id/approve` or sending `status: "approved"` on creation are rejected (`404` or `400`).

### Provider abstraction

`modules/payments/providers/payment-provider.ts` defines:

- `PaymentProvider` — future adapters implement `name` and `initiatePayment(input)`.
- `InitiatePaymentInput` — normalized payment/order/amount/currency/customer data.
- `ProviderPaymentResult` — normalized `providerTransactionId` (`string | null`) and internal `PaymentStatus`.
- `PaymentProviderError` — provider key, normalized error code, retryability flag and optional cause.

No gateway adapter, mock gateway call or outbound HTTP request exists in this stage. The Orders module does not import or depend on any payment gateway or provider; payments reference orders by ObjectId and are a separate collection/module.

## API documentation

- `GET /api/openapi.json` serves the OpenAPI 3.0.3 document from `src/docs/openapi.ts`.
- `GET /api/docs/` serves Swagger UI backed by the same document.
- Every implemented endpoint documents parameters, request bodies (where applicable), response schemas and relevant status codes (`200`/`201`/`400`/`404`/`409`/`500`/`503`).

## Seed data

`src/modules/products/product.seed.ts` defines six digital products with complete fields and positive integer cent prices. `seedProducts()` uses `updateOne(..., { $setOnInsert: product }, { upsert: true })` keyed by the unique `slug`, so reruns insert nothing and leave existing documents untouched. `npm run seed` reports inserted/skipped counts.

## Testing strategy

- Vitest + Supertest run integration tests against the real Express app and an isolated local MongoDB database (`pixelmarket_test` by default).
- `tests/setup.ts` connects once, refuses to run unless `NODE_ENV === "test"` and the database name ends with `_test`, initializes collections/indexes, clears collections before each test and drops the test database on teardown.
- Response DTOs are parsed with strict Zod schemas in tests to catch accidental extra fields or contract drift.
- Coverage includes health/readiness (including disconnected `503`), OpenAPI/Swagger routes, malformed JSON/unknown routes, product listing and visibility, invalid/missing IDs, order creation and server-side pricing, rejected client financial/status fields, invalid customer data, nonexistent/inactive products, payment creation/duplicate handling, public approval attempts, trusted transition rules and index definitions.
- `tests/payment-provider.test.ts` verifies the provider contract and normalized error type without making any gateway calls.

## Tooling decisions

- Root `package.json` keeps shared dev tooling (TypeScript `6.0.3`, ESLint 10, `typescript-eslint` 8.79, `concurrently`) and adds root `test`/`seed` delegates.
- Server adds only justified runtime dependencies (`swagger-ui-express`) and dev dependencies (`vitest`, `supertest`, `@types/supertest`, `@types/swagger-ui-express`).
- Server `tsconfig.json` is a no-emit config covering `src`, `tests` and `vitest.config.ts`; `tsconfig.build.json` compiles only `src` to `dist/` with source maps so tests never ship in production builds.
- Shared root ESLint flat config with type-aware rules applies to server source and tests unchanged; `any`, `@ts-ignore`, `@ts-expect-error` and `eslint-disable` are not used.
- Environment handling continues to use `dotenv` + Zod; `.env` files remain ignored and only `.env.example` is committed.

## Out of scope for Stage 2

- Frontend storefront pages, catalog/checkout UI, cart or state management
- Authentication and authorization, admin product/catalog mutations
- Real or mock payment gateway calls and webhook handling
- Order lifecycle transitions beyond initial `pending`
- Deployment configuration, rate limiting and observability beyond basic logs/health endpoints
