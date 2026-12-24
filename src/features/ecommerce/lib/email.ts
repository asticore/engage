import type { Where } from '@/engine'

/**
 * One canonical form of an email address for matching (per-customer coupon limits, one review per
 * person, reminder suppression). Lowercased and trimmed; a "+tag" is dropped from the local part, and
 * dots are dropped for Gmail addresses (which ignore them).
 */
export function normalizeEmail(value: unknown): string {
  if (typeof value !== 'string') return ''
  const text = value.trim().toLowerCase()
  const at = text.lastIndexOf('@')
  if (at < 1) return text
  let local = text.slice(0, at)
  let domain = text.slice(at + 1)
  const plus = local.indexOf('+')
  if (plus > 0) local = local.slice(0, plus)
  if (domain === 'googlemail.com') domain = 'gmail.com'
  if (domain === 'gmail.com') local = local.replace(/\./g, '')
  return `${local}@${domain}`
}

/**
 * Where clause that narrows stored addresses to those that could belong to this person. `like` matches its
 * term literally anywhere in the value, so this only narrows: compare the results with normalizeEmail.
 * Gmail ignores dots, so its local part is matched letter by letter.
 */
export function emailCandidatesWhere(field: string, email: unknown): Where {
  const target = normalizeEmail(email)
  const at = target.lastIndexOf('@')
  if (at < 1) return { [field]: { like: target } }
  const local = target.slice(0, at)
  const domain = target.slice(at)
  if (domain !== '@gmail.com') return { and: [{ [field]: { like: local } }, { [field]: { like: domain } }] }
  return {
    and: [
      { or: [{ [field]: { like: '@gmail.com' } }, { [field]: { like: '@googlemail.com' } }] },
      ...[...new Set(local)].map((letter) => ({ [field]: { like: letter } })),
    ],
  }
}
