const base = import.meta.env.BASE_URL
const FORMAL = new Set(['work', 'it-work', 'it-school', 'interview', 'health'])

/** Who sits across the table: the boss for formal situations, the friend everywhere else. */
export const partnerArt = (category: string) => `${base}stickers/${FORMAL.has(category) ? 'boss' : 'friend'}.webp`
