# Explore: Mercury iter 4 — dashboard-crm scope

## Summary

Of the 8 phases in iter 4 (Fase 0-7), **only Fase 6 (dashboard-crm UI section)** touches `dashboard-crm`
(per §3.7, deliverables at L326-331). All other phases are upstream dependencies in Mercury,
crm-laravel, Hermes, or WordPress. The dashboard-crm work is a read-only REST consumer of two new
Mercury endpoints (`GET /api/v1/bot/sessions` + `GET /api/v1/bot/kpis`) that aggregate over the new
`bot_sessions` table added to crm-laravel. WebSocket is NOT involved on dashboard-crm side (chat
transport is WP↔Mercury, not dashboard).

## Phase-by-phase dashboard-crm impact

| Phase | Touches dashboard-crm? | What it does in dashboard-crm | Files affected | Depends on |
|-------|------------------------|-------------------------------|----------------|------------|
| **0** memory-taxonomy (design) | ⏭️ no | None — design doc in `Mercury/docs/design/` | — | — |
| **1** tenant-provisioning (runbook + stub) | ⏭️ no | None — Mercury-only | — | — |
| **2** setter 1C+1D (chat + build-offers) | ⏭️ no | None — Mercury backend + crm-laravel schema + Hermes profiles (per §3.3 L266-269) | — | — |
| **3** setter 1A+1B (WP mu-plugin + intake) | ⏭️ no | None — WP PHP + Mercury intake endpoint (§3.4 L280-285) | — | — |
| **4** sst-support-agent | ⏭️ no | None — Hermes profile + Mercury kb_router + crm-laravel extension (§3.5) | — | — |
| **5** memory-taxonomy (implementation) | ⏭️ no | None — Mercury middleware + crm-laravel column + Qdrant (§3.6) | — | — |
| **6** dashboard-crm UI section | ✅ **YES — primary scope** | New `/bot-sessions` page + sub-nav layout + KPIs + filters + transcript view + new Mercury API client (§3.7 L322-336) | `src/App.tsx`, `src/api/mercuryApi.ts`, `src/api/types.ts`, `src/config/roles.ts`, `src/components/layout/Sidebar.tsx`, new `src/pages/bot-sessions/*`, new `src/components/Bot*`, new `src/hooks/useBot*`, `.env` | Mercury Phases 2+5 endpoints live, crm-laravel Phase 2 `bot_sessions` table live |
| **7** marketing-agent-completion | ⏭️ no | None — Hermes config + Mercury marketing_router (§3.8 L345-350) | — | — |

**Net for dashboard-crm: 1 of 8 phases, ~8 dev-days, 0 lines of cross-repo coupling.**

## New components / pages / hooks needed (Phase 6 only)

### Pages
- `src/pages/bot-sessions/BotSessionsLayout.tsx` — sub-nav + Outlet + `useBackendHealth` overlay (mirror of parked `ERPLayout.tsx` pattern, NOT a copy of it; the `SUB_NAV` array is hardcoded to ERP there, so we must re-author for bot domain).
- `src/pages/bot-sessions/BotSessionsPage.tsx` — list page (default route `/bot-sessions`).
- `src/pages/bot-sessions/BotSessionDetailPage.tsx` — session detail at `/bot-sessions/:id`.

### Components
- `src/components/BotSessionCard.tsx` — one row in list (brand, tenant, status, source, started_at, message_count, current_stage).
- `src/components/BotKPIs.tsx` — 4-6 KPI tiles (conversion rate, drop-off rate, avg time-to-qualify, offer acceptance rate, escalation rate). Uses `recharts` (already in `package.json`).
- `src/components/BotSessionFilters.tsx` — brand, tenant, status, source (bot/human), fecha_desde/fecha_hasta. Could leverage existing `FilterChip` UX from CRM (see `src/pages/CRMPage.tsx` patterns).
- `src/components/BotSessionTimeline.tsx` — message-by-message transcript view; must handle "purged by PII retention" state (AC-iter4.09, 60d cleanup).
- `src/components/BotSessionFactsPanel.tsx` — structured facts (`bot_fact_type` + `bot_confidence` + `bot_source_profile`) per AC-iter4.05.
- `src/components/BotFunnelChart.tsx` — recharts funnel visualization (qualify stages: industry → size → pain → urgency → budget).

### Hooks
- `src/hooks/useBotSessions.ts` — wraps `useQuery(['bot-sessions', filters])`, calls `GET /api/v1/bot/sessions?brand=&tenant=&status=&source=&from=&to=&page=&per_page=`.
- `src/hooks/useBotKPIs.ts` — wraps `useQuery(['bot-kpis', filters])`, calls `GET /api/v1/bot/kpis?brand=&tenant=&from=&to=`.
- `src/hooks/useBotSessionDetail.ts` — wraps `useQuery(['bot-session', id])`, calls `GET /api/v1/bot/sessions/:id`.

### API layer
- `src/api/mercuryApi.ts` — NEW axios instance pointing to Mercury gateway. **Cannot reuse `crmApi`**: base URL is `http://localhost:8001/api/v1` (crm-laravel) per `src/api/crmApi.ts:24`. New env var needed: `VITE_MERCURY_API_BASE_URL` (default to `http://localhost:8002/api/v1` or whatever Mercury listens on — **open question #1**).
- Reuse `Authorization: Bearer ${localStorage.auth_token}` interceptor pattern (Mercury must accept the same Sanctum tokens issued by crm-laravel per §6.4 L607: `GET /api/v1/bot/sessions | dashboard-crm | Mercurio | HTTPS | User JWT`).
- Reuse 401 → clear + redirect interceptor (Mercury returns 401 on invalid token).
- `src/api/types.ts` — extend with `BotSession`, `BotSessionStatus`, `BotSessionSource`, `BotKPIs`, `BotFact`, `BotFactType`, `BotOfferEvent`, `BotFunnelStage`. (Per `git show main:src/api/types.ts` is feasible — types file is co-located with `crmApi.ts`; current pattern adds types to the same file.)

### Routing + roles
- `src/App.tsx` — add nested route `path="/bot-sessions" element={<BotSessionsLayout />}` with index/detail children.
- `src/config/roles.ts` — add `MODULES.BOT_SESSIONS = 'bot-sessions'` with `read` action. Per §1.4 HU-iter4.HU05 the user is the "operador (dueño del sistema)" — suggest gating to `super_admin` + `admin` (mirror `MODULES.ERP_REPORTES`).
- `src/components/layout/Sidebar.tsx` — add entry under a new group "Bot" (or "CRM" group), gated by `canAccessModule(MODULES.BOT_SESSIONS)`. Add new icon + label mapping.

### Tests
- vitest + @testing-library/react + jsdom are already installed on `feat/erp-phase-3-reportes` per user context (244 tests pass on working tree) but **NOT in `main`'s `package.json`** — main only has 5 deps in `devDependencies`, no vitest. Phase 6 must either: (a) start from clean main and re-install vitest, or (b) cherry-pick the vitest infra from feat branch. **Open question #8**.
- Tests needed for: BotSessionsPage filter state, BotSessionCard render, BotKPIs aggregation display, BotSessionTimeline purged-state, useBotSessions react-query hook mock.

## Data needs from other repos

### From Mercury (gateway) — primary integration, REST only
- `GET /api/v1/bot/sessions` — paginated list. Filters per §3.7 L330: brand, tenant, status, source, fecha. Auth: User JWT (per §6.4 L607).
- `GET /api/v1/bot/sessions/:id` — session detail with transcript + facts + offer events.
- `GET /api/v1/bot/kpis` — aggregate KPIs over the same filter dimensions.
- **WebSocket: NONE for dashboard-crm.** §6.4 confirms all dashboard-crm interfaces are HTTPS. Chat WebSocket is between WP widget and Mercury (§6.4 L595); dashboard is a read-only observer.

### From crm-laravel (Minerva) — schema only, not direct API
- New `bot_sessions` table (Phase 2 deliverable per §3.3 L268).
- New `bot_session_messages` table (per §7.3 L738, has 60d cleanup cron).
- `seguimiento.bot_fact_type` + `seguimiento.bot_confidence` + `seguimiento.bot_source_profile` columns (per §3.6 L314 + §4 L368).
- `personas` table (migration script from legacy `contacto`, per R-iter4.R08 L38 and §4 L367).
- `detalle_oportunidad.tipo_oferta` column (per §3.4 L301 and §4 L370).
- All of these are **read via Mercury proxy** — dashboard-crm does NOT call crm-laravel directly for bot data.

### From hermes-agent — config only, zero data shapes needed
- 5 profiles (marketing-sailus, setter-tis, setter-safe-health, setter-alejandro, sst-support-safe-health) per §2.1 D-11-1 L209.
- Skills `.md` files (qualify-lead, save-fact, build-offers, etc.).
- Per R-iter4.R05 L32: hermes-agent is SOLO configuración. Dashboard-crm has zero hermes-agent coupling.

### Cross-repo payload shapes — NOT YET DEFINED
The ADD (§6.4) lists interface contracts at the URL level but does NOT specify response bodies
for `bot/sessions` or `bot/kpis`. **This is the biggest open gap** — Phase 6 cannot start specs
until Mercury has published the response schema. See Open questions #1.

## Dependency graph for dashboard-crm work

```
Mercury iter 4 timeline (other repos, NOT dashboard-crm):
  Phase 0 (design)          ──┐
  Phase 1 (runbook+stub)   ──┤
  Phase 2 (setter 1C+1D)   ──┤  ──→ Phase 5 (PII + cleanup) ──→ Phase 6 endpoints ready
  Phase 3 (WP+intake)      ──┤                              ↑
  Phase 4 (sst-support)    ──┤                              │
                              │                              │
crm-laravel:                 │                              │
  Phase 2 bot_sessions       │ ──→ Phase 5 columns ──────────┘
  Phase 5 bot_* columns      │

dashboard-crm Phase 6 CANNOT START until:
  ✓ Mercury Phase 5 ships the endpoints /api/v1/bot/sessions + /api/v1/bot/kpis
  ✓ crm-laravel Phase 2 ships bot_sessions table (so Mercury has data to read)
  ✓ crm-laravel Phase 5 ships seguimiento.bot_* columns (so detail view can render facts)
  ✓ Mercury publishes the response JSON schema (open question #1)
  ✓ Mercury base URL + auth contract confirmed (open questions #1, #2)
  ✓ UI/route placement decision: top-level /bot-sessions vs /crm/bot-sessions (open question #3)
  ✓ Multi-tenant visibility policy (open question #5)
  ✓ Role gating decision: which roles see bot-sessions (open question #7)

Dashboard-crm CAN start in parallel with Mercury Phases 2-4 IF:
  ✓ API client + types scaffolding (no live data needed)
  ✓ Mock fixtures for development (json-server or MSW)
  ✓ Component skeletons with placeholder props
  ✓ Routing wiring + role gating stubs
  This unblocks ~3 dev-days of frontend work that doesn't depend on live Mercury.
```

## Reusable assets from parked ERP work (`feat/erp-phase-3-reportes` branch — NOT YET ON main)

| Asset | Path | Reusable for Mercury iter 4? | Caveat |
|-------|------|------------------------------|--------|
| `useBackendHealth` | `src/hooks/useBackendHealth.ts` (83 LOC) | ✅ **HIGHLY reusable** | Generic hook, no ERP-specific code. Polls Mercury `/health` endpoint every 60s. Caveat: imports `checkBackend()` from `src/api/healthCheck.ts` — must confirm that probe targets the crm-laravel URL; we'd need a `useBackendHealth({ baseUrl: MERCURY_URL })` variant. |
| `ServiceUnavailable` | `src/components/ServiceUnavailable.tsx` (47 LOC) | ✅ **HIGHLY reusable** | Generic overlay, no ERP-specific code. Drop-in for "Mercury down" state on bot-sessions page. |
| `ERPLayout` pattern | `src/pages/ERPLayout.tsx` (63 LOC) | ⚠️ **Pattern only, not code** | The structure (sub-nav + Outlet + ServiceUnavailable overlay) is reusable, but the `SUB_NAV` constant (L6-13) is hardcoded to ERP items. We must **re-author** as `BotSessionsLayout` with bot-specific sub-nav (List / KPIs / maybe brand-comparison). Don't copy — re-implement with bot domain. |
| `formatCOP` | `src/utils/money.ts` (20 LOC) | ❌ **Not needed for Phase 6** | Bot sessions KPIs are not monetary (conversion %, time-to-qualify s, offer acceptance %). Only relevant if displaying handoff deal value, which is OUT of current Phase 6 spec. |
| Roles 5 ERP sub-módulos | `src/config/roles.ts` (L33-37 of feat branch) | ❌ **Not relevant** | Those are ERP modules (`ERP_CUENTAS`, `ERP_FACTURAS`, `ERP_RECURRENTES_CLIENTE`, `ERP_RECURRENTES_PROVEEDOR`, `ERP_REPORTES`). Mercury iter 4 needs a NEW `MODULES.BOT_SESSIONS = 'bot-sessions'` not present in either branch. |
| `vitest + RTL + jsdom` | `package.json` devDependencies | ⚠️ **Required but on parked branch only** | Per user context, vitest is installed on `feat/erp-phase-3-reportes` (244 tests pass) but NOT in `main`'s `package.json`. Phase 6 should add it as the first task. |

**CRITICAL caveat (per obs #1719 deployment policy)**: All parked ERP work lives on `feat/erp-*` branches
that are LOCAL-ONLY with no upstream. Cherry-picking `useBackendHealth.ts` and `ServiceUnavailable.tsx`
into a new branch from `main` is safe (they're generic, no ERP coupling) but **must be confirmed with
the user** before doing so (see Open questions #8).

## Effort estimate (dashboard-crm only, Phase 6)

| Task | Dev-days |
|------|----------|
| Add vitest + RTL + jsdom to `package.json` (mirroring feat/erp-phase-3-reportes) | 0.5 |
| Add `MODULES.BOT_SESSIONS` to `roles.ts` + role assignment + Sidebar entry | 0.5 |
| Wire `src/App.tsx` route (top-level + nested layout) | 0.25 |
| Create `src/api/mercuryApi.ts` (axios + interceptors + 401 handler) | 0.5 |
| Extend `src/api/types.ts` with `BotSession`, `BotKPIs`, `BotFact`, etc. | 0.5 |
| `BotSessionsLayout` (sub-nav + Outlet + Mercury health overlay) | 0.5 |
| `BotSessionsPage` (list + filters + pagination) | 1.0 |
| `BotSessionCard` component | 0.5 |
| `BotSessionFilters` component | 0.5 |
| `BotSessionDetailPage` + `BotSessionTimeline` + `BotSessionFactsPanel` | 1.5 |
| `BotKPIs` component (4-6 tiles) | 0.5 |
| `BotFunnelChart` (recharts) | 0.5 |
| `useBotSessions` + `useBotKPIs` + `useBotSessionDetail` hooks | 0.5 |
| Tests (vitest + RTL): ~12 test files, components + hooks + integration | 1.5 |
| Buffer (spec ambiguity, Mercury contract changes, PII redaction UX) | 1.0 |
| **Total** | **~9 dev-days** |

**Phasing for the dashboard-crm SDD**:
- **Day 1**: vitest install + roles + sidebar + route + types scaffold.
- **Day 2-3**: API client + hooks + BotSessionsLayout + BotKPIs component (can mock with json-server).
- **Day 4-5**: BotSessionsPage + filters + BotSessionCard.
- **Day 6-7**: BotSessionDetailPage + Timeline + FactsPanel + FunnelChart.
- **Day 8**: Tests (12 files).
- **Day 9**: Buffer + docs.

## Open questions for the user

1. **Mercury API response schema for `bot/sessions` and `bot/kpis`** is undefined in the ADD (§3.7
   mentions the URLs but no JSON shape). Need: pagination (cursor vs offset vs per_page), filter
   param naming (snake_case vs camelCase), KPI field names, transcript gating signal (how does
   the UI know a session's transcript was purged vs available), and the `source` field semantics
   (bot vs human at session level? per-message? per-brand?). Phase 6 cannot write specs without this.
2. **Mercury base URL + auth contract** — Is Mercury on the same domain as crm-laravel (just different path), or a different host/port? Does Mercury accept the Sanctum token issued by crm-laravel (`auth_token` from localStorage), or does it issue its own JWT? Per §6.4 L607 the auth is "User JWT" — but is that the SAME JWT?
3. **IA placement** — §3.7 says "Sección nueva en dashboard-crm" but doesn't specify top-level (`/bot-sessions`) vs nested under CRM (`/crm/bot-sessions`). UX decision needed; affects Sidebar grouping and whether to create a new `BotSessionsLayout` or extend `CRMLayout`.
4. **Realtime updates** — Is 60s polling acceptable for the dashboard, or do operators need live push when a new bot session starts mid-shift? The ADD says REST only, but operators watching the funnel might want WebSocket. Open question; UX-driven.
5. **Multi-tenant visibility** — Per R-iter4.R03 everything is partitioned by tenant. Does a dashboard-crm operator see ALL tenants' bot sessions (admin view), or only their assigned tenant's sessions? Affects the query filter contract with Mercury.
6. **Transcript retention UX** — AC-iter4.09 says PII is purged at 60d. How should dashboard-crm render a purged session — empty transcript with a "PII purged" badge, or hide the session entirely after 60d? Affects `BotSessionTimeline` design.
7. **Role gating for `MODULES.BOT_SESSIONS`** — Which roles get `read`? Suggest `super_admin` + `admin` (mirror `ERP_REPORTES`). Does `comercial` need access (they're the human handoff target per §1.4 HU-iter4.HU04)? Need RBAC decision.
8. **Reuse vs re-install of parked vitest + RTL + jsdom** — Per obs #1719, the parked ERP branch has vitest installed. Should Phase 6 cherry-pick the test infra files (`vitest.config.ts`, `src/test/setup.ts`, `@testing-library` deps) from `feat/erp-phase-3-reportes` into a fresh branch from `main`? Or start fresh? Safer option is to start fresh from main (no typecheck errors) and add vitest as a Phase 6 task 1.
9. **API key strategy** — §7.3 L756 shows the VPS container layout but doesn't clarify: should `mercuryApi.ts` read a separate env var (`VITE_MERCURY_API_BASE_URL`) or piggyback on the existing `VITE_API_BASE_URL` with a path prefix? Affects `.env` + `.env.example`.
10. **Spec ambiguity: `source (humano vs bot)` filter** — Per AC-iter4.19. Does this mean the entire session was bot-initiated (setter profile) vs human-initiated (operador manual chat)? Or does it mean per-message source? Need Mercury's data model to answer.

## Recommended change name for dashboard-crm

**`mercury-iter4-bot-sessions-ui`** — matches the convention in §10.2 of the ADD
(`dashboard-crm-iter4-bot-section`) but with a more descriptive slug. Branch:
`feat/mercury-iter4-bot-sessions`. Module-by-module deployment per obs #1719.

## Next phase

→ **sdd-propose** (will use this exploration as input). The proposal will:
1. Pin down Mercury API contract (resolve open question #1 — needs `crm-laravel` + `Mercury` repos to publish JSON schemas in their own sdd-propose first).
2. Confirm IA placement + role gating (open questions #3, #7).

---

## Update — 2026-08-31 (post-implementation, updated 2026-09-01)

Implementation completed under SDD workflow. Decisions resolved:

- **Endpoints** (corrected from the stale `/api/v1/bot/*` paths above): Mercury iter 4 extends `routers/agents_sessions.py` per OQ-1 lock. Real endpoints are `GET /api/v1/agents/sessions[/{key}[/messages]]` + `GET /api/v1/agents/kpis`. No `bot_router.py` was created. See `Mercury/docs/design/ADD-PLATFORM-001-ITER-4-multi-agent-saas.md` §13.3.
- **IA placement (Q1) — UPDATED**: **Top-level `/bot-sessions`** (user feedback flipped the original nested decision after local dev review — section was too hidden behind a CRM tab). The folder stays `src/pages/bot-sessions/`; routes are top-level in `App.tsx`. `Sidebar.tsx` shows "Bot Sessions" as a regular entry in the CRM group (below Seguimientos, gated by `canAccessModule(MODULES.BOT_SESSIONS)`).
- **Realtime (Q2)**: 60s polling mirrors `useDashboard.ts` `refetchInterval: 60_000`. No WebSocket.
- **Multi-tenant + role gating (Q3)**: Per-tenant only. `super_admin` + `admin` → assigned tenant (H-7). `comercial` → only `comercial_asignado_id = current_user_id` (server-enforced). No new `bot_admin` role. Cross-tenant super-admin deferred to ITER-5.
- **Transcript UX (Q4)**: Badge "PII purged" + locked Timeline. Sessions with `purged_at !== null` render red Badge in `BotSessionCard.tags` + red border + locked `<BotSessionTimeline locked />` with "Transcript purged at {purged_at}" text. Never 404/500.
- **4 locked KPIs**: `conversion_form_to_qualified_pct`, `median_time_to_qualify_min`, `offer_acceptance_pct`, `escalation_rate_pct` (verified from `Mercury/fastapi-backend/routers/agents_sessions.py:1045-1048`).
- **vitest**: cherry-picked from `feat/erp-phase-3-reportes` (deps + scripts + `src/test-setup.ts` + `vite.config.ts` extension). Decision #8 closed.

**Delivery**: single-pr with maintainer-approved `size:exception` (forecast ~1,265 LOC exceeded the 800-line budget by ~465 LOC; user explicit approval 2026-08-31).

**Post-merge follow-ups**:
- `chore/typing-cleanup` branch: 29 pre-existing tsc errors fixed + 14 calendar tests reactivated (29f2647).
- Routing flip commit (3175d80): `App.tsx` and `Sidebar.tsx` + `CRMLayout.tsx` cleaned back to pre-bot-sessions (no Bot Sessions sub-nav link).
- `.env.dev`: Mercury URL = `http://localhost:8000/api/v1` (matches Mercurio docker stack host port in this dev environment).

**SDD artifacts** (now in the repo, all in `openspec/`):
- `openspec/changes/mercury-iter4-bot-sessions/proposal.md`
- `openspec/changes/mercury-iter4-bot-sessions/spec.md` → consolidated to `openspec/specs/bot-sessions-dashboard/spec.md`
- `openspec/changes/mercury-iter4-bot-sessions/design.md`
- `openspec/changes/mercury-iter4-bot-sessions/tasks.md`
- `openspec/changes/mercury-iter4-bot-sessions/apply-progress.md`
- `openspec/changes/mercury-iter4-bot-sessions/verify-report.md`
3. Produce the proposal/spec/design/tasks docs with mock fixtures so dev can start in parallel with Mercury Phases 2-5.
