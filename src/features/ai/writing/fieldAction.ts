/** One writing action on selected text, through the shared writing rules, key and monthly spend cap. Server only. */

import { actionPrompt, type AiAction } from '@/features/writing/aiActions'

import { runWritingPrompt, type FieldDraft } from './fieldDraft'

export const runAction = (action: AiAction, text: string, userId: string | null, goals = ''): Promise<FieldDraft> =>
  runWritingPrompt(actionPrompt(action, text, goals), { tokens: 1800, max: 12_000 }, userId)
