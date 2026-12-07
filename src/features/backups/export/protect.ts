import { decryptSecret, encryptSecret } from '@/utilities/secretField'

const MARK = 'bk:v1:'

/** Columns that hold a password hash, salt, 2FA secret, backup-code hash or token. */
const SENSITIVE_COLUMN = /(^|_)(hash|hashes|salt|secret|token)(_|$)/i

export const isSensitiveColumn = (name: string): boolean => SENSITIVE_COLUMN.test(name)

/** Encrypts a sensitive text value with a key from ENGAGE_SECRET, so a backup file alone does not hand over password hashes. Throws when ENGAGE_SECRET is unset. */
export function protectValue(column: string, value: unknown): unknown {
  if (typeof value !== 'string' || value.length === 0 || !isSensitiveColumn(column)) return value
  return `${MARK}${encryptSecret(`v:${value}`) as string}`
}

/** Reverse of `protectValue`. Values from older backups (no mark) pass through. Throws when the key no longer matches, so a restore cannot silently wipe every password. */
export function unprotectValue(column: string, value: unknown): unknown {
  if (typeof value !== 'string' || !value.startsWith(MARK) || !isSensitiveColumn(column)) return value
  const plain = decryptSecret(value.slice(MARK.length))
  if (typeof plain !== 'string' || !plain.startsWith('v:')) {
    throw new Error('This backup holds encrypted sign-in data and ENGAGE_SECRET on this site is not the one it was made with. Set the original ENGAGE_SECRET, then restore again.')
  }
  return plain.slice(2)
}
