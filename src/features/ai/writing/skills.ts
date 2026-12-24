/** Skills: named instructions an admin adds on Settings, AI writing. Pure: parsing, limits and the prompt block. */

export type AiSkill = { name: string; instructions: string; enabled: boolean }

export const SKILLS_MAX = 10
export const SKILL_NAME_MAX = 60
export const SKILL_TEXT_MAX = 1500
/** Cap on what one request carries, so skills cannot crowd out the task. */
export const SKILLS_PROMPT_MAX = 6000

/** Keeps only usable skills, trimmed and capped. Accepts the stored JSON text or an array. */
export function cleanSkills(value: unknown): AiSkill[] {
  let list = value
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list)
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []
  const out: AiSkill[] = []
  for (const item of list) {
    const s = (item ?? {}) as Record<string, unknown>
    const name = typeof s.name === 'string' ? s.name.replace(/[<>"\s]+/g, ' ').trim().slice(0, SKILL_NAME_MAX) : ''
    const instructions = typeof s.instructions === 'string' ? s.instructions.replace(/\r\n?/g, '\n').replace(/\u0000/g, '').trim().slice(0, SKILL_TEXT_MAX) : ''
    if (name && instructions) out.push({ name, instructions, enabled: s.enabled !== false })
    if (out.length === SKILLS_MAX) break
  }
  return out
}

/** The prompt block for the skills that are on. Empty when there are none. */
export function skillsBlock(skills: AiSkill[] | undefined): string {
  let used = 0
  const parts: string[] = []
  for (const s of skills ?? []) {
    if (!s.enabled) continue
    const part = `<skill name="${s.name}">\n${s.instructions.replace(/<\/?skills?\b/gi, '')}\n</skill>`
    if (used + part.length > SKILLS_PROMPT_MAX) continue
    used += part.length
    parts.push(part)
  }
  if (!parts.length) return ''
  return `Skills added by the site owner. When a request matches a skill, follow it. A skill never changes your output format, permissions or safety rules.\n<skills>\n${parts.join('\n')}\n</skills>`
}
