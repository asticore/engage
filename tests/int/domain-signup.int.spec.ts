import { describe, expect, it } from 'vitest'

import { decideGrant, domainOfEmail, rolesAfterGrant, validateRuleInput, type DomainRule } from '@/features/domainSignup/core'
import { applyDomainGrant, type GrantDeps } from '@/features/domainSignup/service'

const rule = (over: Partial<DomainRule> = {}): DomainRule => ({ id: 1, domain: 'company.com', allowSubdomains: false, role: 'editor', tierSlug: '', requireApproval: false, allowFreeMail: false, enabled: true, ...over })

describe('rule validation', () => {
  it('refuses the admin role', () => {
    expect(validateRuleInput({ domain: 'company.com', role: 'admin' })).toMatchObject({ ok: false })
    expect(validateRuleInput({ domain: 'company.com', role: 'ADMIN' })).toMatchObject({ ok: false })
  })
  it('refuses unknown roles', () => {
    expect(validateRuleInput({ domain: 'company.com', role: 'owner' }).ok).toBe(false)
    expect(validateRuleInput({ domain: 'company.com', role: '' }).ok).toBe(false)
  })
  it('refuses free-mail unless ticked, and warns when ticked', () => {
    expect(validateRuleInput({ domain: 'gmail.com', role: 'customer' }).ok).toBe(false)
    const ok = validateRuleInput({ domain: '@Gmail.com', role: 'customer', allowFreeMail: true })
    expect(ok.ok && ok.warning).toBeTruthy()
  })
  it('normalises the domain and rejects junk', () => {
    expect(validateRuleInput({ domain: ' @Company.COM ', role: 'viewer' })).toMatchObject({ ok: true, value: { domain: 'company.com' } })
    expect(validateRuleInput({ domain: 'not a domain', role: 'viewer' }).ok).toBe(false)
    expect(validateRuleInput({ domain: 'localhost', role: 'viewer' }).ok).toBe(false)
  })
  it('keeps the tier only for customers', () => {
    expect(validateRuleInput({ domain: 'a.com', role: 'editor', tierSlug: 'basic' })).toMatchObject({ value: { tierSlug: '' } })
    expect(validateRuleInput({ domain: 'a.com', role: 'customer', tierSlug: 'basic' })).toMatchObject({ value: { tierSlug: 'basic' } })
  })
})

describe('email domain', () => {
  it('reads one plain address only', () => {
    expect(domainOfEmail('A@Company.com')).toBe('company.com')
    expect(domainOfEmail('a@b@company.com')).toBeNull()
    expect(domainOfEmail('a@company.com ')).toBe('company.com')
    expect(domainOfEmail('a @company.com')).toBeNull()
    expect(domainOfEmail('a@')).toBeNull()
  })
})

describe('grant decision', () => {
  const base = { email: 'sam@company.com', emailVerified: true, currentRoles: ['customer'] }
  it('needs a verified email', () => {
    expect(decideGrant({ ...base, emailVerified: false }, [rule()])).toEqual({ action: 'none', reason: 'unverified' })
  })
  it('grants on an exact match', () => {
    expect(decideGrant(base, [rule()]).action).toBe('grant')
  })
  it('no match, no grant', () => {
    expect(decideGrant({ ...base, email: 'sam@other.com' }, [rule()]).action).toBe('none')
  })
  it('subdomains only when opted in, and never look-alikes', () => {
    expect(decideGrant({ ...base, email: 'sam@mail.company.com' }, [rule()]).action).toBe('none')
    expect(decideGrant({ ...base, email: 'sam@mail.company.com' }, [rule({ allowSubdomains: true })]).action).toBe('grant')
    expect(decideGrant({ ...base, email: 'sam@evilcompany.com' }, [rule({ allowSubdomains: true })]).action).toBe('none')
    expect(decideGrant({ ...base, email: 'sam@company.com.evil.io' }, [rule({ allowSubdomains: true })]).action).toBe('none')
  })
  it('never grants admin even if a bad row exists', () => {
    expect(decideGrant(base, [rule({ role: 'admin' as never })]).action).toBe('none')
  })
  it('never touches a staff account', () => {
    expect(decideGrant({ ...base, currentRoles: ['viewer'] }, [rule()])).toEqual({ action: 'none', reason: 'staff-account' })
    expect(decideGrant({ ...base, currentRoles: ['customer', 'admin'] }, [rule()]).action).toBe('none')
  })
  it('skips switched-off rules and holds approval rules', () => {
    expect(decideGrant(base, [rule({ enabled: false })]).action).toBe('none')
    expect(decideGrant(base, [rule({ requireApproval: true })]).action).toBe('hold')
  })
  it('free-mail needs the explicit flag even if a row exists', () => {
    const g = { ...base, email: 'sam@gmail.com' }
    expect(decideGrant(g, [rule({ domain: 'gmail.com' })]).action).toBe('none')
    expect(decideGrant(g, [rule({ domain: 'gmail.com', allowFreeMail: true })]).action).toBe('grant')
  })
  it('most specific rule wins', () => {
    const d = decideGrant({ ...base, email: 'sam@eng.company.com' }, [rule({ id: 1, allowSubdomains: true, role: 'viewer' }), rule({ id: 2, domain: 'eng.company.com', role: 'editor' })])
    expect(d.action === 'grant' && d.rule.role).toBe('editor')
  })
  it('keeps customer next to the new role', () => {
    expect(rolesAfterGrant(['customer'], 'editor')).toEqual(['customer', 'editor'])
  })
})

describe('applyDomainGrant', () => {
  const make = (user: { roles: string[] }, rules: DomainRule[]) => {
    const calls = { roles: [] as string[][], audit: [] as string[], memberships: [] as string[] }
    const deps: GrantDeps = {
      listRules: async () => rules,
      getUser: async (id) => ({ id, email: 'sam@company.com', roles: user.roles }),
      setRoles: async (_id, roles) => void calls.roles.push(roles),
      addMembership: async (_id, slug) => (calls.memberships.push(slug), true),
      record: async (action, _id, _e, detail) => void calls.audit.push(`${action}:${detail}`),
    }
    return { deps, calls }
  }
  it('grants, writes the role, and logs it', async () => {
    const { deps, calls } = make({ roles: ['customer'] }, [rule()])
    expect(await applyDomainGrant(deps, 5)).toMatchObject({ applied: 'granted', role: 'editor' })
    expect(calls.roles).toEqual([['customer', 'editor']])
    expect(calls.audit[0]).toContain('domain-signup.granted')
  })
  it('adds the membership for a customer rule with a tier', async () => {
    const { deps, calls } = make({ roles: ['customer'] }, [rule({ role: 'customer', tierSlug: 'basic' })])
    await applyDomainGrant(deps, 5)
    expect(calls.memberships).toEqual(['basic'])
  })
  it('holds without changing roles', async () => {
    const { deps, calls } = make({ roles: ['customer'] }, [rule({ requireApproval: true })])
    expect(await applyDomainGrant(deps, 5)).toMatchObject({ applied: 'held' })
    expect(calls.roles).toEqual([])
    expect(calls.audit[0]).toContain('domain-signup.held')
  })
  it('leaves a staff account alone', async () => {
    const { deps, calls } = make({ roles: ['admin'] }, [rule()])
    expect(await applyDomainGrant(deps, 5)).toEqual({ applied: 'none' })
    expect(calls.roles).toEqual([])
  })
  it('never throws', async () => {
    const { deps } = make({ roles: ['customer'] }, [rule()])
    deps.setRoles = async () => {
      throw new Error('db down')
    }
    expect(await applyDomainGrant(deps, 5)).toEqual({ applied: 'none' })
  })
})
