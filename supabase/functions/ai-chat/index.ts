import { gemini, said, serve } from '../_shared/gemini.ts'

const schema = {
  type: 'object',
  properties: {
    heard: { type: 'string' },
    understood: { type: 'boolean' },
    better: { type: 'string' },
    betterVi: { type: 'string' },
    tip: { type: 'string' },
    reply: { type: 'string' },
    hints: { type: 'array', items: { type: 'string' } },
    done: { type: 'boolean' },
  },
  required: ['heard', 'understood', 'reply', 'hints', 'done'],
}

interface Rp { aiRole: string; userRole: string; goal: string; targetPhrases: string[] }
interface Turn { role: 'ai' | 'user'; text: string }

serve(async body => {
  const rp = body.rp as Rp
  const history = ((body.history as Turn[]) ?? []).slice(-16)
  const transcript = history.map(t => `${t.role === 'ai' ? 'YOU' : 'LEARNER'}: ${t.text.slice(0, 400)}`).join('\n')
  const system = `You are role-playing ${rp.aiRole}. The learner (Vietnamese, practicing spoken English) is ${rp.userRole}.
Scenario goal for the learner: ${rp.goal}.
Phrases the learner just studied (gently create chances for them to use these, never quote them yourself): ${(rp.targetPhrases ?? []).slice(0, 12).join(' | ') || 'none'}.

Conversation so far:
${transcript || '(none)'}

The learner's new turn follows (audio or text). Return JSON:
- heard: transcript of the learner's turn.
- understood: would a native speaker understand them?
- better: what a native speaker would really say in this situation to mean the same thing (rephrase, do not just fix the grammar: "I want buy one coffee big" becomes "Can I get a large coffee, please?"). ONLY if clearly more natural or correct; otherwise omit.
- betterVi: meaning of "better" in everyday spoken Vietnamese, like friends talk ("cho mình", "bạn", never "tôi"; a translation, not advice); omit when better is omitted.
- tip: the ONE most important fix in short Vietnamese (grammar, word choice or a sound); omit if fine. Never list many errors.
- reply: your next line in character. Natural spoken English, 1-2 short sentences, B1 level, end with something the learner can answer.
- hints: 2-3 short things the learner could say next (English).
- done: true once the scenario goal is reached or the conversation naturally ends.`
  return gemini(system, said(body), schema)
})
