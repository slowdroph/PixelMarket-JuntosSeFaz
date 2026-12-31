# Architecture

## Overview

PixelMarket is a monorepo with two independently runnable applications:

- `client/` — a browser application built with React, TypeScript, Vite and Tailwind CSS.
- `server/` — a Node.js HTTP API built with Express, TypeScript, Zod and (in upcoming stages) Mongoose.

npm workspaces provide one install and one set of root commands without coupling the applications at runtime. There is no shared package between them; each application owns its dependencies, configuration, environment files and build output.

## Stage 1 baseline

```text
client/
├── public/favicon.svg
├── src/
│   ├── App.tsx             # Environment status screen
│   ├── index.css           # Tailwind CSS entry point
│   ├── main.tsx            # React bootstrap
│   └── vite-env.d.ts       # Typed public environment
├── .env.example
├── index.html
├── package.json
├── tsconfig.app.json       # Browser TypeScript config
├── tsconfig.node.json      # Vite config TypeScript config
├── tsconfig.json
└── vite.config.ts

server/
├── src/
│   ├── config/env.ts       # dotenv loading + Zod validation
│   ├── app.ts              # Express app and GET /api/health
│   └── index.ts            # HTTP listener entry point
├── .env.example
├── package.json
└── tsconfig.json
```

The backend keeps the Express `app` separate from the listener entry point. That keeps the app easy to exercise in isolation later without adding any abstraction now.

## Runtime boundaries

### Frontend

- Runs entirely in the browser; it never imports server code or reads server environment files.
- Vite exposes only variables prefixed with `VITE_` from `client/.env`. `VITE_API_URL` is therefore a public value and is typed in `src/vite-env.d.ts`.
- The starter screen displays the runtime mode and API health-check URL to confirm that Vite env loading and Tailwind styling are active.
- No state library, router or data-fetching layer is installed at this stage.

### Backend

- Runs on Node.js as an ES module (`"type": "module"`).
- `src/config/env.ts` loads `server/.env` relative to the server package, independent of the shell's working directory, then validates it with Zod. Missing or malformed required values stop startup.
- `server/.env` holds private configuration only. It is never read by Vite or sent to the browser.
- `GET /api/health` is the only endpoint. It reports process liveness, not database connectivity.
- `mongoose` is installed as part of the declared stack, but no connection is opened and no models exist yet.

### Health contract

```http
GET /api/health
```

Response `200 OK`:

```json
{
  "status": "ok",
  "service": "pixelmarket-api",
  "timestamp": "<ISO-8601 timestamp>"
}
```

## Tooling decisions

### npm workspaces

- Root `package.json` declares `client` and `server` as workspaces.
- Shared development tooling (TypeScript, ESLint and `concurrently`) lives at the root to keep versions consistent.
- Application-specific dependencies stay in each workspace's `package.json`.
- `npm run dev` uses `concurrently` to run both development servers with labelled output and stops if either exits with an error.

### TypeScript

Both applications enable `strict` plus additional safety options:

- `noUncheckedIndexedAccess`
- `exactOptionalPropertyTypes`
- `noImplicitOverride`
- `noImplicitReturns`
- `noUnusedLocals`
- `noUnusedParameters`
- `noFallthroughCasesInSwitch`
- `noUncheckedSideEffectImports`
- `forceConsistentCasingInFileNames`

The client uses `moduleResolution: "bundler"` and `noEmit` because Vite produces the bundle. The server uses `NodeNext`, emits JavaScript with source maps to `server/dist`, and requires `.js` extensions on relative imports as mandated by Node ESM.

TypeScript is pinned to the `~6.0.x` line, matching the supported peer range of `typescript-eslint` 8.x. `any` is not used anywhere in the project.

### ESLint

- One root `eslint.config.mjs` flat config applies to the entire repository.
- `@eslint/js` recommended rules and `typescript-eslint` type-aware recommended rules are shared by both applications.
- Browser globals and the React Hooks / React Refresh rules apply only to `client/src`.
- Node globals apply only to `server`.
- The root `npm run lint` command covers both workspaces and the root config. Each workspace also has its own `lint` script.

### Tailwind CSS

Tailwind CSS v4 is integrated with the official `@tailwindcss/vite` plugin. `client/src/index.css` contains only `@import "tailwindcss";`; Tailwind's automatic content detection handles the rest. No `tailwind.config.js` or PostCSS config is required with this setup.

### Environment handling

- `dotenv` loads the server's `.env` file; Zod validates and coerces values into a typed `env` object at startup.
- `.env.example` files document required variables with local-only values.
- `.gitignore` excludes `.env` and `.env.*` at every level while explicitly allowing `.env.example`.
- No credentials are committed.

## Out of scope for Stage 1

The following are deferred so the foundation stays small and reviewable:

- Connecting to MongoDB or defining schemas/models
- Additional API endpoints, controllers, services or business rules
- Frontend routes, catalog/product pages, cart or checkout UI
- Authentication and authorization
- Payment gateway integration
- Global state management
