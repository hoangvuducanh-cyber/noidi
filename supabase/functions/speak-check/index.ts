import { gemini, said, serve } from '../_shared/gemini.ts'

const schema = {
  type: 'object',
  properties: {
    heard: { type: 'string' },
    score: { type: 'number' },
    wrongWords: { type: 'array', items: { type: 'string' } },
    tip: { type: 'string' },
    understood: { type: 'boolean' },
  },
  required: ['heard', 'score', 'wrongWords', 'understood'],
}

serve(async body => {
  const target = String(body.target ?? '').slice(0, 300)
  const mode = body.mode === 'translate' ? 'translate' : 'repeat'
  const system = `You coach a Vietnamese learner who wants to SPEAK everyday English. Target sentence: "${target}".
${mode === 'repeat'
    ? 'The learner tried to repeat it exactly (shadowing). Judge pronunciation and completeness.'
    : 'The learner saw the Vietnamese meaning and tried to say it in English. Any natural wording with the same meaning counts.'}
Return JSON:
- heard: exactly what you heard/read (English transcript).
- score: 0..1 how close/natural it is.
- wrongWords: words from the target that were missing or clearly mispronounced (max 4, lowercase).
- understood: would a native speaker understand the intended meaning without effort?
- tip: ONE short, encouraging tip in Vietnamese about the single most important fix (omit if perfect). Mention a sound (e.g. ending /s/, /θ/) when pronunciation is the issue.`
  return gemini(system, said(body), schema)
})
