/**
 * Client for the AI edge functions (Supabase). The Gemini key lives only on the server.
 * Without VITE_SUPABASE_URL the app runs on a local mock so every screen still works offline.
 */
const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const aiEnabled = !!URL_

export interface Turn { role: 'ai' | 'user'; text: string }
export interface Roleplay { aiRole: string; userRole: string; goal: string; targetPhrases: string[] }

/** What the AI returns after each user turn. */
export interface Feedback {
  heard: string          // transcript of what the user said
  understood: boolean    // would a native speaker get it?
  better?: string        // how a native would say it (only if notably better)
  tip?: string           // the ONE most important fix, in Vietnamese
  reply: string          // the AI character's next line
  hints: string[]        // 2-3 things the user could say next
  done?: boolean         // goal reached
}
export interface SpeakCheck { heard: string; score: number; wrongWords: string[]; tip?: string; understood: boolean }

async function blobToBase64(b: Blob) {
  const buf = new Uint8Array(await b.arrayBuffer())
  let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(s)
}

async function call<T>(fn: string, body: unknown): Promise<T> {
  const r = await fetch(`${URL_}/functions/v1/${fn}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${ANON}`, apikey: ANON ?? '' },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error((await r.text()) || `AI lỗi ${r.status}`)
  return r.json()
}

type Said = { audio: Blob } | { text: string }
const payload = async (said: Said) =>
  'audio' in said ? { audio: await blobToBase64(said.audio), mime: said.audio.type } : { text: said.text }

/** Shadowing / Việt→Anh: compare what was said with the target sentence. */
export async function checkSpeech(target: string, said: Said, mode: 'repeat' | 'translate'): Promise<SpeakCheck> {
  if (!aiEnabled) {
    const heard = 'text' in said ? said.text : target
    const { diff } = await import('./text')
    const d = diff(target, heard)
    return { heard, score: d.score, wrongWords: d.marks.filter(m => !m.ok).map(m => m.word), understood: d.score > 0.6 }
  }
  return call('speak-check', { target, mode, ...(await payload(said)) })
}

/** One roleplay / free-talk turn. history excludes the current user turn. */
export async function chatTurn(rp: Roleplay, history: Turn[], said: Said): Promise<Feedback> {
  if (!aiEnabled) {
    const heard = 'text' in said ? said.text : '(ghi âm — cần bật AI để nghe)'
    return { heard, understood: true, reply: 'Sure! (Chế độ thử: chưa kết nối AI.)', hints: rp.targetPhrases.slice(0, 3), done: history.length >= 6 }
  }
  return call('ai-chat', { rp, history, ...(await payload(said)) })
}

/** Meaning of a word/phrase for a Vietnamese learner, with everyday examples. */
export interface Definition { term: string; ipa?: string; vi: string; examples: { en: string; vi: string }[]; collocations: string[] }
export async function define(term: string, context?: string): Promise<Definition> {
  if (!aiEnabled) return { term, vi: '(cần bật AI để tra nghĩa)', examples: [], collocations: [] }
  return call('define-word', { term, context })
}
