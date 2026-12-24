# Bot Sessions Dashboard Specification

## Purpose

Read-only observability under `/crm/bot-sessions` for Mercury iter 4 setter bot: paginated list, transcript with PII-purge handling, 4 locked funnel KPIs. Multi-tenant isolation server-enforced (H-7); no cross-tenant super-admin view (ITER-5 deferred). Base `VITE_MERCURY_API_BASE_URL ?? http://localhost:8002/api/v1`; auth `Authorization: Bearer ${localStorage.auth_token}`; tenant scoping is server-side from JWT (dashboard SHALL NOT send `tenant_id`). Brand slugs `tis|safe-health|alejandro`; statuses `active|qualified|closed|escalated|abandoned`; source `bot|human`.

## Requirements

| # | Name | Endpoint | Contract |
|---|------|----------|----------|
| R1 | Listado paginado y filtrable | `GET /sessions` | `brand`/`status` multi-csv, `source`, `from`/`to`, `limit` ≤ 200, `offset`; sorted `started_at DESC` |
| R2 | Detalle de sesión con transcript | `GET /sessions/{key}` + `/messages` | Messages `{messages, purged, purged_at}` MUST be non-erroring on `purged: true` (never 404/500) |
| R3 | KPIs locked (4 métricas) | `GET /kpis` | 4 tiles in locked order: `conversion_form_to_qualified_pct`, `median_time_to_qualify_min`, `offer_acceptance_pct`, `escalation_rate_pct`; `null` → "—"; polling 60s |
| R4 | Visibilidad por rol | (server) | Per-tenant JWT; `comercial` sees `comercial_asignado_id = current_user_id` only (server-enforced) |
| R5 | Sub-view "Calificadas sin asignar" | (derived) | Admin-only client filter on cached data: `status=='qualified' && (oportunidad_id==null \|\| comercial_asignado_id==null)`; no extra API call |
| R6 | BotSessionCard con acciones | n/a | Extends `CommonCard`; border = status color; kebab: copy always, export only if `purged_at==null` |
| R7 | Persistencia y robustez | n/a | react-query `refetchInterval: 60_000`; 401 → clear token + `/login`; 503 → `ServiceUnavailable` overlay; keep cached data |
| R8 | Auditoría mínima | n/a | Zero destructive actions; client-local copy/export (no server audit) |

### R1 — Listado paginado y filtrable

- GIVEN `brand=tis,safe-health&status=active` WHEN committed THEN URL contains those params and grid shows only matching rows.
- GIVEN a 503 after a successful query WHEN react-query errors THEN grid keeps last data and shows non-blocking banner "Mercury no disponible".
- GIVEN filters yielding zero rows WHEN `data: []` resolves THEN "Sin sesiones para los filtros aplicados" message MUST appear (never silent empty grid).

### R2 — Detalle de sesión con transcript

- GIVEN `purged: true, purged_at: "2026-06-01T00:00:00Z"` WHEN detail renders THEN a red "PII purged" Badge is visible, timeline shows only the purged-at row, no further fetch.
- GIVEN `purged: false` WHEN detail renders THEN `BotSessionTimeline` renders each message with `role`+`content` in `created_at ASC` order.

### R3 — KPIs locked (4 métricas)

- GIVEN all four values returned WHEN tiles render THEN exactly 4 tiles appear in locked order: "Conversión form→qualified (%)", "Mediana time-to-qualify (min)", "Offer acceptance (%)", "Escalation rate (%)".
- GIVEN two nulls and `12.4, 3.1` WHEN tiles render THEN tiles 1 and 3 show "—", tile 2 shows "12.4 min", tile 4 shows "3.1%" — none default to 0.

### R4 — Visibilidad por rol (per-tenant + comercial own)

- GIVEN admin JWT `tenant_id=tis` WHEN list mounts THEN request has no `tenant` param and page shows all `tis` sessions.
- GIVEN comercial `id=42, tenant_id=safe-health` WHEN list mounts THEN only sessions with `comercial_asignado_id === 42` appear; tampered filter inputs MUST NOT surface other comerciales' sessions.
- GIVEN a comercial with no assignments WHEN list resolves empty THEN empty state reads "No tenés sesiones asignadas todavía".

### R5 — Sub-view "Calificadas sin asignar" (admin only)

- GIVEN admin toggles ON with 100-row cached response WHEN activated THEN the grid re-renders showing only qualified rows without `oportunidad_id`; zero new requests issued.
- GIVEN a comercial user WHEN list renders THEN the toggle is NOT in the DOM.

### R6 — BotSessionCard con acciones

- GIVEN `status: 'qualified', purged_at: null` WHEN card renders THEN left border is green and both menu items ("Copiar session_key", "Exportar transcript") are enabled.
- GIVEN `purged_at: "2026-06-01T00:00:00Z"` WHEN card renders THEN "Copiar session_key" is enabled and "Exportar transcript" is disabled with tooltip "Transcript purged — no se puede exportar".

### R7 — Persistencia y robustez

- GIVEN a 401 response WHEN the interceptor handles it THEN `localStorage.auth_token` is cleared and `window.location.assign('/login')` is invoked.
- GIVEN the list page is mounted WHEN 60s elapse without navigation THEN react-query MUST re-issue `GET /sessions` with current filter set.

### R8 — Auditoría mínima

- GIVEN a fully rendered detail page WHEN the DOM is inspected THEN zero buttons with intent `delete|close|reassign|escalate` are present.
- GIVEN any "Copiar session_key" or "Exportar transcript" action WHEN triggered THEN no network call to a backend audit endpoint is issued.
