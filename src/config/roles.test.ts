import { describe, it, expect } from 'vitest'
import { ROLES, hasPermission, canAccessModule } from './roles'

/**
 * Smoke test for the role-gate helper infrastructure.
 *
 * The bot-sessions specific contract (`MODULES.BOT_SESSIONS`) is exercised in
 * `roles.bot-sessions.test.ts` after the module is added in commit 3.
 */

describe('roles module (smoke)', () => {
  it('all known roles are present in ROLES', () => {
    expect(ROLES.super_admin).toBeDefined()
    expect(ROLES.comercial).toBeDefined()
    expect(ROLES.operaciones).toBeDefined()
    expect(ROLES.admin).toBeDefined()
  })

  it('super_admin always has access via the helper', () => {
    expect(hasPermission('super_admin', 'crm', 'read')).toBe(true)
    expect(canAccessModule('super_admin', 'crm')).toBe(true)
  })

  it('returns false for unknown roles', () => {
    // @ts-expect-error - intentional invalid slug
    expect(hasPermission('nope', 'crm', 'read')).toBe(false)
    // @ts-expect-error - intentional invalid slug
    expect(canAccessModule('nope', 'crm')).toBe(false)
  })
})
