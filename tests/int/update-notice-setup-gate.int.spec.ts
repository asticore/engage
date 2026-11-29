// @vitest-environment node
// While the one-time setup page is open, the update popup must not ask for the GitHub token: the setup page's
// connections step does that. Table migrations still show (the database must stay in step with the code).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const src = readFileSync(join(process.cwd(), 'src/admin/ui/UpdateNotice.tsx'), 'utf8')

describe('update popup during setup', () => {
  it('checks the install setup state before showing the code update', () => {
    expect(src).toContain("/api/admin-setup?scope=install")
    const gate = src.indexOf('if (await setupOpen) return')
    expect(gate).toBeGreaterThan(-1)
    expect(gate).toBeLessThan(src.indexOf('setCheck(body)'))
  })
  it('still offers table migrations while setup is open', () => {
    const migrate = src.indexOf("/api/admin-engage-migrate")
    expect(migrate).toBeGreaterThan(-1)
    expect(migrate).toBeLessThan(src.indexOf('const setupOpen'))
  })
})
