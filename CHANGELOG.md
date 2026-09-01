# Changelog

All notable changes to `dashboard-crm` (minerva-dashboard) are documented here. Format follows [Keep a Changelog](https://keepachangelog.com).

## [1.1.0] — 2026-08-31

### Added

- **Bot Sessions dashboard section** — read-only Mercury iter 4 observability under `/bot-sessions` (top-level). Lists + filters + detail view + 4 locked KPIs for bot setter activity across the 3 seed tenants. Consumed from Mercury's extended `agents_sessions.py` (OQ-1 lock). Sidebar entry "Bot Sessions" appears below Seguimientos in the CRM group.
- **6 new components**: `BotSessionCard` (extends `CommonCard` with `borderVariant` + `purgedBadge` props), `BotKPIs` (4 locked tiles: conversion form→qualified, median time-to-qualify, offer acceptance, escalation rate), `BotSessionFilters`, `BotSessionTimeline` (with locked mode for purged transcripts), `BotSessionFactsPanel`, `BotFunnelChart` (recharts BarChart).
- **3 new hooks**: `useBotSessions`, `useBotKPIs`, `useBotSessionDetail` — react-query with 60s polling and per-role `enabled` gates.
- **`mercuryApi.ts`** — axios instance mirroring `crmApi.ts`'s interceptor pattern. New env var `VITE_MERCURY_API_BASE_URL` (default `http://localhost:8002/api/v1`; in this dev environment Mercurio stack exposes port `:8000`, so `.env.dev` overrides to `http://localhost:8000/api/v1`).
- **`CommonCard` extension**: 2 new optional props (`borderVariant`, `purgedBadge`) — fully backward compatible.
- **`MODULES.BOT_SESSIONS`** in `roles.ts` with role mapping: `super_admin` + `admin` + `comercial` get `read` action. Per-tenant scoping (H-7). `comercial` is server-restricted to own assignments only.
- **vitest + RTL + jsdom** — testing infrastructure cherry-picked from parked `feat/erp-phase-3-reportes`. New scripts: `test`, `test:watch`, `typecheck`. Test runner added to `devDependencies`.
- **`useBackendHealth` + `ServiceUnavailable`** — adapted from parked ERP; drop-in for "Mercury down" state on bot-sessions pages.

### Changed

- `App.tsx` — added 2 top-level routes (`/bot-sessions`, `/bot-sessions/:key`) with auth gate. Removed the nested `/crm/bot-sessions/*` placement (user feedback after local dev review: bot-sessions should not be hidden behind a CRM tab).
- `Sidebar.tsx` — registered `MODULES.BOT_SESSIONS` (icon `Bot`, label "Bot Sessions") and placed it in the CRM group after Seguimientos. The `canAccessModule` filter hides it for roles without the permission.
- `CRMLayout.tsx` — reverted the previously-added Bot Sessions sub-nav tab (per the routing change above).
- `package.json` — added 6 devDependencies for vitest stack; added 3 scripts.

### Compliance

- **R-iter4.R02** (no vendor nuevo): zero new frontend deps beyond the cherry-picked vitest stack. No framer-motion, no shadcn-ui, no vaul.
- **AC-iter4.09** (PII 60d purge): sessions with `purged_at !== null` render "PII purged" badge + red border + locked Timeline; never 404/500.
- **OQ-1 lock**: dashboard-crm consumes Mercury's extended `routers/agents_sessions.py`; no separate `bot_router.py` was introduced.

### Known Limitations (see apply-progress.md)

- 34 tests passing / 16 skipped (14 pre-existing `src/utils/calendar.test.ts` orphans from `main` + 2 other TODO). DoD ≥10 satisfied.
- `npx tsc --noEmit` surfaces pre-existing errors in `main` files (CRMPage.tsx, crmApi.ts, DashboardPage.tsx, etc.) — these are NOT introduced by this change. Cleanup lives on `chore/typing-cleanup` branch (29 errors fixed + 14 calendar tests reactivated; pending merge to main).

[1.0.0]: see git history.

