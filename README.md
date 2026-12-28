<div align="center">

# iconfigly-web

**Next.js 16 web console for the iconfigly self-hosted developer control plane.**

[![Release](https://img.shields.io/badge/release-v4.0.2-A7F175?style=flat-square&labelColor=0e1318)](https://github.com/PathumSandeepa/iconfigly-web/releases)
[![Next.js](https://img.shields.io/badge/Next.js-16.4-000000?style=flat-square&logo=next.js&logoColor=white&labelColor=0e1318)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logo=react&logoColor=black&labelColor=0e1318)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white&labelColor=0e1318)](https://www.typescriptlang.org/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?style=flat-square&logo=playwright&logoColor=white&labelColor=0e1318)](https://playwright.dev/)
[![License: MIT](https://img.shields.io/badge/license-MIT-white?style=flat-square&labelColor=0e1318)](https://opensource.org/licenses/MIT)

[Live Docs](https://pathumsandeepa.github.io/iconfigly-docs/) | [Backend API](https://github.com/PathumSandeepa/iconfigly-api) | [Local Stack](https://github.com/PathumSandeepa/iconfigly-infra) | [Releases](https://github.com/PathumSandeepa/iconfigly-web/releases)

</div>

---

## Overview

`iconfigly-web` is the administrative control-plane console for **iconfigly**. Built with the Next.js 16 App Router, React 19, Tailwind CSS v4, and TanStack Query v5, it delivers single-pane service topology, versioned configuration management, blast-radius change approvals, OpenBao secret rotation and ephemeral credential modals, live rollout progress tracking, and a same-origin BFF proxy to `iconfigly-api`.

---

## Key Features

- **Same-Origin BFF Proxy (`/api/v1/[...path]`)**: Forwards requests, session cookies, CSRF headers, and `304`/`204` responses to `iconfigly-api` over the internal Docker network with zero CORS friction.
- **Service Catalog & Dependency Graph**: Manage projects, `DEV` / `QA` / `UAT` / `PROD` environments, shared resources, and interactive service dependency graphs.
- **Change Safety & Multi-Approver Workflows**: Create, diff, impact-score, approve, and apply Change Requests (`changes` feature module) with separation-of-duties checks.
- **OpenBao Secrets, Dynamic Leases & Break-Glass**: Verify and rotate `openbao://` secret references, issue copy-once ephemeral PostgreSQL credentials with live TTL countdowns, and review emergency break-glass sessions (`secretrefs` & `access` modules).
- **Live Fleet Telemetry & Rollout Convergence**: 5-second auto-refreshing `RolloutProgressBar`, `FleetInstanceTable`, dashboard fleet health summary, and an interactive 4-tab `SdkQuickStartDrawer` (CLI, Node.js, Go, Java 21 / Spring Boot).
- **Notifications & Rules**: In-app notification inbox and outbound notification rule builder (`notifications` module).
- **Immutable Audit Ledger**: Paginated SHA-256 hash-chained event viewer with on-demand ledger integrity verification.
- **Dual Theme & Responsive UI**: Accessible dark/light theme toggle backed by Tailwind CSS v4 tokens.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Framework | Next.js `16.4.5` (App Router, Turbopack) |
| UI & Styling | React `19.3.0`, Tailwind CSS `v4`, `class-variance-authority`, `lucide-react` |
| Data Fetching | TanStack React Query `v5` |
| Language | TypeScript `5` |
| Testing | Playwright `1.65` (end-to-end browser specs) |

---

## Project Structure

```text
src/
├── app/
│   ├── (auth)/
│   │   ├── login/                                   # Control plane sign-in
│   │   └── setup/                                   # First-run organization & admin wizard
│   ├── (dashboard)/
│   │   ├── dashboard/                               # Overview & fleet health summary
│   │   ├── audit/                                   # SHA-256 audit ledger & verifier
│   │   ├── notifications/                           # Inbox & notification rules
│   │   ├── projects/[projectId]/
│   │   │   ├── access/                              # RBAC bindings & temporary/break-glass requests
│   │   │   ├── changes/                             # Change requests, new, detail & live rollouts
│   │   │   ├── configs/                             # Versioned config items & env comparison
│   │   │   ├── environments/                        # DEV / QA / UAT / PROD tier management
│   │   │   ├── graph/                               # Interactive dependency topology
│   │   │   ├── resources/                           # Shared resources catalog & detail
│   │   │   └── services/                            # Service catalog, context, fleet & SDK drawer
│   │   ├── settings/
│   │   │   ├── integrations/                        # OpenBao & integration health
│   │   │   └── tokens/                              # Personal Access Tokens (PAT)
│   │   ├── teams/                                   # Team directory & membership rosters
│   │   └── users/                                   # User directory & role management
│   └── api/v1/[...path]/                            # Same-origin BFF proxy to iconfigly-api
├── components/                                      # Layout shell, Navbar, Sidebar, ThemeToggle, UI
└── features/                                        # access, changes, configs, notifications, secretrefs, telemetry
e2e/                                                 # Playwright end-to-end test specs
```

---

## Prerequisites

- **Docker Compose** (recommended, via [`iconfigly-infra`](https://github.com/PathumSandeepa/iconfigly-infra))
- **Or locally**: Node.js `20+` (CI uses Node `26`), `npm 10+`, and a running `iconfigly-api` instance.

---

## Quick Start

### Via Docker Compose (Recommended)

From `iconfigly-infra`:

```bash
docker compose up -d
docker compose --profile tools run --rm migrate
```

Open **http://localhost:3000** in your browser.

### Run Locally

```bash
npm ci
API_URL=http://localhost:8080 npm run dev
```

---

## Scripts & Testing

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js dev server on port `3000` |
| `npm run build` | Build optimized production bundle |
| `npm run start` | Serve production build |
| `npm run lint` | Run ESLint across `src/` and `e2e/` |
| `npm run typecheck` | Run TypeScript type check (`tsc --noEmit`) |
| `npm test` | Run all Playwright E2E specs |

Run checks inside Docker:

```bash
docker exec -it iconfigly-web npx playwright test
docker exec -it iconfigly-web npm run lint
docker exec -it iconfigly-web npm run typecheck
```

---

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `API_URL` | `http://api:8080` (Docker) / `http://localhost:8080` | Upstream `iconfigly-api` base URL used by the BFF proxy |
| `NEXT_PUBLIC_APP_VERSION` | `1.0.0` | Displayed platform version |
| `PORT` | `3000` | Listening port |
| `NODE_ENV` | `development` | Runtime mode (`development`, `production`, `test`) |

---

## CLI & SDK Clients

The Service Context view includes a quick-start drawer with copy-ready snippets for these clients:

- **[`iconfigly-cli`](https://github.com/PathumSandeepa/iconfigly-cli)**: Terminal tool (`iconfigly` / `icfg`) that runs local processes with configs and OpenBao secrets injected strictly in memory (no `.env` files on disk), diffs environments, inspects service context, and launches `psql` with ephemeral credentials.
- **[`iconfigly-sdk-js`](https://github.com/PathumSandeepa/iconfigly-sdk-js)**: Zero-dependency Node.js and TypeScript SDK (`@iconfigly/sdk`) providing synchronous typed getters, conditional `ETag` polling, private `#bundle` secret storage, update/drift events, and clean shutdown deregistration.
- **[`iconfigly-sdk-go`](https://github.com/PathumSandeepa/iconfigly-sdk-go)**: Zero-dependency Go SDK using `atomic.Pointer` for lock-free reads, `If-None-Match` ETag caching, jittered heartbeats, and `Close(ctx)` deregistration.
- **[`iconfigly-sdk-ja`](https://github.com/PathumSandeepa/iconfigly-sdk-ja)**: Java 21 client and Spring Boot 3.4 starter that injects iconfigly bundles into Spring's `Environment` before bean initialization and normalizes keys for `@Value` and `@ConfigurationProperties`.

---

## Versioning & Releases

Releases follow SemVer (`v*` tags) propagated from `iconfigly-infra`. `.github/workflows/release.yml` verifies the build, publishes images to GHCR, and creates a GitHub Release.

---

## Ecosystem

| Repository | Role |
| :--- | :--- |
| [**iconfigly-web**](https://github.com/PathumSandeepa/iconfigly-web) | Next.js 16 web console (this repo) |
| [iconfigly-api](https://github.com/PathumSandeepa/iconfigly-api) | Go 1.27 modular monolith control-plane API |
| [iconfigly-infra](https://github.com/PathumSandeepa/iconfigly-infra) | Docker Compose stack, OpenBao bootstrap & release orchestration |
| [iconfigly-docs](https://github.com/PathumSandeepa/iconfigly-docs) | Marketing site, docs & engineering blueprints |
| [iconfigly-cli](https://github.com/PathumSandeepa/iconfigly-cli) | Cross-platform Go CLI (`iconfigly run` zero-disk injection) |
| [iconfigly-sdk-js](https://github.com/PathumSandeepa/iconfigly-sdk-js) | Zero-dependency Node.js / TypeScript SDK (`@iconfigly/sdk`) |
| [iconfigly-sdk-go](https://github.com/PathumSandeepa/iconfigly-sdk-go) | Zero-dependency Go SDK (`atomic.Pointer` snapshots) |
| [iconfigly-sdk-ja](https://github.com/PathumSandeepa/iconfigly-sdk-ja) | Java 21 client & Spring Boot 3.4 Starter SDK |
| [iconfigly-operator](https://github.com/PathumSandeepa/iconfigly-operator) | Kubernetes Operator for `ServiceConfigBinding` CRDs |

---

## License

MIT License.
