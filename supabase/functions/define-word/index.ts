import { gemini, serve } from '../_shared/gemini.ts'

const schema = {
  type: 'object',
  properties: {
    term: { type: 'string' },
    ipa: { type: 'string' },
    vi: { type: 'string' },
    examples: { type: 'array', items: { type: 'object', properties: { en: { type: 'string' }, vi: { type: 'string' } }, required: ['en', 'vi'] } },
    collocations: { type: 'array', items: { type: 'string' } },
  },
  required: ['term', 'vi', 'examples', 'collocations'],
}

serve(async body => {
  const term = String(body.term ?? '').slice(0, 80)
  const context = String(body.context ?? '').slice(0, 300)
  if (!term.trim()) throw new Error('Thiếu từ cần tra')
  const system = `Explain an English word/phrase to a Vietnamese learner who wants to SPEAK everyday English.
Return JSON: term (base form), ipa (US), vi (short natural Vietnamese meaning${context ? ' as used in the context' : ''}),
examples (2 short everyday spoken sentences with natural Vietnamese), collocations (3-5 common spoken combinations).`
  return gemini(system, [{ text: `Term: "${term}"${context ? `\nContext: "${context}"` : ''}` }], schema)
})
