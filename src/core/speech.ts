/** Text-to-speech with the device's English voice (iPhone voices are good). */
let voice: SpeechSynthesisVoice | undefined
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en'))
  voice = vs.find(v => /Samantha|Ava|Google US|en-US/i.test(v.name + v.lang)) ?? vs[0]
}
if (typeof speechSynthesis !== 'undefined') { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice }

export function speak(text: string, rate = 1): Promise<void> {
  return new Promise(resolve => {
    if (typeof speechSynthesis === 'undefined') return resolve()
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'en-US'; u.rate = rate; if (voice) u.voice = voice
    u.onend = () => resolve(); u.onerror = () => resolve()
    speechSynthesis.speak(u)
  })
}

/** Microphone recording. iOS Safari records audio/mp4; others webm. */
export interface Recording { blob: Blob; mime: string; url: string }
export async function startRecording(): Promise<{ stop: () => Promise<Recording> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(m => MediaRecorder.isTypeSupported(m)) ?? ''
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
  const parts: Blob[] = []
  rec.ondataavailable = e => e.data.size && parts.push(e.data)
  rec.start()
  return {
    stop: () => new Promise(resolve => {
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop())
        const blob = new Blob(parts, { type: rec.mimeType || mime })
        resolve({ blob, mime: blob.type, url: URL.createObjectURL(blob) })
      }
      rec.stop()
    }),
  }
}
