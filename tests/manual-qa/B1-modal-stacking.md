# Manual QA: B1 — Modal stacking + body scroll lock

## Prerequisites
- Local dev running: `npm run dev` (or via Docker)
- Logged in as admin user (rol_id=1)

## Test scenarios

### Scenario 1: Modal stacks above entity panel (#1)

1. Navigate to `/directorio`
2. Click any entity row → entidad detail panel opens (right-side, split mode)
3. WITHOUT closing the entity panel, scroll inside it to see some contact
4. Click the "Editar" (edit) button on any contacto
5. **Expected**: ContactoFormModal opens as overlay, on TOP of entity panel
6. **Expected**: Contact form is fully visible, not partially hidden
7. **Verify**: Scroll inside the contact form — entity panel underneath does NOT scroll
8. **Verify**: Press Escape → contact modal closes; entity panel still open
9. **Verify**: Press Escape again → entity panel closes
10. **Verify**: After both close, scrolling the Directorio page works normally (body lock released)

### Scenario 2: Body scroll lock prevents underlying scroll (#9)

1. Navigate to `/crm` (kanban)
2. Click any oportunidad card → oportunidad detail panel opens
3. Inside the panel, scroll down a long list
4. **Verify**: The kanban board in the background stays still
5. Navigate to `/directorio`
6. Click any entity → entidad detail panel opens
7. Scroll inside the entity panel
8. **Verify**: The directorio grid in the background stays still
9. Close panel (Escape)
10. **Verify**: Directorio grid scroll works again

### Scenario 3: No regressions on existing flows

1. Open a contact from the directorio as normal (single panel) — form still saves correctly
2. Open a oportunidad — detail still renders correctly
3. Open a seguimiento calendar event modal — no z-index issues
