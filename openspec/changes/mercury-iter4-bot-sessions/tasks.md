# Tasks: Mercury iter 4 — Bot Sessions dashboard section

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | ~1,265 LOC (sum per commit) |
| 400-line budget risk | High |
| 800-line budget risk | High (~465 LOC over) |
| Chained PRs recommended | Yes |
| Suggested split | PR1 (C1-C3) → PR2 (C4-C5) → PR3 (C6-C7) → PR4 (C8-C9) |
| Delivery strategy | single-pr (size:exception required) |
| Chain strategy | pending (user decision) |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main|feature-branch-chain|size-exception|pending
400-line budget risk: High

### Suggested Work Units

| Unit | Goal | Likely PR | Focused test command | Runtime harness | Rollback boundary |
|------|------|-----------|----------------------|-----------------|-------------------|
| 1 | Foundation: vitest + types/api + roles | PR1 | `npm test -- roles.test` | local `npm run dev` (Mercury off → 503) | revert `package.json`+`vite.config.ts`+`src/api/mercuryApi.ts`+`src/api/types.ts`+`src/config/roles.ts` |
| 2 | Wiring: 3 hooks + nested routes + sub-nav link | PR2 | `npm test -- useBot*` | local `npm run dev` (navigate `/crm/bot-sessions`) | revert `src/hooks/useBot*`+`src/App.tsx`+`src/pages/CRMLayout.tsx` |
| 3 | UI surface: cards+filters+timeline+KPIs+funnel+pages+CommonCard extend | PR3 | `npm test -- Bot*` | local `npm run dev` (full flow) | revert `src/components/CommonCard.tsx`+`src/components/Bot*`+`src/pages/bot-sessions/*` |
| 4 | Verification: vitest coverage + docs + CHANGELOG | PR4 | `npm test` | local `npm test` + manual flow | revert `tests/**`+`docs/sdd/mercury-iter-4-explore.md`+`CHANGELOG.md` |

## Dependency Graph

```
T-01.1 → T-01.2 → T-01.3
T-01.3 → T-02.1 → T-02.2
T-02.2 → T-03.1 → T-03.2
T-03.2 → T-04.1, T-04.2, T-04.3
T-04.* → T-05.1 → T-05.2 → T-05.3
T-05.3 → T-06.1 → T-06.2 → T-06.3 → T-06.4 → T-06.5
T-06.5 → T-07.1 → T-07.2, T-07.3 → T-07.4, T-07.5
T-07.* → T-08.1 → T-08.2 → T-08.3
T-08.* → T-09.1 → T-09.2 → T-09.3
```

## Commit 1 — `chore(deps): add vitest + testing libs`

- [ ] **T-01.1** Add 6 devDeps (`@testing-library/jest-dom@^6.4.2`, `@testing-library/react@^14.2.1`, `@testing-library/user-event@^14.5.2`, `@types/node@^26.3.0`, `jsdom@^24.0.0`, `vitest@^1.4.0`) + 3 scripts (`test`, `test:watch`, `typecheck`). **Files**: `package.json`. **Deps**: —. **AC**: `npm install` succeeds; scripts visible in `npm run`. **LOC**: ~10.
- [ ] **T-01.2** Extend `vite.config.ts` with `test: { environment: 'jsdom', setupFiles: ['./src/test-setup.ts'], globals: false }`. **Files**: `vite.config.ts`. **Deps**: T-01.1. **AC**: `npx tsc --noEmit` clean. **LOC**: ~5.
- [ ] **T-01.3** Create `src/test-setup.ts` (verbatim copy of `feat/erp-phase-3-reportes:src/test-setup.ts`) + first passing test `src/config/roles.test.ts` asserting `MODULES.BOT_SESSIONS === 'bot-sessions'`. **Files**: `src/test-setup.ts`, `src/config/roles.test.ts`. **Deps**: T-01.2. **AC**: `npm test` runs green with ≥1 test. **LOC**: ~45.

## Commit 2 — `feat(api): mercuryApi.ts + types for bot sessions`

- [ ] **T-02.1** Add 4 interfaces to `src/api/types.ts`: `BotSession`, `BotSessionKPIs`, `BotFact`, `BotSessionStatus`. Pin exact shape from design §Interfaces. **Files**: `src/api/types.ts`. **Deps**: T-01.3. **AC**: `tsc --noEmit` passes; types export correctly. **Scenarios**: R1, R3 (contract). **LOC**: ~30.
- [ ] **T-02.2** Create `src/api/mercuryApi.ts`: axios instance (`VITE_MERCURY_API_BASE_URL ?? http://localhost:8002/api/v1`, 60s timeout) + Bearer interceptor from `localStorage.auth_token` + 401 interceptor (clear token + redirect) + 4 endpoint fns (`getBotSessions`, `getBotSessionDetail`, `getBotSessionMessages`, `getBotKPIs`). **Files**: `src/api/mercuryApi.ts`. **Deps**: T-02.1. **AC**: compiles; response unwrap matches `crmApi.ts:42-73`. **Scenarios**: R1, R2, R3, R7. **LOC**: ~90.

## Commit 3 — `feat(roles): add BOT_SESSIONS module + per-tenant + comercial gating`

- [ ] **T-03.1** Add `MODULES.BOT_SESSIONS = 'bot-sessions'` to `MODULES` enum + add `{ module: MODULES.BOT_SESSIONS, actions: ['read'] }` to `super_admin.permissions` and `comercial.permissions`. **Files**: `src/config/roles.ts`. **Deps**: T-02.2. **AC**: `hasPermission(super_admin, BOT_SESSIONS, 'read') === true`; `hasPermission(comercial, BOT_SESSIONS, 'read') === true`. **Scenarios**: R4 (admin+comercial perms). **LOC**: ~10.
- [ ] **T-03.2** Add `{ module: MODULES.BOT_SESSIONS, actions: ['read'] }` to `admin.permissions` + add `MODULES.BOT_SESSIONS` to `comercial.modules` and `admin.modules` arrays. **Files**: `src/config/roles.ts`, `src/config/roles.test.ts` (extend). **Deps**: T-03.1. **AC**: `hasPermission(admin, BOT_SESSIONS, 'read') === true`; `canAccessModule(comercial, BOT_SESSIONS) === true`. **Scenarios**: R4. **LOC**: ~10.

## Commit 4 — `feat(hooks): useBotSessions + useBotKPIs + useBotSessionDetail`

- [ ] **T-04.1** Create `src/hooks/useBotSessions.ts` (`useQuery<BotSession[]>` with `queryKey: ['bot-sessions','list',filters,page]`, `refetchInterval: 60_000`, `staleTime: 30_000`, `placeholderData: keepPreviousData`). **Files**: `src/hooks/useBotSessions.ts`. **Deps**: T-03.2. **AC**: query key + interval match design §Query Layer. **Scenarios**: R1, R7. **LOC**: ~30.
- [ ] **T-04.2** Create `src/hooks/useBotKPIs.ts` (`useQuery<BotSessionKPIs>` with `queryKey: ['bot-sessions','kpis',filters]`, `refetchInterval: 60_000`, `staleTime: 30_000`). **Files**: `src/hooks/useBotKPIs.ts`. **Deps**: T-03.2. **AC**: polling mirrors `useDashboard.ts`. **Scenarios**: R3, R7. **LOC**: ~25.
- [ ] **T-04.3** Create `src/hooks/useBotSessionDetail.ts` (pair of `useQuery` for detail + messages, `staleTime: 60_000`, no polling; gated by `canAccessModule(BOT_SESSIONS)` and non-empty `key`). **Files**: `src/hooks/useBotSessionDetail.ts`. **Deps**: T-03.2. **AC**: detail + messages share key namespace; locked mode flag exposed. **Scenarios**: R2, R4. **LOC**: ~35.

## Commit 5 — `feat(routing): nested /crm/bot-sessions/* routes + CRMLayout sub-nav link + App.tsx routes`

- [ ] **T-05.1** Create stub `src/pages/bot-sessions/BotSessionsIndexPage.tsx` and `BotSessionDetailPage.tsx` (placeholder exports returning `<div>Coming soon</div>`) so commit-5 routes compile. **Files**: `src/pages/bot-sessions/BotSessionsIndexPage.tsx`, `BotSessionDetailPage.tsx`. **Deps**: T-04.1, T-04.2, T-04.3. **AC**: TS compiles; pages export default React components. **LOC**: ~15.
- [ ] **T-05.2** Add 2 nested routes to `src/App.tsx` inside `<Route path="/crm" element={<CRMLayout/>}>` (`bot-sessions`, `bot-sessions/:key`) + mount gate (`useAuth().canAccessModule(MODULES.BOT_SESSIONS)` → `<Navigate to="/crm" replace />`). **Files**: `src/App.tsx`. **Deps**: T-05.1. **AC**: unauth role navigates away; authed role lands on stub. **Scenarios**: R4. **LOC**: ~15.
- [ ] **T-05.3** Add `<NavLink to="/crm/bot-sessions">` with `Bot` icon to `src/pages/CRMLayout.tsx` after Pipelines link. **Files**: `src/pages/CRMLayout.tsx`. **Deps**: T-05.2. **AC**: link visible in CRM sub-nav; active state styling matches existing tabs. **LOC**: ~15.

## Commit 6 — `feat(ui): BotSessionsIndexPage + BotSessionCard + BotSessionFilters + BotSessionTimeline + BotSessionFactsPanel`

- [ ] **T-06.1** Create `src/components/BotSessionCard.tsx`: wraps `CommonCard` with status→border color map (active=teal, qualified=emerald, closed=slate, escalated=amber, abandoned=red) + session_key as title + brand avatar + tags (status + source) + menu ("Copiar session_key", "Exportar transcript" enabled when `purged_at===null`). **Files**: `src/components/BotSessionCard.tsx`. **Deps**: T-05.3. **AC**: card renders with all 5 status colors; kebab opens. **Scenarios**: R6. **LOC**: ~60.
- [ ] **T-06.2** Create `src/components/BotSessionFilters.tsx`: brand (multi-csv), status (multi-csv), source (`bot|human`), from/to date inputs + clear button. Role-aware: hides tenant for comercial (server-enforced), hides brand for comercial, shows "Calificadas sin asignar" toggle for admin/super_admin only. **Files**: `src/components/BotSessionFilters.tsx`. **Deps**: T-05.3. **AC**: comercial sees only source+from+to; admin sees brand toggle. **Scenarios**: R1, R4, R5. **LOC**: ~80.
- [ ] **T-06.3** Create `src/components/BotSessionTimeline.tsx`: ordered list of messages with `role`+`content`+`created_at` (ASC). No `locked` logic yet — basic version. **Files**: `src/components/BotSessionTimeline.tsx`. **Deps**: T-05.3. **AC**: renders messages in `created_at ASC`; empty array → "Sin mensajes". **Scenarios**: R2. **LOC**: ~70.
- [ ] **T-06.4** Create `src/components/BotSessionFactsPanel.tsx`: key-value panel from `BotSession.facts` (`Record<string, unknown>`), each row `BotFact` (key, label, value) with `Lock` icon for sensitive fields. **Files**: `src/components/BotSessionFactsPanel.tsx`. **Deps**: T-05.3. **AC**: renders facts list; empty → "Sin facts". **LOC**: ~50.
- [ ] **T-06.5** Replace stub `BotSessionsIndexPage.tsx`: render `<BotKPIsPlaceholder>` + `<BotSessionFilters>` + grid of `<BotSessionCard>` (paginated, `keepPreviousData`), `ServiceUnavailable` overlay on 503, empty-state copy from R1. **Files**: `src/pages/bot-sessions/BotSessionsIndexPage.tsx`. **Deps**: T-06.1, T-06.2, T-06.3, T-06.4. **AC**: page renders with mocked hooks; empty + 503 + happy path work. **Scenarios**: R1, R5, R7. **LOC**: ~80.

## Commit 7 — `feat(ui): BotSessionDetailPage + BotKPIs + BotFunnelChart + BotSessionCard extend with PII badge + border variant`

- [ ] **T-07.1** Extend `src/components/CommonCard.tsx`: add `borderVariant?: CommonCardBorderColor` (`'teal'|'slate'|'emerald'|'amber'|'red'|'blue'|'purple'`) → maps to `border-l-4 border-{color}-500/60`; add `purgedBadge?: boolean` → prepends `{label:'PII purged', variant:'red'}` tag. **Files**: `src/components/CommonCard.tsx`. **Deps**: T-06.5. **AC**: 4 existing call sites unaffected (default `undefined`); new props typecheck. **Scenarios**: R6. **LOC**: ~10.
- [ ] **T-07.2** Extend `src/components/BotSessionCard.tsx`: when `purged_at !== null` → set `borderVariant="red"`, `purgedBadge`, disable "Exportar transcript" with `title="Transcript purged — no se puede exportar"`. **Files**: `src/components/BotSessionCard.tsx`. **Deps**: T-07.1. **AC**: purged card renders red border + PII badge first; export disabled. **Scenarios**: R2, R6. **LOC**: ~15.
- [ ] **T-07.3** Extend `src/components/BotSessionTimeline.tsx`: add `locked?: boolean` prop. When `true`, render single row "Transcript purged at {purged_at}" with `Lock` icon; no further refetch. **Files**: `src/components/BotSessionTimeline.tsx`. **Deps**: T-07.1. **AC**: locked mode short-circuits refetch per OQ-D1. **Scenarios**: R2. **LOC**: ~10.
- [ ] **T-07.4** Create `src/components/BotKPIs.tsx`: 4-tile block in locked order ("Conversión form→qualified (%)", "Mediana time-to-qualify (min)", "Offer acceptance (%)", "Escalation rate (%)"); `null` → "—". **Files**: `src/components/BotKPIs.tsx`. **Deps**: T-06.5. **AC**: tile order is fixed by design; nulls render "—" not 0. **Scenarios**: R3. **LOC**: ~70.
- [ ] **T-07.5** Create `src/components/BotFunnelChart.tsx` (recharts `BarChart` per OQ-D2) + replace stub `BotSessionDetailPage.tsx` rendering header (red Badge when purged + subtitle "Transcript purged at {ts}") + `<BotKPIs>` + `<BotSessionTimeline locked={purged}/>` + `<BotSessionFactsPanel>`. **Files**: `src/components/BotFunnelChart.tsx`, `src/pages/bot-sessions/BotSessionDetailPage.tsx`. **Deps**: T-07.2, T-07.3, T-07.4. **AC**: detail page handles healthy + purged without 404/500. **Scenarios**: R2, R3, R6, R8. **LOC**: ~140.

## Commit 8 — `test: vitest coverage for hooks + key components + 1 integration`

- [ ] **T-08.1** Hook tests (vitest `renderHook` + `QueryClientProvider` wrapper + `vi.mock('axios')`): assert URL + params + `refetchInterval: 60_000` + queryKey shape for `useBotSessions`, `useBotKPIs`, `useBotSessionDetail`. **Files**: `src/hooks/useBotSessions.test.ts`, `useBotKPIs.test.ts`, `useBotSessionDetail.test.ts`. **Deps**: T-07.5. **AC**: ≥3 hook tests green. **Scenarios**: R1, R2, R3, R7. **LOC**: ~90.
- [ ] **T-08.2** Component tests (RTL + `vi.mock('../api/mercuryApi')`): assert (a) `BotSessionCard` status border + kebab, (b) `BotSessionCard` purged state disables export, (c) `BotSessionTimeline` locked mode renders single row, (d) `BotSessionFilters` comercial hides tenant/brand/toggle, (e) `BotKPIs` 4 tiles in locked order + null→"—", (f) `BotFunnelChart` renders bars, (g) `BotSessionFactsPanel` empty state. **Files**: `src/components/Bot*.test.tsx` (~6 files). **Deps**: T-07.5. **AC**: ≥6 component tests green. **Scenarios**: R1-R7 (UI layer). **LOC**: ~180.
- [ ] **T-08.3** Integration test (`BotSessionsIndexPage` with `MemoryRouter` + `AuthProvider` mock + `vi.mock('axios')`): click "Calificadas sin asignar" toggle → assert no new axios call (R5). Plus: 401 response → assert `localStorage.auth_token` cleared + redirect (R7). Plus: detail DOM scan → assert no buttons with intent `delete|close|reassign|escalate` (R8). **Files**: `src/pages/bot-sessions/BotSessionsIndexPage.test.tsx`. **Deps**: T-08.1, T-08.2. **AC**: 1 integration test green. **Scenarios**: R5, R7, R8. **LOC**: ~60.

## Commit 9 — `docs: docs/sdd/mercury-iter-4-explore.md update + CHANGELOG + Engram topic index`

- [ ] **T-09.1** Update `docs/sdd/mercury-iter-4-explore.md`: replace stale `BotSessionsLayout.tsx` mention (lines 30-31) with the locked Q1 decision (nested `/crm/bot-sessions` + shared `ProtectedLayout`, NO new layout file); add §Commit Strategy table mirroring proposal §Commit Strategy; link to `openspec/changes/mercury-iter4-bot-sessions/{proposal,design}.md`. **Files**: `docs/sdd/mercury-iter-4-explore.md`. **Deps**: T-08.3. **AC**: doc reflects Q1-Q4 decisions; links work. **LOC**: ~30.
- [ ] **T-09.2** Create `CHANGELOG.md` with v1.1.0 entry: "Bot Sessions dashboard — read-only Mercury iter 4 observability under `/crm/bot-sessions` (list + detail + 4 locked KPIs); vitest+RTL added." **Files**: `CHANGELOG.md`. **Deps**: T-09.1. **AC**: entry follows existing project style (if any) or "Keep a Changelog" format. **LOC**: ~15.
- [ ] **T-09.3** Save Engram observation `mercury-iter4-bot-sessions/index` (type `architecture`, scope `project`) summarizing: 9-commit strategy, 800-line budget exception, vitest cherry-pick, `MODULES.BOT_SESSIONS` RBAC contract, PII purge UX contract. **Files**: engram only. **Deps**: T-09.2. **AC**: observation queryable by topic_key `mercury-iter4-bot-sessions/index`. **LOC**: 0.

## Test Coverage Plan (R1-R8 → test files)

| Spec | Scenario | Test file | Task |
|------|----------|-----------|------|
| R1.1 | brand+status filter URL params | `useBotSessions.test.ts` | T-08.1 |
| R1.2 | 503 keeps cached data + banner | `BotSessionsIndexPage.test.tsx` | T-08.3 |
| R1.3 | empty state copy | `BotSessionFilters.test.tsx` | T-08.2 |
| R2.1 | healthy transcript ordered | `BotSessionTimeline.test.tsx` | T-08.2 |
| R2.2 | purged timeline locked | `BotSessionTimeline.test.tsx` | T-08.2 |
| R2.3 | 404 empty handling | `useBotSessionDetail.test.ts` | T-08.1 |
| R3.1 | 4 tiles locked order | `BotKPIs.test.tsx` | T-08.2 |
| R3.2 | null → "—" | `BotKPIs.test.tsx` | T-08.2 |
| R4.1 | admin per-tenant scope | `BotSessionFilters.test.tsx` | T-08.2 |
| R4.2 | comercial own-only | `useBotSessions.test.ts` (server-enforced mock) | T-08.1 |
| R4.3 | comercial empty state | `BotSessionFilters.test.tsx` | T-08.2 |
| R4.4 | tampered client no leak | `BotSessionsIndexPage.test.tsx` | T-08.3 |
| R5.1 | toggle ON no new request | `BotSessionsIndexPage.test.tsx` | T-08.3 |
| R5.2 | comercial no toggle in DOM | `BotSessionFilters.test.tsx` | T-08.2 |
| R6.1 | purged export disabled | `BotSessionCard.test.tsx` | T-08.2 |
| R6.2 | non-purged card both enabled | `BotSessionCard.test.tsx` | T-08.2 |
| R7.1 | 401 redirect | `BotSessionsIndexPage.test.tsx` | T-08.3 |
| R7.2 | 503 overlay | `BotSessionsIndexPage.test.tsx` | T-08.3 |
| R8.1 | no destructive buttons | `BotSessionsIndexPage.test.tsx` | T-08.3 |
| R8.2 | no audit network call | `BotSessionsIndexPage.test.tsx` | T-08.3 |

Total scenarios covered: 17/17 (R1-R8 fully covered; R2.3 404 + R4.4 tampered-client mapped via mock-driven hook/integration tests).

## Risks & Mitigations

| Risk (proposal §Risks) | Mitigation task(s) |
|------------------------|--------------------|
| Mercury schema drift | T-02.1 (types pinned), T-08.1 (URL + params assertions), T-02.2 (`checkMercuryHealth` separate from interceptor) |
| 60d PII purge → ghost rows | T-07.1 (CommonCard `purgedBadge`+`borderVariant`), T-07.2 (Card wires PII state), T-07.3 (Timeline `locked` short-circuits refetch) |
| JWT mismatch crm-laravel vs Mercury | T-02.2 (Bearer interceptor mirrors `crmApi.ts:42-73`), T-04.* (server-enforced gating, no client `tenant_id`) |
| ~9 dev-days too big | Forecast above (HIGH risk); recommended chain strategy pending user decision |
| vitest cherry-pick conflict | T-01.1-3 (pure devDeps + setup file copy + 1 trivial test); no main-runtime changes in commit 1 |

## Per-commit LOC summary

| Commit | Tasks | LOC | Status vs 400-budget |
|--------|-------|-----|----------------------|
| C1 | 3 | ~60 | ✓ |
| C2 | 2 | ~120 | ✓ |
| C3 | 2 | ~20 | ✓ |
| C4 | 3 | ~90 | ✓ |
| C5 | 3 | ~45 | ✓ |
| C6 | 5 | ~340 | ✓ |
| C7 | 5 | ~245 | ✓ |
| C8 | 3 | ~330 | ✓ |
| C9 | 3 | ~45 | ✓ |
| **Total** | **29** | **~1,265** | All commits under 400; cumulative PR over 800 budget |
