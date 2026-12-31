# Architecture

## Overview

PixelMarket is a monorepo with two independently runnable applications:

- `client/` — a browser storefront built with React 19, TypeScript, Vite, React Router and Tailwind CSS.
- `server/` — a Node.js HTTP API built with Express, TypeScript, Zod, Mongoose/MongoDB and Swagger UI, including a provider-based payment module (local mock and Juntos Se Faz staging adapters).

npm workspaces provide one install and one set of root commands without coupling the applications at runtime. There is no shared package between them; each application owns its dependencies, configuration, environment files and build output. The client talks to the server only over the public HTTP API configured through `VITE_API_URL`.

## Frontend structure (Stage 3)

```text
client/src/
├── components/
│   ├── BrandMark.tsx            # Logo mark used in header and footer
│   ├── SiteHeader.tsx           # Responsive header and navigation
│   ├── SiteFooter.tsx           # Footer navigation
│   ├── SiteLayout.tsx           # Shared shell with skip link, header, main, footer
│   ├── ProductCard.tsx          # Catalog card with image, name, description and formatted price
│   ├── ProductGridSkeleton.tsx  # Loading skeleton for the catalog
│   ├── FeedbackPanel.tsx        # Shared empty/error panel with actions
│   ├── StatusBadge.tsx          # Order/payment status pill
│   ├── PaymentStatusPanel.tsx   # Latest payment status, provider/environment labels, simulation notice and PIX instructions
│   └── Spinner.tsx              # Inline loading indicator
├── hooks/
│   ├── useProducts.ts           # Catalog fetch with loading/error/reload
│   ├── useProduct.ts            # Single product fetch with loading/error/reload
│   ├── useCheckoutSubmission.ts # Order creation, payment start, retry, duplicate guard
│   └── useOrderStatus.ts        # Parallel order + payments fetch with independent errors
├── pages/
│   ├── StorefrontPage.tsx       # /
│   ├── ProductDetailPage.tsx    # /products/:id
│   ├── CheckoutPage.tsx         # /checkout/:productId
│   ├── OrderStatusPage.tsx      # /orders/:orderId
│   └── NotFoundPage.tsx         # *
├── services/
│   ├── apiClient.ts             # Central fetch wrapper, base URL and ApiError
│   ├── productsApi.ts           # GET /api/products, GET /api/products/:id
│   ├── ordersApi.ts             # POST /api/orders, GET /api/orders/:id
│   └── paymentsApi.ts           # POST /api/payments, GET /api/payments?orderId=
├── types/                       # API envelope, Product, Order, PublicOrder, Payment types
├── utilities/
│   ├── errors.ts                # User-facing error messages and unavailable detection
│   ├── formatCurrency.ts        # Integer-cent currency formatting via Intl.NumberFormat
│   ├── formatDate.ts            # Date and short reference formatting
│   ├── validation.ts            # Checkout form validation
│   ├── status.ts                # Presentation metadata for all statuses
│   └── styles.ts                # Shared button/link class tokens
├── App.tsx                      # React Router route table
├── main.tsx                     # BrowserRouter bootstrap
└── index.css                    # Tailwind v4 theme tokens, fonts and base styles
```

### State and data flow

- Routing uses React Router with a single layout route (`SiteLayout`) and client-side routes for storefront, product detail, checkout, order status and not-found.
- No Redux/Zustand or global store is used. State lives in local component state and focused hooks. Pages with route parameters mount a keyed inner view so state resets when the route ID changes.
- All HTTP calls go through `request<T>()` in `services/apiClient.ts`, which resolves `VITE_API_URL` (with `http://localhost:5000` as fallback), unwraps the `{ data }` envelope, maps API error envelopes to `ApiError` (`status`, `code`, `message`, `details`) and maps network or malformed responses to typed errors. No page calls `fetch` directly.
- Hooks handle loading, error and reload states. `useOrderStatus` fetches the order and its payments in parallel and keeps independent error states so order details remain visible if payment lookup fails.
- Route-specific panels use `role="status"` for loading and `role="alert"` for errors. Form errors use `aria-invalid`, `aria-describedby` and focus management; controls have associated labels.

### Checkout flow and client-side trust boundaries

1. `/checkout/:productId` loads the product for display in the order summary. The displayed amount is informational only; it is never submitted.
2. Client validation checks customer name (trimmed, at least 2 characters) and email format before any request. Invalid submits send no API request.
3. `POST /api/orders` is sent with only `customerName`, `customerEmail`, `productId` and `quantity: 1`. No price, total, currency or status fields are sent.
4. After the API returns the created order, the checkout UI replaces preview pricing with the server-returned `unitPrice`, `totalAmount`, `currency` and `quantity`, and calls `POST /api/payments` with only `orderId`.
5. An in-flight ref guard blocks duplicate order submissions while a request is active. If order creation fails, the form values and summary stay in place for retry.
6. If order creation succeeds but payment start fails (for example a `502`/`503`/`504` provider error, or a network failure), the created order and its server-confirmed summary are preserved and the UI shows the API's safe message. The backend has already moved any internally created payment attempt to `failed`, so retrying calls only `POST /api/payments` for the existing order and lets the backend create a fresh attempt; no second order is created.
7. `409 PAYMENT_ALREADY_EXISTS` means an active payment already exists for the order, so the client navigates to the order status page instead of treating it as a fatal checkout error.
8. On payment start success (`201`, including when the provider immediately reports pending, processing, approved, rejected or failed), the page navigates to `/orders/:orderId`. The order ID comes from the API response; no order or customer data is stored in browser storage.

The frontend never calculates or trusts a checkout price, never simulates a successful payment, never displays staging/mock data as a real payment confirmation, and never marks an order or payment approved. The order status page only reflects statuses and safe provider metadata returned by the API and offers a refresh action; there is no status-change control and no automatic polling of staging state.

### Design system

- Tailwind CSS v4 theme tokens in `client/src/index.css`: warm cream `paper`, `surface` and `paper-deep` neutrals; `ink` and `ink-soft` text; `line` borders; burnt-orange `accent`/`accent-strong`; and `success`/`info`/`warning`/`danger` tones with soft variants.
- Typography pairs Instrument Serif (display headings) with DM Sans (body/UI), loaded in `client/index.html` with system fallbacks.
- Shared button/link tokens in `utilities/styles.ts`, reusable `StatusBadge`, `FeedbackPanel` and skeleton components keep spacing, focus rings and disabled states consistent.
- `PaymentStatusPanel` shows amount, provider, environment and payment reference, a `role="note"` simulation notice for staging/mock payments, and a PIX section for in-progress payments. PIX codes are rendered as simulated and not payable when the payment/environment is simulated or `instructions.payable` is false; missing instructions show a calm fallback message and terminal payments never show PIX instructions. Simulated status descriptions avoid claiming a real payment confirmation.
- Layouts are mobile-first with responsive grids, sticky checkout/order summaries on large screens, reduced-motion fallbacks for pulse/spin/transform animations, and semantic landmarks.

## Stage 2 backend structure

```text
server/
├── src/
│   ├── app.ts                         # Express wiring, CORS, docs, 404 and error middleware
│   ├── index.ts                       # Connect DB -> initialize models -> listen; graceful shutdown
│   ├── common/
│   │   ├── errors.ts                  # AppError and error response contract
│   │   ├── validation.ts              # ObjectId/currency schemas and Zod body/param/query parsing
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
│   │   └── payments/                  # model, schemas, service, routes
│   │       └── providers/             # PaymentProvider contract, mock and Juntos Se Faz adapters, factory
│   └── scripts/seed-products.ts
├── tests/                             # Vitest setup, Supertest suites and response schemas
├── tsconfig.json                      # Type-check src + tests + vitest config (noEmit)
├── tsconfig.build.json                # Production build of src only -> dist/
└── vitest.config.ts
```

The Express `app` stays separate from the listener entry point so Supertest can exercise it without opening a port. Controllers are kept as thin route handlers; each module owns its Mongoose model, Zod input schemas, service logic and explicit DTO serializers (`_id` -> `id`, `Date` -> ISO string).

## Database lifecycle

- `src/config/env.ts` is the single source of validated configuration (`NODE_ENV`, `PORT`, `MONGODB_URI`, `CORS_ORIGIN`, `PAYMENT_PROVIDER`, optional `JUNTOS_SEFAZ_API_TOKEN` and `JUNTOS_SEFAZ_TIMEOUT_MS`). `PAYMENT_PROVIDER` defaults to `mock`; selecting `juntos-se-faz` without a non-empty token fails validation at module load, before the server connects or listens. The token is server-only and never logged or exposed to the browser.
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

Fields: `order` (ObjectId ref `Order`), `provider` (`mock`, `juntos-se-faz`, or legacy `manual`), optional `providerTransactionId`, optional `providerEnvironment` (`staging` or `mock`), optional `simulated` boolean, optional `instructions` subdocument (`method: "pix"`, `code`, `payable`), `amount` (integer cents), `currency`, `status`, timestamps.

Provider metadata is absent on legacy `manual` records and on payments whose provider initiation failed before a result was stored; the DTO serializes those safely as `providerTransactionId: null`, `providerEnvironment: null`, `simulated: false` and `instructions: null`. New payments receive normalized metadata from the provider adapter. Instructions are persisted only for pending results and every staging/mock instruction is stored with `payable: false`.

Indexes:

- `one_active_payment_per_order` — unique `{ order: 1 }` with `partialFilterExpression: { status: { $in: ["pending", "processing", "approved"] } }`
- `unique_provider_transaction` — unique `{ provider: 1, providerTransactionId: 1 }` where `providerTransactionId` is a string
- `payments_by_order_created_at` — `{ order: 1, createdAt: -1 }`

The partial unique index is the authoritative duplicate-payment guard: the service also checks for an existing active payment first for a clear error, and concurrent requests are resolved by MongoDB and mapped to `409 PAYMENT_ALREADY_EXISTS` before any provider call. Once a payment reaches a terminal status (`rejected`, `cancelled`, `failed`), a new payment attempt for the order is allowed. The `unique_provider_transaction` index prevents the same provider transaction ID from being attached to two payments; a conflict after internal creation marks that new attempt `failed` and returns a safe `409 PAYMENT_PROVIDER_TRANSACTION_CONFLICT`.

## API conventions

- Success responses: `{ "data": ... }` (single object or array); creation returns `201`.
- Error responses: `{ "error": { "code": "...", "message": "...", "details"?: [{ "path": "body.field", "message": "..." }] } }`.
- Input validation uses Zod. Path IDs must be 24-character hex ObjectIds (`400 VALIDATION_ERROR` otherwise). Unknown body fields are rejected by `.strict()` schemas, preventing mass assignment.
- Order creation accepts only `customerName`, `customerEmail`, `productId` and `quantity`. The service loads the product from MongoDB, rejects missing (`404 PRODUCT_NOT_FOUND`) and inactive (`409 PRODUCT_INACTIVE`) products, copies `price`/`currency`, computes `totalAmount` on the server and checks safe-integer range.
- Payment creation accepts only `orderId`; `provider`, `status`, `amount`, `currency`, `instructions` and other fields are rejected. The provider is selected on the server from `PAYMENT_PROVIDER`, and amount and currency are copied from the persisted order. The created payment starts internally as `pending` before provider initiation and is returned with the normalized provider outcome.
- Unexpected failures return `500 INTERNAL_SERVER_ERROR` with a generic message; details are logged server-side only. Malformed JSON and oversized payloads are mapped to safe `400`/`413` responses. `x-powered-by` is disabled.
- No authentication or authorization is implemented in this stage, as specified.

### Stage 3 backend additions

Three focused, backwards-compatible changes were made to support the storefront securely:

- **CORS for the browser origin.** `src/config/env.ts` validates `CORS_ORIGIN` (default `http://localhost:5173`, trailing slashes stripped). `src/app.ts` applies `cors` with an origin callback that allows only requests without an `Origin` header or requests whose origin equals `CORS_ORIGIN`. Methods are limited to `GET`, `POST`, `OPTIONS` and headers to `Content-Type`, `Accept`. This is required because the Vite dev server (`:5173`) and the API (`:5000`) are different origins.
- **Read-only payment lookup by order.** `GET /api/payments?orderId=<ObjectId>` validates the query with a strict Zod schema and returns the order's payments newest first via `listPaymentsByOrderId()`. It lets the public order status page fetch payment state directly from the API instead of storing payment IDs in the browser. No write or status-change route was added.
- **Public order DTO redaction.** `GET /api/orders/:id` now serializes `toPublicOrderDto()` (`PublicOrderDto = Omit<OrderDto, 'customerName' | 'customerEmail'>`) because the endpoint backs a public status page. `POST /api/orders` still returns the full `OrderDto` to the checkout caller who just submitted those details. OpenAPI documents the new `PublicOrder`/`PublicOrderResponse` and `PaymentListResponse` schemas, and the server tests assert customer fields are absent from `GET /api/orders/:id`.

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

The frontend renders every supported payment status with distinct labels, tones and descriptions, plus a "Not started" state when the order has no payments. Simulated payments use wording that avoids claiming a real payment confirmation. It only reads statuses from the API; refreshing re-fetches them, with no automatic polling or status-change control.

### Provider abstraction

`modules/payments/providers/payment-provider.ts` defines:

- `PaymentProvider` — adapters implement `name` (`mock` or `juntos-se-faz`) and `initiatePayment(input)`.
- `InitiatePaymentInput` — normalized `paymentId`, `orderId`, integer-cent `amount` and `currency`. Customer name/email are deliberately not passed to adapters.
- `ProviderPaymentResult` — normalized `providerTransactionId` (`string | null`), internal `PaymentStatus`, `providerEnvironment` (`staging` or `mock`), `simulated` flag and `instructions` (`method`, `code`, `payable`) or `null`.
- `PaymentProviderError` — provider key, normalized error `code`, retryability flag and optional cause. Its message is safe for internal mapping and never contains raw gateway bodies or credentials.

`providers/payment-provider-factory.ts` builds the provider from validated server configuration, and `providers/configured-payment-provider.ts` resolves and caches it for `createPayment`. Request bodies cannot select or influence the provider. There is no silent fallback to mock: a `juntos-se-faz` configuration without a token fails startup, and runtime gateway failures surface as safe errors after the internal payment is marked `failed`.

#### Mock provider

`providers/mock-payment-provider.ts` makes no network request. It returns `providerTransactionId: "mock_<paymentId>"`, `status: "pending"`, `providerEnvironment: "mock"`, `simulated: true` and a placeholder PIX instruction (`MOCK_PIX_NOT_PAYABLE_<paymentId>`, `payable: false`). It never auto-approves and is always explicitly identifiable as mock in API responses and UI.

#### Juntos Se Faz staging adapter

`providers/juntos-se-faz-payment-provider.ts` implements the official staging contract (`https://www.juntosefaz.com.br/gateway/docs`, base `https://www.juntosefaz.com.br/gateway/api/v1`):

- `POST /payments` with `Authorization: Bearer <JUNTOS_SEFAZ_API_TOKEN>`, `Content-Type: application/json` and `Accept: application/json`.
- Request JSON contains only `{ amount, currency, reference, method: "pix" }`. `amount` is converted from integer cents to decimal at this boundary only (`3990 -> 39.9`, `14990 -> 149.9`); no floating-point arithmetic is used for internal totals. `reference` is `pixelmarket-<internal paymentId>`. A `status` field, customer name/email, amount from the client or approve/decline calls are never sent. All gateway calls go through the configured base URL even though the adapter has an injectable `baseUrl`/`fetchImpl` for tests; request fields unknown to the gateway are not used.
- Timeout is enforced with `AbortController` using `JUNTOS_SEFAZ_TIMEOUT_MS` (default 10000 ms). Timeouts map to retryable `PROVIDER_TIMEOUT`; network failures to retryable `PROVIDER_UNAVAILABLE`.
- Response validation uses a Zod schema for the documented response fields (`id`, `type: "payments"`, `status`, `environment: "staging"`, `simulated: true`, matching `reference`/`currency`/`amount`, `method: "pix"`, optional/nullable `pix_code`); extra documented metadata such as `created_at` is ignored. Invalid JSON, missing/wrong fields or mismatched echoes become `PROVIDER_INVALID_RESPONSE`; no raw body is included in errors.
- Non-2xx HTTP responses map to safe codes: `401/403 -> PROVIDER_AUTH_FAILED` (502), `400/404/413/422 -> PROVIDER_REQUEST_REJECTED` (502), `429 -> PROVIDER_RATE_LIMITED` (503, retryable), `5xx -> PROVIDER_UNAVAILABLE` (503, retryable). Requests use `redirect: "error"`, so a redirect is never followed with the Bearer header and is normalized as retryable `PROVIDER_UNAVAILABLE`; response bodies are never propagated in errors.
- Gateway status mapping is fail-closed:

| Gateway status | Internal status |
| --- | --- |
| `pending` | `pending` |
| `approved` | `approved` (pending -> processing -> approved) |
| `declined` | `rejected` (pending -> processing -> rejected) |
| `failed` | `failed` |
| any other/malformed value | provider error `PROVIDER_UNKNOWN_STATUS`; payment marked `failed`, never approved |

- `pix_code` is normalized to instructions `{ method: "pix", code, payable: false }` only for pending results. Staging responses are simulated, non-persistent on the gateway and their PIX codes are explicitly non-payable. Every instruction returned to clients also clears `payable` to `false` in the service normalization step.

#### Payment creation lifecycle and failure handling

1. Validate `orderId`; load the persisted order (`404 ORDER_NOT_FOUND` otherwise).
2. Check eligibility (order status `pending`, positive safe-integer total) and reject existing active payments (`409 PAYMENT_ALREADY_EXISTS`).
3. Create the internal payment row in `pending` with provider name, order amount/currency and trusted data only. The partial unique index resolves concurrent duplicates to `409 PAYMENT_ALREADY_EXISTS`; provider initiation is not called for duplicates.
4. Call the configured provider outside the database call. If it throws, rejects with a normalized provider error, times out or returns malformed/unknown data, transition the freshly created payment to terminal `failed` via the trusted `transitionPaymentStatus` service, then throw a safe `AppError` (502/503/504) with a stable `PROVIDER_*` code. No misleading pending payment remains.
5. On a valid result, persist normalized `providerTransactionId`, `providerEnvironment`, `simulated` and pending-only `instructions` while the payment is still pending (status-guarded update). A transaction-ID unique conflict marks the attempt failed and returns `409 PAYMENT_PROVIDER_TRANSACTION_CONFLICT`.
6. Apply the provider status only through `transitionPaymentStatus`: `pending` needs no transition; `processing` and `failed` are valid direct transitions from `pending`; `approved` and `rejected` go through the intermediate trusted `processing` state. Transition errors are fail-closed and never bypass the state machine.
7. Return the updated DTO with `201`. Provider errors (after the internal record exists) return safe JSON errors without raw gateway bodies, tokens, stack traces or database internals. Any unexpected provider exception becomes `502 PAYMENT_PROVIDER_FAILED` with a generic safe message. Server-side logging never includes the token or Authorization header.

No route calls gateway approve/decline endpoints, no public route changes payment status and no background job polls staging state.

### Payment environment configuration

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `PAYMENT_PROVIDER` | No | `mock` | `mock` or `juntos-se-faz`; validated at startup |
| `JUNTOS_SEFAZ_API_TOKEN` | When `PAYMENT_PROVIDER=juntos-se-faz` | — | Server-only Bearer token; blank/missing fails startup; never put in `VITE_` variables |
| `JUNTOS_SEFAZ_TIMEOUT_MS` | No | `10000` | Positive integer 1–60000 ms |

Local development and tests run entirely with the mock provider and need no staging credentials. The Juntos Se Faz staging adapter is credential-ready and covered by unit/integration tests with mocked `fetch`; live staging verification requires a real token and was not part of the automated suite. Staging operations are simulated and not persisted by the gateway, and simulated PIX codes cannot transfer real money.

The Orders module does not import or depend on any payment gateway or provider; payments reference orders by ObjectId and are a separate collection/module.

## API documentation

- `GET /api/openapi.json` serves the OpenAPI 3.0.3 document from `src/docs/openapi.ts`.
- `GET /api/docs/` serves Swagger UI backed by the same document.
- Every implemented endpoint documents parameters, request bodies (where applicable), response schemas and relevant status codes (`200`/`201`/`400`/`404`/`409`/`500`/`502`/`503`/`504`). Payment schemas document `providerEnvironment`, `simulated`, nullable PIX `instructions`, `provider` values including legacy `manual`, and the server-selected provider behavior.

## Seed data

`src/modules/products/product.seed.ts` defines six digital products with complete fields and positive integer cent prices. `seedProducts()` uses `updateOne(..., { $setOnInsert: product }, { upsert: true })` keyed by the unique `slug`, so reruns insert nothing and leave existing documents untouched. `npm run seed` reports inserted/skipped counts.

## Testing strategy

### Frontend

- Vitest + Testing Library + jsdom, configured in `client/vitest.config.ts` with setup in `src/test/setup.ts` (jest-dom matchers, cleanup, global unstubbing).
- `src/test/http.ts` provides `MockApi`, a typed `fetch` stub that records method/URL/JSON body and serves `apiSuccess`/`apiFailure` envelopes; `src/test/fixtures.ts` provides typed product/order/payment fixtures.
- Page tests render the real router (`renderApp`) or a single page (`renderPage`) with mocked API responses:
  - `StorefrontPage.test.tsx` — loading, catalog cards and detail links, empty state with refresh, network error and retry.
  - `ProductDetailPage.test.tsx` — details, checkout link, unavailable products (404/invalid ID) and network retry.
  - `CheckoutPage.test.tsx` — client validation with no POST on invalid input, exact order payload with no pricing fields, duplicate-submit guard, order failure preserving context, payment failure preserving the API order and retrying only payment, safe provider failure messages, navigation to status page using API-returned totals and no PII shown.
  - `OrderStatusPage.test.tsx` — all six payment statuses, not-started state, earlier attempts, customer-field omission, payment-details failure keeping order visible, missing order, network retry and refresh, staging/mock provider labels and notices, simulated PIX instructions, missing PIX fallback, terminal payments without PIX, simulated approval wording and legacy manual serialization.
  - `apiClient.test.ts` — base URL/envelope handling, error mapping and network/malformed responses.

### Backend

- Vitest + Supertest run integration tests against the real Express app and an isolated local MongoDB database (`pixelmarket_test` by default).
- `tests/setup.ts` connects once, refuses to run unless `NODE_ENV === "test"` and the database name ends with `_test`, initializes collections/indexes, clears collections before each test and drops the test database on teardown.
- Response DTOs are parsed with strict Zod schemas in tests to catch accidental extra fields or contract drift.
- Coverage includes health/readiness (including disconnected `503`), OpenAPI/Swagger routes, CORS allow/deny behavior, malformed JSON/unknown routes, product listing and visibility, invalid/missing IDs, order creation and server-side pricing, rejected client financial/status fields, invalid customer data, nonexistent/inactive products, public order PII redaction, payment creation/duplicate handling, payment listing by order, public approval attempts, trusted transition rules and index definitions.
- `tests/payment-provider.test.ts` verifies the normalized provider contract and error type.
- `tests/mock-payment-provider.test.ts` verifies local mock behavior, mandatory pending status, non-payable placeholder PIX data and factory selection/token requirements.
- `tests/juntos-se-faz-payment-provider.test.ts` mocks `fetch` to verify URL/method, Bearer header, documented PIX payload, decimal amount conversion, reference/currency, absence of status/customer fields, status mapping, unknown-status fail-closed handling, malformed/invalid JSON responses, PIX handling, timeouts, network failures, non-2xx error mapping and absence of token/raw-body leakage.
- `tests/payment-gateway.test.ts` mocks `fetch` or injects fake `PaymentProvider` implementations to verify transaction ID and PIX persistence, DTO/API serialization, valid status transitions (including pending -> processing -> approved/rejected), provider failure after internal creation marking payments failed, safe error mapping, unknown-status fail-closed handling, forced non-payable instructions, duplicate transaction conflicts, duplicate-payment provider short-circuiting and retry after failure.
- `tests/env.test.ts` verifies environment defaults, timeout bounds and startup failure when `juntos-se-faz` lacks a token. All tests run with `PAYMENT_PROVIDER=mock` and never call the real staging gateway.

## Tooling decisions

- Root `package.json` keeps shared dev tooling (TypeScript `6.0.3`, ESLint 10, `typescript-eslint` 8.79, `concurrently`) and delegates `test` to both workspaces (client first, then server).
- Client adds `react-router-dom` for routing and dev-only test tooling (`vitest`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `@testing-library/dom`, `jsdom`). Tests are separate from production builds; `npm run build` still runs `tsc -b && vite build` (note tests are included in the `tsc -b` type-check, not in the Vite bundle because they are not imported from the entry point).
- Server adds only justified runtime dependencies (`swagger-ui-express`, `cors`) and dev dependencies (`vitest`, `supertest`, `@types/supertest`, `@types/swagger-ui-express`, `@types/cors`).
- Server `tsconfig.json` is a no-emit config covering `src`, `tests` and `vitest.config.ts`; `tsconfig.build.json` compiles only `src` to `dist/` with source maps so tests never ship in production builds.
- Shared root ESLint flat config with type-aware rules applies to server and client source/tests; `any`, `@ts-ignore`, `@ts-expect-error` and `eslint-disable` are not used.
- Environment handling continues to use `dotenv` + Zod; `.env` files remain ignored and only `.env.example` is committed.

## Out of scope for Stage 4

- Real money movement, production gateway credentials and real PIX settlement
- Webhook handling, automatic provider polling, public endpoints or UI controls to approve, reject or otherwise change payment status
- Silent fallback to the mock provider when the configured gateway fails
- Shopping cart, multi-product orders, customer accounts or authentication
- Admin product/catalog management, deployment configuration, rate limiting and observability beyond basic logs/health endpoints

## AI usage

Stage 4 code, tests and documentation were produced with AI assistance (an OpenCode coding agent) under the developer's direction. The assistant read the official Juntos Se Faz gateway documentation, implemented the provider abstraction, adapters, service flow, frontend presentation, tests and documentation, and ran local checks. The developer remains responsible for reviewing and validating all changes; no real staging credentials were available to the assistant, so live staging behavior was not exercised. See the README AI usage section for the summary.
