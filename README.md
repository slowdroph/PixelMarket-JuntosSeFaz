# PixelMarket

PixelMarket is a digital products e-commerce application built as a Full Stack technical assessment. The repository is an npm workspaces monorepo with two independent applications: a React frontend in `client/` and an Express API in `server/`.

> **Current milestone: Stage 1 — Project foundation.** The workspace, tooling, environment handling and a single health-check endpoint are in place. Business features are intentionally not implemented yet.

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS (Vite plugin) |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB with Mongoose (configured for upcoming stages, not connected yet) |
| Validation | Zod |
| Linting | ESLint (flat config, type-aware TypeScript rules) |
| Package manager | npm workspaces |

## Project structure

```text
pixelmarket/
├── client/                  # Frontend application (Vite + React + Tailwind CSS)
│   ├── public/              # Static assets
│   ├── src/                 # Application source
│   ├── .env.example         # Public browser configuration example
│   ├── index.html
│   ├── tsconfig*.json
│   └── vite.config.ts
├── server/                  # Backend application (Express + TypeScript)
│   ├── src/
│   │   ├── config/env.ts    # Environment loading and validation
│   │   ├── app.ts           # Express app and health route
│   │   └── index.ts         # Server entry point
│   ├── .env.example         # Server configuration example
│   └── tsconfig.json
├── docs/
│   └── architecture.md      # Architecture and tooling decisions
├── eslint.config.mjs        # Shared ESLint configuration
├── package.json             # Workspace scripts and shared tooling
└── README.md
```

## Requirements

- Node.js `>=22.12.0`
- npm (tested with npm 11)
- A MongoDB instance is **not** required for Stage 1. A local MongoDB or MongoDB Atlas connection string will be needed once database integration starts.

## Getting started

Run the following commands from the repository root.

```bash
npm install
cp server/.env.example server/.env
cp client/.env.example client/.env
npm run dev
```

On Windows PowerShell, copy the environment files with:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

`npm run dev` starts both applications:

| Application | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| API health check | http://localhost:5000/api/health |

The environment examples contain local-only values and no real credentials.

## Available scripts

Run these from the repository root:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the frontend and backend in watch mode |
| `npm run build` | Type-check and build the frontend, then compile the backend |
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

## Health check

With the backend running:

```bash
curl http://localhost:5000/api/health
```

```json
{
  "status": "ok",
  "service": "pixelmarket-api",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

In PowerShell, use `Invoke-RestMethod http://localhost:5000/api/health`.

## Stage 1 scope

Included:

- npm workspaces, shared linting, TypeScript configuration and environment handling
- Tailwind CSS through the official Vite plugin
- A starter frontend screen that confirms the development environment is working
- An Express API with `GET /api/health`

Deliberately not included yet:

- Database models or an active MongoDB connection
- Domain API endpoints or business logic
- Storefront pages, cart, checkout or payment integration
- Authentication
- Global state libraries

See [docs/architecture.md](docs/architecture.md) for the architecture and configuration decisions.
