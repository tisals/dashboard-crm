# Design: Mercury iter 4 — Bot Sessions dashboard section

## Technical Approach

Layered read-only dashboard under nested route `/crm/bot-sessions/*` that composes on existing `CommonCard`, `SlidePanel`, `Toast`, react-query, and `recharts`. `mercuryApi.ts` mirrors `crmApi.ts:42-73` (Bearer + 401 handler) with `VITE_MERCURY_API_BASE_URL ?? http://localhost:8002/api/v1`. Three react-query hooks (`useBotSessions`, `useBotKPIs`, `useBotSessionDetail`) drive 60s polling. `CommonCard` extended with optional `borderVariant` and `purgedBadge` props; **backward compatible** with all 4 existing usages (`ContactCard`, `CotizacionEditor` consumers, etc.). Multi-tenant + role gating is server-enforced (H-7); client only narrows UI affordances. Specs: R1-R8 in `openspec/specs/bot-sessions-dashboard/spec.md`.

## Architecture Overview

```
+------------------------------------------------------------+
|  App.tsx (Routes)                                          |
|    /crm  ──►  CRMLayout + <Outlet>  (sub-nav: Dashboard |  |
|                            Oportunidades | Bot Sessions ◄─┤ NEW LINK
|                            Pipelines)                     |
|                                                            |
|  pages/bot-sessions/                                       |
|    BotSessionsIndexPage  ◄─ uses ─►  BotSessionFilters     |
|    BotSessionDetailPage  ◄─ uses ─►  BotSessionTimeline    |
|                                  ─► BotSessionFactsPanel   |
|    (both render KPI tiles via) BotKPIs                     |
|                                                            |
|  components/BotFunnelChart (recharts)                      |
|  components/BotSessionCard (extends CommonCard)            |
|                                                            |
|  hooks/useBotSessions | useBotKPIs | useBotSessionDetail   |
|    └─ 60s refetchInterval, keepPreviousData, role-gated    |
|                                                            |
|  api/mercuryApi.ts (axios + Bearer + 401)                  |
|    GET /agents/sessions[?...], /sessions/{key},            |
|    /sessions/{key}/messages, /agents/kpis                  |
+------------------------------------------------------------+
```

## Module Structure (new files)

| File | Role |
|------|------|
| `src/api/mercuryApi.ts` | Axios instance; Bearer+401; 4 endpoint fns |
| `src/hooks/useBotSessions.ts` | list query, 60s polling, filter-aware key |
| `src/hooks/useBotKPIs.ts` | KPI query, 60s polling, brand/tenant/from/to |
| `src/hooks/useBotSessionDetail.ts` | detail+messages pair; refetches on `:key` |
| `src/pages/bot-sessions/BotSessionsIndexPage.tsx` | list + KPIs + filters |
| `src/pages/bot-sessions/BotSessionDetailPage.tsx` | header + Timeline + Facts |
| `src/components/BotSessionCard.tsx` | `CommonCard` wrapper + status border + purged badge |
| `src/components/BotSessionFilters.tsx` | brand/status/source/from/to inputs |
| `src/components/BotSessionTimeline.tsx` | messages list, `locked` mode for purged |
| `src/components/BotSessionFactsPanel.tsx` | key-value facts (lead, comercial, etc.) |
| `src/components/BotKPIs.tsx` | 4-tile locked-order block |
| `src/components/BotFunnelChart.tsx` | recharts BarChart of stage counts |

Modified: `src/api/types.ts` (+4 types), `src/config/roles.ts` (+`MODULES.BOT_SESSIONS`, role perms), `src/App.tsx` (+2 nested routes), `src/pages/CRMLayout.tsx` (+1 `NavLink`), `src/components/CommonCard.tsx` (+2 optional props), `package.json`/`vite.config.ts` (vitest).

## Architecture Decisions

| # | Decision | Choice | Alternatives | Rationale |
|---|----------|--------|--------------|-----------|
| 1 | IA placement | Nest under `/crm/bot-sessions`, extend `CRMLayout.tsx` +1 Link | Top-level `/bot-sessions`; new `BotSessionsLayout.tsx` | Q1 user-locked; "Bot" group in Sidebar deferred to ITER-5 |
| 2 | Realtime | 60s `refetchInterval` polling | WebSocket; SSE | Q2 user-locked; no vendor-new infra; Mercury WS is widget↔chat |
| 3 | Multi-tenant scoping | Server-enforced; client omits `tenant_id` | Client filters by tenant_id | H-7 forbids client tenant switching; per-tenant JWT |
| 4 | Role-gated filters UI | Hide `tenant` filter for comercial; render admin-only "Calificadas sin asignar" toggle | Server-side UI for toggle | Spec R4-R5; toggle is client-side derivation |
| 5 | PII purge rendering | Red Badge in `tags` + `borderVariant="red"` on Card; Badge prominent + `<BotSessionTimeline locked />` on detail | Hide rows | Spec R2; "never 404/500" must be visible to user |
| 6 | `CommonCard` extension | Add `borderVariant?: CommonCardBorderColor` + `purgedBadge?: boolean` (both optional) | New `<BotCard>` from scratch | Backward compat with 4 existing consumers; 5 LOC delta |
| 7 | Test runner | vitest+RTL+jsdom cherry-pick from `feat/erp-phase-3-reportes` | jest+RTL; skip testing | Reuse `src/test-setup.ts` (matchMedia, ResizeObserver, TZ=UTC); no vendor-new runtime |
| 8 | Health-probe pattern | Reuse `useBackendHealth`/`ServiceUnavailable` pattern adapted to `VITE_MERCURY_API_BASE_URL/health` | Inline react-query probe | Parked assets already proven; one new `checkMercuryHealth` fn in `mercuryApi.ts` |

## Interfaces / Contracts

```ts
// src/api/types.ts (additions)
export interface BotSession {
  session_key: string
  brand: 'tis' | 'safe-health' | 'alejandro'
  tenant_id: string
  status: 'active' | 'qualified' | 'closed' | 'escalated' | 'abandoned'
  source: 'bot' | 'human'
  started_at: string; last_message_at: string
  purged_at: string | null
  oportunidad_id: number | null
  comercial_asignado_id: number | null
  message_count: number
  facts?: Record<string, unknown>
}
export interface BotSessionKPIs {
  conversion_form_to_qualified_pct: number | null
  median_time_to_qualify_min: number | null
  offer_acceptance_pct: number | null
  escalation_rate_pct: number | null
}
export interface BotFact { key: string; label: string; value: string }
export type BotSessionStatus = BotSession['status']

// mercuryApi response shapes (Mercury impl locked)
interface SessionsListRes { data: BotSession[]; total: number; page: number; per_page: number }
interface DetailRes       { session: BotSession }
interface MessagesRes     { messages: { role: 'user' | 'assistant' | 'system'; content: string; created_at: string }[]
                            purged: boolean; purged_at: string | null }
```

`mercuryApi.ts` mirrors `crmApi.ts:42-73` exactly:

```ts
const mercuryApi = axios.create({
  baseURL: import.meta.env.VITE_MERCURY_API_BASE_URL ?? 'http://localhost:8002/api/v1',
  timeout: 60000,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
})
mercuryApi.interceptors.request.use(cfg => {
  const token = localStorage.getItem('auth_token')
  if (token && cfg.headers) cfg.headers.set('Authorization', `Bearer ${token}`)
  return cfg
})
mercuryApi.interceptors.response.use(r => r, err => {
  if (err.response?.status === 401) {
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_user')
    if (window.location.pathname !== '/login') window.location.href = '/login'
  }
  return Promise.reject(err)
})
```

## Query Layer

| Hook | queryKey | refetchInterval | staleTime | placeholderData | enabled |
|------|----------|-----------------|-----------|-----------------|---------|
| `useBotSessions(filters, page)` | `['bot-sessions','list',filters,page]` | `60_000` | `30_000` | `keepPreviousData` | role in `[admin,super_admin,comercial]` AND has `MODULES.BOT_SESSIONS` |
| `useBotKPIs(filters)` | `['bot-sessions','kpis',filters]` | `60_000` | `30_000` | none | same as above |
| `useBotSessionDetail(key)` | `['bot-sessions','detail',key]` + `['bot-sessions','messages',key]` | none (on mount only) | `60_000` | none | `key` non-empty AND role gated |

All three call `axios.get(...)` then unwrap `response.data.data` (Mercury impl per contract); pass filter params via `{ params }`.

## Routing + RBAC

```tsx
// App.tsx (delta inside <Route path="/crm" element={<CRMLayout/>}>)
<Route path="bot-sessions"        element={<BotSessionsIndexPage />} />
<Route path="bot-sessions/:key"   element={<BotSessionDetailPage />} />
```

```tsx
// CRMLayout.tsx (added NavLink, after Pipelines link)
<NavLink to="/crm/bot-sessions" className={navClass}>
  <Bot size={16} /><span>Bot Sessions</span>
</NavLink>
```

`src/config/roles.ts` delta:
- `MODULES.BOT_SESSIONS = 'bot-sessions'` added to `MODULES`
- `{ module: MODULES.BOT_SESSIONS, actions: ['read'] }` added to `super_admin` and `comercial` (full list)
- `comercial.modules` += `BOT_SESSIONS`; `admin.modules` += `BOT_SESSIONS` (read-only) → admin needs read access per Q3
- Gate at page mount: `useAuth().canAccessModule(MODULES.BOT_SESSIONS)` → `<Navigate to="/crm" replace />` if false.

`hasPermission(MODULES.BOT_SESSIONS, 'read')` already works via existing helper.

## PII Purge UX

| Surface | When `purged_at !== null` |
|---------|---------------------------|
| `BotSessionCard` | Red Badge label `"PII purged"` pushed to front of `tags`; `borderVariant="red"` (left border `border-l-4 border-red-500`) |
| Card kebab | `"Exportar transcript"` menu item rendered with `disabled` + `title="Transcript purged — no se puede exportar"` (Tooltip via title attr) |
| Detail header | Red Badge next to session_key, large; subtitle "Transcript purged at {purged_at}" |
| `BotSessionTimeline` | `messages={[]}` + `locked` prop → renders single row: "Transcript purged at {purged_at}" with `Lock` icon; no further `/messages` refetch |

`BotSessionTimeline.locked` is a hard prop guard: when `true`, never calls `useBotSessionDetail.messages`.

## CommonCard Extension (backward compat)

```ts
type CommonCardBorderColor = 'teal' | 'slate' | 'emerald' | 'amber' | 'red' | 'blue' | 'purple'
interface CommonCardProps {
  /* existing fields unchanged */
  borderVariant?: CommonCardBorderColor // NEW — adds border-l-4 border-{color}-500/60 if set
  purgedBadge?: boolean                 // NEW — prepends {label:'PII purged', variant:'red'} tag if true
}
```

Implementation: 4 LOC inside the outer `<div>` to map `borderVariant → 'border-l-4 border-{c}-500/60'`; 2 LOC in `renderTag` caller to push `{label:'PII purged', variant:'red'}` when `purgedBadge`. All 4 existing call sites remain unchanged (default `undefined`).

## Multi-tenant + Role Gating UX

| Role | Tenant filter | Brand filter | "Calificadas sin asignar" toggle | Empty-state copy |
|------|---------------|--------------|----------------------------------|------------------|
| `super_admin` | hidden (server) | shown | shown | "Sin sesiones para los filtros aplicados" |
| `admin` | hidden (single-tenant JWT) | shown | shown | "Sin sesiones para los filtros aplicados" |
| `comercial` | hidden (forced to own) | hidden (no perm) | hidden | "No tenés sesiones asignadas todavía" |

`BotSessionFilters` reads `useAuth().role?.slug` and omits brand filter for comercial + hides "Calificadas sin asignar" toggle entirely. The toggle itself is a client-side memoized filter on cached list (R5: zero new requests).

## vitest Cherry-Pick Setup

| Action | Detail |
|--------|--------|
| `package.json` devDeps `+` | `@testing-library/jest-dom@^6.4.2`, `@testing-library/react@^14.2.1`, `@testing-library/user-event@^14.5.2`, `@types/node@^26.3.0`, `jsdom@^24.0.0`, `vitest@^1.4.0` |
| `package.json` scripts `+` | `"test": "vitest run"`, `"test:watch": "vitest"`, `"typecheck": "tsc --noEmit"` |
| `vite.config.ts` extension | `+ test: { environment: 'jsdom', setupFiles: ['./src/test-setup.ts'], globals: false }` |
| `src/test-setup.ts` (new) | Verbatim copy from `feat/erp-phase-3-reportes:src/test-setup.ts` (matchMedia, ResizeObserver, TZ=UTC) |
| NOT copied | parked `*.test.ts(x)` files; parked `vite.config.ts` test block (we write ours inline) |

First test in commit #1: `src/config/roles.test.ts` — verifies `MODULES.BOT_SESSIONS` exists and `hasPermission(comercial, BOT_SESSIONS, 'read') === true`.

## Testing Strategy

| Layer | What | Approach |
|-------|------|----------|
| Unit (≥6) | `BotSessionCard`, `BotSessionTimeline`, `BotSessionFilters`, `BotKPIs`, `BotFunnelChart`, `BotSessionFactsPanel` | RTL render with mocked `useQuery` returning fixture; assert badge/border when `purged_at` set, empty-state, role-gated rendering |
| Hook (≥3) | `useBotSessions`, `useBotKPIs`, `useBotSessionDetail` | `renderHook` with `QueryClientProvider` test wrapper; `vi.mock('axios')` to assert URL + params + 60s `refetchInterval` |
| Integration (1) | `BotSessionsIndexPage` end-to-end | `MemoryRouter` + `AuthProvider` mock + mock axios → click filter → assert no network for "Calificadas sin asignar" toggle |
| Mock strategy | `vi.mock('axios')` per-test; `vi.mock('../api/mercuryApi')` for component tests; realistic shapes captured from Mercury `agents_sessions.py:42` |

## Risk → Design Mapping

| Risk (proposal §Risks) | Design mitigation |
|------------------------|-------------------|
| Mercury schema drift | Types pinned in `types.ts`; tests assert exact field shape; `checkMercuryHealth` separate from `mercuryApi` interceptor |
| 60d PII purge → ghost rows | "PII purged" Badge + `borderVariant="red"` + locked Timeline (R2); `BotSessionTimeline.locked` short-circuits refetch |
| JWT mismatch crm-laravel vs Mercury | Q3 decision: reuse `localStorage.auth_token`; interceptor identical to `crmApi.ts` |
| ~9 dev-days too big | 9-commit `work-unit-commits`; vitest+RTL incremental; `<400` LOC/commit forecast (see commit strategy) |
| vitest cherry-pick conflict | Pure devDeps + `typecheck` script; no main-runtime change in commit #1; existing tests untouched |

## File Changes

| File | Action | Description |
|------|--------|-------------|
| `src/api/mercuryApi.ts` | Create | Axios + Bearer + 401 + 4 endpoint fns |
| `src/api/types.ts` | Modify | +4 types |
| `src/config/roles.ts` | Modify | +`MODULES.BOT_SESSIONS`; perms for `super_admin`/`admin`/`comercial` |
| `src/hooks/useBotSessions.ts` | Create | list query, polling, filters |
| `src/hooks/useBotKPIs.ts` | Create | kpi query, polling |
| `src/hooks/useBotSessionDetail.ts` | Create | detail+messages pair |
| `src/App.tsx` | Modify | +2 nested routes under `/crm` |
| `src/pages/CRMLayout.tsx` | Modify | +1 `NavLink "Bot Sessions"` |
| `src/pages/bot-sessions/BotSessionsIndexPage.tsx` | Create | list + KPIs + filters |
| `src/pages/bot-sessions/BotSessionDetailPage.tsx` | Create | header + Timeline + Facts |
| `src/components/CommonCard.tsx` | Modify | +`borderVariant`, +`purgedBadge` (2 props; backward compatible) |
| `src/components/BotSessionCard.tsx` | Create | `CommonCard` wrapper; status border; purged badge |
| `src/components/BotSessionFilters.tsx` | Create | filter bar; role-aware rendering |
| `src/components/BotSessionTimeline.tsx` | Create | transcript + locked mode |
| `src/components/BotSessionFactsPanel.tsx` | Create | key-value panel |
| `src/components/BotKPIs.tsx` | Create | 4-tile locked-order block |
| `src/components/BotFunnelChart.tsx` | Create | recharts BarChart |
| `src/test-setup.ts` | Create | verbatim copy from parked branch |
| `package.json` | Modify | +devDeps +3 scripts |
| `vite.config.ts` | Modify | +`test:` block |
| `tests/**` (~10 files) | Create | RTL + hook + integration |

## Threat Matrix

N/A — no routing auth bypass, no shell/subprocess, no VCS/PR automation, no executable-file classification, no process integration. Routing is purely client-side React Router; auth via existing global `ProtectedLayout`; 401 handled by shared interceptor.

## Migration / Rollout

No migration. Revert = single-PR rollback per proposal §Rollback. Optional feature flag: route guards already gate via `canAccessModule(BOT_SESSIONS)`; non-permissioned roles see `<Navigate to="/crm" replace />` immediately.

## Open Questions

- [ ] **OQ-D1**: Should `useBotSessionDetail.messages` skip refetch when `purged === true`? Currently design says yes (locked mode). Confirm with Mercury team if `purged` ever flips back to `false` post-purge.
- [ ] **OQ-D2**: Recharts `BotFunnelChart` — `BarChart` vs `FunnelChart`? Spec says "funnel" but `FunnelChart` requires unique stage semantics; default to `BarChart` for v1 (proposal deferred this to optional second round).
- [ ] **OQ-D3**: `comercial.modules` currently does not include `CRM` in the UI but does in `permissions` — verify whether `MODULES.BOT_SESSIONS` must also be added to `modules` array for sidebar visibility OR keep sub-nav Link only (current design keeps sub-nav only).
