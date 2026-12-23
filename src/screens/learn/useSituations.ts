import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadDeckIndex } from '../../core/content'
import type { SituationMeta } from '../../core/types'
import { CATEGORY_ORDER } from './categories'

export interface SituationGroup { category: string; items: SituationMeta[] }

/** The situation list, grouped by topic; the learner's own topics come first. */
export function useSituations(preferred: string[]) {
  const [situations, setSituations] = useState<SituationMeta[] | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(() => {
    setFailed(false)
    loadDeckIndex().then(d => setSituations(d.situations), () => setFailed(true))
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [load])
  const groups = useMemo<SituationGroup[]>(() => {
    const rank = (c: string) => (preferred.includes(c) ? 0 : 100) + (CATEGORY_ORDER as readonly string[]).indexOf(c)
    const cats = [...new Set((situations ?? []).map(s => s.category))].sort((a, b) => rank(a) - rank(b))
    return cats.map(category => ({ category, items: (situations ?? []).filter(s => s.category === category) }))
  }, [situations, preferred])
  return { situations, groups, failed, reload: load }
}
