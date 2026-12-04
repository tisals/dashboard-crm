# Proposal: Mercury iter 4 — Bot Sessions dashboard section

## Intent

Operators have zero visibility into Mercury setter bot activity across the 3 seed tenants. Conversations, qualified leads, escalations live in `marketing_agent_sessions` with no read surface. This delivers Fase 6 (`Mercury/docs/design/ADD-PLATFORM-001-ITER-4-multi-agent-saas.md` §3.7): list + detail + 4 locked KPIs.

## Scope

### In Scope
- `/crm/bot-sessions` list + `/crm/bot-sessions/:key` detail + KPI block; `mercuryApi.ts` (Bearer+401); `VITE_MERCURY_API_BASE_URL` → `http://localhost:8002/api/v1`
- `types.ts` += `BotSession`, `BotSessionKPIs`, `BotFact`, `BotSessionStatus`
- `BotSessionCard` extends `CommonCard`; + `BotKPIs`, `BotSessionFilters`, `BotSessionTimeline`, `BotSessionFactsPanel`, `BotFunnelChart`
- Nested under existing `/crm` route group (separate routes, NOT tabs inside `CRMLayout.tsx`); share `ProtectedLayout` global guard
- `MODULES.BOT_SESSIONS` + role mapping; admin scoped per-tenant; comercial own only
- vitest+RTL+jsdom cherry-picked from `feat/erp-phase-3-reportes`
- JWT tenant isolation (H-7); "Calificadas sin asignar" sub-view

### Out of Scope
- Reassignment UI (6b); WebSocket; marketing-agent stream; ERP revive; WP widget; cross-tenant super-admin; new role

## Capabilities

### New
- `bot-sessions-dashboard`: read-only over `/api/v1/agents/sessions[/{key}[/messages]]` + `/api/v1/agents/kpis` (4 locked KPIs).

### Modified
- None.

## Approach

Read-only REST over Mercury's `agents_sessions.py:42` (no `bot_router.py` — OQ-1). Compose on `CommonCard` (extend), recharts, 3 react-query hooks. Reuse `useBackendHealth`+`ServiceUnavailable` from parked ERP. R-iter4.R02: no framer-motion, no shadcn, no vaul.

## Affected Areas

| Area | Impact |
|------|--------|
| `src/api/mercuryApi.ts` | New |
| `src/api/types.ts` | +4 types |
| `src/config/roles.ts` | +`MODULES.BOT_SESSIONS` |
| `src/App.tsx` | +2 nested routes under existing `/crm` |
| `src/pages/crm/CRMLayout.tsx` | +1 sub-nav link "Bot Sessions" |
| `src/pages/bot-sessions/*` | New (3 pages: Index, Detail, [no separate Layout]) |
| `src/components/Bot*` (×6) | New |
| `src/hooks/useBot*` (×3) | New |
| `package.json`+`vite.config.ts`+`test-setup.ts` | +vitest |

## Risks

| Risk | L | Mitigation |
|------|---|------------|
| Mercury schema drift | M | Pin in sdd-spec; fetch-mock |
| 60d PII purge → ghost rows | M | "PII purged" badge + locked Timeline |
| JWT mismatch crm-laravel vs Mercury | L | Reuse `auth_token` per OQ-1 |
| ~9 dev-days too big | M | work-unit-commits <800 LOC |
| vitest cherry-pick conflict | L | Pure devDeps + typecheck |

## Rollback Plan

Revert single PR: removes routes, Sidebar, `MODULES.BOT_SESSIONS`, `mercuryApi.ts`, `Bot*`, vitest devDeps. No DB revert. If live: blank route + Sidebar hidden.

## Dependencies

- Mercury `agents_sessions.py:42` live (ADD §13.3)
- crm-laravel `bot_*` cols + `personas` REST (non-blocking)
- vitest from parked `feat/erp-phase-3-reportes`

## Success Criteria

- [ ] List filtered + paginated; detail shows transcript OR "PII purged" badge (never crashes)
- [ ] KPIs show 4 locked metrics; comercial sees own only; admin sees "Calificadas sin asignar"
- [ ] `npm test` green: ≥6 component + ≥3 hook tests
- [ ] Single PR, commits <800 LOC; R-iter4.R02: zero new vendors

## Commit Strategy (work-unit-commits)

1. `chore: vitest` → 2. `feat(roles+sidebar)` → 3. `feat(api)` → 4. `feat(hooks)` → 5. `feat(pages)` → 6. `feat: Card+Filters+Timeline` → 7. `feat: KPIs+Funnel` → 8. `test` → 9. `docs`

---

## Proposal question round

Surface to the user one question at a time. Product/PRD questions, NOT harness mechanics.

### Q1 — IA placement (top-level vs nested)
**Decision (user 2026-08-31)**: **Nested under `/crm/bot-sessions`** — kept alongside other CRM observability. Auth via global `ProtectedLayout`; no entry in Sidebar (CRM group already there). Folder stays `src/pages/bot-sessions/`; route is nested under existing `/crm` route group. NO new `BotSessionsLayout.tsx` — pages render under shared global layout with the CRM visual chrome.
**Tradeoff dropped**: separate Sidebar group "Bot" (cleaner admin entry) deferred — admin reaches bot-sessions via CRM → Bot Sessions nav link added inside CRM landing zone.

### Q2 — Realtime vs polling for KPIs
**Decision (user 2026-08-31)**: **60s polling** (mirror `useDashboard.ts` `refetchInterval: 60_000`). Mercury's WebSocket is widget↔chat (R-iter4.R10), not dashboard-facing. Live push deferred to ITER-5+ if needed.
**Tradeoff dropped**: live push via Mercury→dashboard WS gateway (vendor-new infra, would violate R-iter4.R02).

### Q3 — Multi-tenant visibility + role gating (Q5+Q7 combined)
**Decision (user 2026-08-31)**: **Per-tenant only**. super_admin + admin see only their assigned tenant (single-tenant JWT per AC-iter4.08 + H-7). Comercial sees only sessions where `comercial_asignado_id = current_user_id` (server-enforced). No new `bot_admin` role. Cross-tenant super-admin view deferred to ITER-5 (needs separate admin key + tenant-filter bypass, currently breaks H-7).

### Q4 — Transcript retention UX (60d purge, AC-iter4.09)
**Decision (user 2026-08-31)**: **Badge "PII purged" + locked Timeline**. Sessions with `purged_at IS NOT NULL` OR `last_message_at > 60d` render as row with a red Badge in `BotSessionCard.tags`; detail page shows the badge prominently and renders `<BotSessionTimeline messages={[]} locked />` with a "Transcript purged at {purged_at}" message. Matches Mercury's `{messages: [], purged: true, purged_at: <ts>}` response (never 404/500).

All Q1-Q4 answered and locked. Optional second round candidates: (a) admin reassignment UX for "Calificadas sin asignar" view, (b) BotFunnelChart visual density (recharts vs sparkline), (c) bot_closed_without_comercial_count as a 5th KPI tile vs separate admin alert. Proceeding to sdd-spec unless user requests second round.