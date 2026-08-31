import { describe, it, expect } from 'vitest'
import { MODULES, ROLES, hasPermission, canAccessModule } from './roles'

/**
 * Role-gate contract for the bot-sessions module (spec R4-R5).
 *
 *  - super_admin: full access (allPermissions + canAccessModule returns true).
 *  - admin: read-only on BOT_SESSIONS.
 *  - comercial: read-only on BOT_SESSIONS (forced to own assignments server-side).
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

describe('MODULES.BOT_SESSIONS contract (R4)', () => {
  it('exposes the bot-sessions module key', () => {
    expect(MODULES.BOT_SESSIONS).toBe('bot-sessions')
  })

  it('super_admin can read bot-sessions', () => {
    expect(hasPermission('super_admin', MODULES.BOT_SESSIONS, 'read')).toBe(true)
    expect(canAccessModule('super_admin', MODULES.BOT_SESSIONS)).toBe(true)
  })

  it('admin can read bot-sessions', () => {
    expect(hasPermission('admin', MODULES.BOT_SESSIONS, 'read')).toBe(true)
    expect(canAccessModule('admin', MODULES.BOT_SESSIONS)).toBe(true)
  })

  it('comercial can read bot-sessions (own assignments only, server-enforced)', () => {
    expect(hasPermission('comercial', MODULES.BOT_SESSIONS, 'read')).toBe(true)
    expect(canAccessModule('comercial', MODULES.BOT_SESSIONS)).toBe(true)
  })

  it('operaciones cannot read bot-sessions', () => {
    expect(hasPermission('operaciones', MODULES.BOT_SESSIONS, 'read')).toBe(false)
    expect(canAccessModule('operaciones', MODULES.BOT_SESSIONS)).toBe(false)
  })

  it('write actions are denied for non-super-admin roles (read-only observability)', () => {
    // super_admin short-circuits to true in hasPermission; the contract for write actions
    // is enforced by the backend, not the dashboard RBAC table. Per spec R8 we never
    // surface destructive UI, so write checks below are a sanity test for the role tables.
    expect(hasPermission('admin', MODULES.BOT_SESSIONS, 'create')).toBe(false)
    expect(hasPermission('admin', MODULES.BOT_SESSIONS, 'update')).toBe(false)
    expect(hasPermission('admin', MODULES.BOT_SESSIONS, 'delete')).toBe(false)
    expect(hasPermission('comercial', MODULES.BOT_SESSIONS, 'create')).toBe(false)
    expect(hasPermission('comercial', MODULES.BOT_SESSIONS, 'update')).toBe(false)
    expect(hasPermission('comercial', MODULES.BOT_SESSIONS, 'delete')).toBe(false)
  })
})
