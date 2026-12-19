import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** Every `admin.components.Field` widget a config names must be in the client registry, or the field falls back to raw JSON (or shows nothing). */
const ROOTS = ['src/globals', 'src/collections', 'src/features', 'src/fields']

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (/\.(ts|tsx)$/.test(name) && !/\.spec\./.test(name)) out.push(full)
  }
  return out
}

describe('component registry coverage', () => {
  it('registers every Field widget named in a config', () => {
    const registry = readFileSync('src/admin/componentRegistry.ts', 'utf8')
    const named = new Set<string>()
    for (const file of ROOTS.flatMap((root) => walk(root))) {
      for (const match of readFileSync(file, 'utf8').matchAll(/\bField\s*:\s*'(@\/[^']+#[A-Za-z]+)'/g)) named.add(match[1])
    }
    expect(named.size).toBeGreaterThan(20)
    const missing = [...named].filter((path) => !registry.includes(`'${path}'`))
    expect(missing).toEqual([])
  })
})
