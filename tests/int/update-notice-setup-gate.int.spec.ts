// @vitest-environment node
// While the one-time setup page is open, the update popup shows nothing (neither the code update nor the table update), so it
// cannot conflict with the install.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const src = readFileSync(join(process.cwd(), 'src/admin/ui/UpdateNotice.tsx'), 'utf8')

describe('update popup during setup', () => {
  it('checks the install setup state before showing the code update', () => {
    expect(src).toContain('/api/admin-setup?scope=install')
    const gate = src.indexOf('if (await setupOpen) return', src.indexOf('admin-update-check'))
    expect(gate).toBeGreaterThan(-1)
    expect(gate).toBeLessThan(src.indexOf('setCheck(body)'))
  })
  it('checks the install setup state before showing the table update', () => {
    const start = src.indexOf("'/api/admin-engage-migrate'")
    const gate = src.indexOf('if (await setupOpen) return', start)
    expect(gate).toBeGreaterThan(start)
    expect(gate).toBeLessThan(src.indexOf('setMigrate(true)'))
  })
})
