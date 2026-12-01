const prev = (day: string) => {
  const d = new Date(day + 'T12:00:00')
  d.setDate(d.getDate() - 1)
  return d.toISOString().slice(0, 10)
}

/** Consecutive active days ending today (or yesterday, if today isn't done yet). */
export function streak(activeDays: string[], today: string): number {
  const set = new Set(activeDays)
  let d = set.has(today) ? today : prev(today)
  let n = 0
  while (set.has(d)) { n++; d = prev(d) }
  return n
}
