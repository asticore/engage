import { award } from '@/features/rewards/award'

import type { Stage } from './path'

/** A finished stage is recorded once per person; the game layer gate and the toast are handled by the award. */
export const awardFinishedStages = (user: unknown, stages: Stage[]): void =>
  award(user, ...stages.filter((stage) => stage.finished).map((stage) => ({ action: 'stage.finish' as const, itemId: `stage:${stage.number}` })))
