/** The mascot's name lives here only. Captions and labels take it as {name}. */
export const MASCOT_NAME = 'Kira'

export const MASCOT_POSES = ['dancing', 'mind-blown', 'chefs-kiss', 'deal-with-it', 'flexing', 'party-hat', 'happy-tears', 'rocket', 'all-fine'] as const
export type MascotPose = (typeof MASCOT_POSES)[number]
