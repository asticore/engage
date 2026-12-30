// @vitest-environment node
// Structural checks for the setup wizard leftovers: the wizard reuses the existing pieces instead of copying them.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const read = (p: string): string => readFileSync(join(process.cwd(), p), 'utf8')

describe('setup wizard leftovers', () => {
  const client = read('src/admin/views/SetupWizardClient.tsx')
  it('company step reuses the feature questionnaire and hands back its answers', () => {
    expect(client).toContain("import { SetupQuestionnaire }")
    expect(client).toContain('onDone={')
    expect(read('src/admin/views/setup/SetupQuestionnaire.tsx')).toContain('onDone?: (answers: SetupAnswers) => void')
  })
  it('images, content and style guide upload inline to the media library', () => {
    expect(client).toContain('/api/admin-media-upload')
    expect(client).toContain('id="sw-images"')
    expect(client).toContain('id="sw-docs"')
    expect(client).toContain('id="sw-guide"')
  })
  it('references step lists example pages from the template libraries', () => {
    expect(client).toContain('/api/template-libraries')
    expect(client).toContain('likedPicked')
  })
  it('the page plan uses the shared provider list, Gemini included', async () => {
    const plan = read('src/app/(engage)/api/admin-setup-plan/route.ts')
    expect(plan).toContain('for (const provider of AI_PROVIDERS)')
    const { AI_PROVIDERS } = await import('@/features/ai/models')
    expect(AI_PROVIDERS).toEqual(expect.arrayContaining(['claude', 'openai', 'gemini']))
  })
  it('Domains links each extra website to the guided setup', () => {
    expect(read('src/features/domains/admin/DnsChecklist.tsx')).toContain('?site=')
    expect(read('src/app/(engage)/api/admin-domain-list/route.ts')).toContain('setupHref')
  })
})
