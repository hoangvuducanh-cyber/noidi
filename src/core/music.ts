/**
 * Background music: an endless, generated "cổ phong" piece — plucked guzheng (Karplus-Strong), a xiao flute,
 * a soft drone and a long hall reverb, all on the Chinese yu-mode pentatonic (A C D E G). Nothing is downloaded,
 * every session plays a new variation, and there is no licensing to worry about.
 *
 * compose() is pure (seeded) and tested; the Web Audio part only renders its events.
 */

// ---------- composition (pure) ----------

export type Inst = 'zheng' | 'bass' | 'xiao' | 'bell' | 'pad'
export interface NoteEvent { beat: number; midi: number; dur: number; inst: Inst; vel: number; bend?: boolean }

/** Yu-mode pentatonic on A, from A2 up to A5. */
export const SCALE = [45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81]
const MEL_LO = SCALE.indexOf(57), MEL_HI = SCALE.indexOf(79) // top of the lead stays below A5: high plucks get piercing over time
/** Chord roots per 2-bar block (A, G, C, D, E minor-ish colours), several progressions to vary sections. */
const PROGRESSIONS = [[45, 43, 48, 50], [45, 50, 52, 45], [45, 48, 43, 45], [50, 48, 45, 45]]
// Sparse on purpose: long notes and room to breathe so it can play for an hour without tiring the ear.
const RHYTHMS = [[2, 2], [3, 1], [4], [1, 3], [2, 1, 1], [1.5, 0.5, 2]]
export const BEATS_PER_BAR = 4
export const BARS_PER_SECTION = 8

export type Rng = () => number
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pick = <T,>(r: Rng, xs: readonly T[]) => xs[Math.floor(r() * xs.length)]
const inScale = (m: number) => SCALE.includes(((m - 45) % 12 + 12) % 12 + 45) // pitch class check
const chordTones = (root: number) => [root, root + 7, root + 12, root + 3, root + 4].filter(inScale).map(m => m % 12)

/**
 * One section (8 bars). Section parity alternates the lead: even = guzheng melody, odd = xiao melody over sparse
 * guzheng arpeggios. Returns events with beats relative to the section start.
 */
export function composeSection(r: Rng, section: number): NoteEvent[] {
  const ev: NoteEvent[] = []
  const prog = pick(r, PROGRESSIONS)
  const xiaoLead = section % 2 === 1
  let idx = MEL_LO + 3 + Math.floor(r() * 3) // melody position in SCALE
  // Signature guzheng glissando opening every other section.
  if (section % 4 === 0) {
    const start = MEL_LO - 2 + Math.floor(r() * 3)
    for (let i = 0; i < 9; i++) ev.push({ beat: i * 0.09, midi: SCALE[Math.min(start + i, SCALE.length - 1)], dur: 2, inst: 'zheng', vel: 0.18 + i * 0.025 })
  }
  for (let bar = 0; bar < BARS_PER_SECTION; bar++) {
    const b0 = bar * BEATS_PER_BAR
    const root = prog[Math.floor(bar / 2) % prog.length]
    const tones = chordTones(root)
    if (bar % 2 === 0) ev.push({ beat: b0, midi: root, dur: 8, inst: 'pad', vel: 0.5 })
    // Left hand: gentle broken chord (root, fifth/octave, tenth) on eighths, thinner under the xiao.
    const arp = [root, inScale(root + 7) ? root + 7 : root + 12, root + 12, inScale(root + 15) ? root + 15 : root + 16].filter(inScale)
    const steps = xiaoLead ? [0, 2] : [0, 1.5, 2.5]
    steps.forEach((s, i) => ev.push({ beat: b0 + s, midi: arp[i % arp.length], dur: 2, inst: 'bass', vel: i === 0 ? 0.42 : 0.24 + r() * 0.08 }))
    // Lead
    const phraseEnd = bar % 2 === 1
    const rhythm = xiaoLead ? pick(r, [[4], [2, 2], [3, 1], [1, 3]]) : pick(r, RHYTHMS)
    // Every fourth bar the lead rests completely: silence is part of cổ phong.
    if (bar % 4 === 2 && r() < 0.6) continue
    let t = 0
    rhythm.forEach((d, i) => {
      const last = i === rhythm.length - 1
      if (!xiaoLead && !last && r() < 0.25) { t += d; return } // breathing rest
      idx = Math.max(MEL_LO, Math.min(MEL_HI - 1, idx + pick(r, [-1, -1, 1, 1, 0, 0, -2, 2])))
      // Strong beats and phrase ends settle on chord tones.
      if ((t === 0 || (phraseEnd && last))) {
        for (let k = 0; k < 3 && !tones.includes(SCALE[idx] % 12); k++) idx += r() < 0.5 ? 1 : -1
        idx = Math.max(MEL_LO, Math.min(MEL_HI - 1, idx))
      }
      const midi = SCALE[idx]
      const beat = b0 + t
      if (xiaoLead) {
        ev.push({ beat, midi, dur: d * 0.95, inst: 'xiao', vel: 0.42 + r() * 0.15 })
      } else if (d >= 3 && r() < 0.12) {
        // Tremolo (lún chỉ) on long notes: fast repeated plucks that swell then fade.
        const n = Math.floor(d / 0.125)
        for (let j = 0; j < n; j++) ev.push({ beat: beat + j * 0.125, midi, dur: 0.4, inst: 'zheng', vel: 0.15 + 0.2 * Math.sin((j / n) * Math.PI) })
      } else {
        ev.push({ beat, midi, dur: d, inst: 'zheng', vel: 0.4 + r() * 0.2, bend: d >= 2 && r() < 0.25 })
      }
      t += d
    })
    if (r() < 0.06) ev.push({ beat: b0 + pick(r, [1, 2.5, 3]), midi: SCALE[MEL_HI - pick(r, [0, 1, 2])], dur: 3, inst: 'bell', vel: 0.18 })
  }
  return ev
}

// ---------- rendering (Web Audio) ----------

const TEMPO = 56 // bpm, slow and calm
const SPB = 60 / TEMPO
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)

function ksBuffer(ctx: BaseAudioContext, midi: number): { buf: AudioBuffer; rate: number } {
  const sr = ctx.sampleRate, f = hz(midi)
  const N = Math.max(2, Math.floor(sr / f - 0.5))
  const len = Math.floor(sr * (midi < 50 ? 4 : 3))
  const buf = ctx.createBuffer(1, len, sr)
  const y = buf.getChannelData(0)
  // Excitation: soft (low-passed) noise burst = a finger pluck rather than a pick.
  let prev = 0
  for (let i = 0; i < N; i++) { const n = Math.random() * 2 - 1; prev = prev * 0.75 + n * 0.25; y[i] = prev }
  const decay = midi < 55 ? 0.9985 : midi < 67 ? 0.9978 : 0.9965
  for (let i = N; i < len; i++) y[i] = decay * 0.5 * (y[i - N] + y[i - N - 1 < 0 ? 0 : i - N - 1])
  let peak = 0
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(y[i]))
  if (peak > 0) for (let i = 0; i < len; i++) y[i] /= peak
  return { buf, rate: f / (sr / (N + 0.5)) } // correct the integer delay-line tuning
}

function impulse(ctx: BaseAudioContext, seconds = 3.4) {
  const sr = ctx.sampleRate, len = Math.floor(sr * seconds)
  const b = ctx.createBuffer(2, len, sr)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6
  }
  return b
}

export class MusicEngine {
  readonly ctx: BaseAudioContext
  readonly out: GainNode
  private dry: GainNode
  private wet: GainNode
  private plucks = new Map<number, { buf: AudioBuffer; rate: number }>()
  private noise: AudioBuffer

  constructor(ctx: BaseAudioContext, dest: AudioNode = ctx.destination) {
    this.ctx = ctx
    this.out = ctx.createGain()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18; comp.ratio.value = 3
    this.out.connect(comp).connect(dest)
    this.dry = ctx.createGain(); this.dry.gain.value = 0.7; this.dry.connect(this.out)
    const verb = ctx.createConvolver(); verb.buffer = impulse(ctx)
    this.wet = ctx.createGain(); this.wet.gain.value = 0.6
    this.wet.connect(verb).connect(this.out)
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const n = this.noise.getChannelData(0)
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1
  }

  private bus(pan: number, send = 0.35) {
    const p = this.ctx.createStereoPanner(); p.pan.value = pan
    const s = this.ctx.createGain(); s.gain.value = send
    p.connect(this.dry); p.connect(s).connect(this.wet)
    return p
  }

  private pluck(e: NoteEvent, at: number, gain: number, pan: number) {
    let k = this.plucks.get(e.midi)
    if (!k) { k = ksBuffer(this.ctx, e.midi); this.plucks.set(e.midi, k) }
    const src = this.ctx.createBufferSource(); src.buffer = k.buf
    if (e.bend) { // press-bend from a whole tone below, the classic guzheng ornament
      src.playbackRate.setValueAtTime(k.rate * 2 ** (-2 / 12), at)
      src.playbackRate.linearRampToValueAtTime(k.rate, at + 0.16)
    } else src.playbackRate.value = k.rate
    const g = this.ctx.createGain()
    const end = at + Math.max(0.5, e.dur * SPB) + 1.2
    g.gain.setValueAtTime(gain * e.vel, at)
    g.gain.setTargetAtTime(0, at + e.dur * SPB, 0.5)
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = e.inst === 'bass' ? 1100 : 2400
    src.connect(lp).connect(g).connect(this.bus(pan))
    src.start(at); src.stop(end)
  }

  private xiao(e: NoteEvent, at: number) {
    const ctx = this.ctx, f = hz(e.midi), len = e.dur * SPB
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f
    const vib = ctx.createOscillator(); vib.frequency.value = 5.2
    const vg = ctx.createGain(); vg.gain.setValueAtTime(0, at); vg.gain.linearRampToValueAtTime(f * 0.004, at + Math.min(0.6, len * 0.5))
    vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency)
    const m2 = ctx.createGain(); m2.gain.value = 0.18
    const g = ctx.createGain()
    const peak = 0.16 * e.vel
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.3)
    g.gain.setValueAtTime(peak * 0.85, at + Math.max(0.15, len - 0.25)); g.gain.linearRampToValueAtTime(0, at + len + 0.2)
    // Breath: band-passed noise riding the same envelope.
    const br = ctx.createBufferSource(); br.buffer = this.noise; br.loop = true
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 1.2
    const bg = ctx.createGain(); bg.gain.value = 0.07
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1900
    const bus = this.bus(-0.15, 0.55)
    o.connect(g); o2.connect(m2).connect(g); br.connect(bp).connect(bg).connect(g)
    g.connect(lp).connect(bus)
    for (const n of [o, o2, vib, br]) { n.start(at); n.stop(at + len + 0.3) }
  }

  private pad(e: NoteEvent, at: number) {
    const ctx = this.ctx, len = e.dur * SPB
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.05 * e.vel, at + 1.8)
    g.gain.setValueAtTime(0.05 * e.vel, at + len - 0.4); g.gain.linearRampToValueAtTime(0, at + len + 1.6)
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520
    g.connect(lp).connect(this.bus(0, 0.6))
    for (const [m, det] of [[e.midi - 12, -4], [e.midi - 12, 4], [e.midi - 5, 0]] as const) {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = det
      o.connect(g); o.start(at); o.stop(at + len + 1.7)
    }
  }

  private bell(e: NoteEvent, at: number) {
    const ctx = this.ctx, f = hz(e.midi)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.07 * e.vel, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 3)
    g.connect(this.bus(0.4, 0.8))
    for (const [ratio, amp] of [[1, 1], [2.76, 0.4], [5.4, 0.15]]) {
      const o = ctx.createOscillator(); o.frequency.value = f * ratio
      const a = ctx.createGain(); a.gain.value = amp
      o.connect(a).connect(g); o.start(at); o.stop(at + 3)
    }
  }

  play(e: NoteEvent, at: number) {
    const jitter = (Math.random() - 0.5) * 0.012
    const t = Math.max(this.ctx.currentTime, at + jitter)
    if (e.inst === 'zheng') this.pluck(e, t, 0.32, 0.18 + (e.midi - 64) / 60)
    else if (e.inst === 'bass') this.pluck(e, t, 0.2, -0.25)
    else if (e.inst === 'xiao') this.xiao(e, t)
    else if (e.inst === 'pad') this.pad(e, t)
    else this.bell(e, t)
  }

  /** Schedule a whole section starting at `at` (seconds); returns its length in seconds. */
  section(r: Rng, n: number, at: number): number {
    for (const e of composeSection(r, n)) this.play(e, at + e.beat * SPB)
    return BARS_PER_SECTION * BEATS_PER_BAR * SPB
  }
}

// ---------- app-level player ----------

const KEY = 'music'
const VOLUME = 1.1
let ac: AudioContext | undefined
let engine: MusicEngine | undefined
let timer: ReturnType<typeof setInterval> | undefined
let nextAt = 0, sectionNo = 0
let rng: Rng = mulberry32(Date.now())
let duckLevel = 1
let hushed = 0
const listeners = new Set<() => void>()

export const musicOn = () => localStorage.getItem(KEY) !== 'off'
export function onMusicChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f) } }

function applyGain(ramp = 0.6) {
  if (!ac || !engine) return
  const g = engine.out.gain
  g.cancelScheduledValues(ac.currentTime)
  g.setTargetAtTime(VOLUME * duckLevel * (musicOn() && !hushed ? 1 : 0), ac.currentTime, ramp / 3)
}

function start() {
  if (!musicOn() || document.hidden) return
  if (!ac) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    ac = new Ctx()
    engine = new MusicEngine(ac)
    engine.out.gain.value = 0
  }
  void ac.resume()
  applyGain(2.5) // fade in
  if (!timer) {
    nextAt = Math.max(nextAt, ac.currentTime + 0.3)
    timer = setInterval(() => {
      if (!ac || !engine) return
      while (nextAt < ac.currentTime + 4) nextAt += engine.section(rng, sectionNo++, nextAt)
    }, 1000)
  }
}

function stop(fade = 0.8) {
  if (!ac) return
  applyGain(fade)
  if (timer) { clearInterval(timer); timer = undefined }
  const c = ac
  setTimeout(() => { if (!timer) { void c.suspend(); nextAt = 0 } }, fade * 1000 + 200)
}

export function setMusicOn(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off')
  if (on) { rng = mulberry32(Date.now()); start() } else stop()
  listeners.forEach(f => f())
}

/** Lower the music under the speaking voice, silence it while the mic records. */
export function duckMusic(mode: 'normal' | 'speech' | 'mute') {
  duckLevel = mode === 'normal' ? 1 : mode === 'speech' ? 0.25 : 0
  applyGain(mode === 'normal' ? 1.2 : 0.15)
}

/** Keep the music silent while a screen with its own sound (video) is open. Returns the release. */
export function hushMusic() {
  hushed++
  applyGain(0.4)
  return () => { hushed--; applyGain(1.5) }
}

/** Call once at startup: begins on the first tap (browsers need a gesture) and pauses in the background. */
export function initMusic() {
  if (typeof window === 'undefined') return
  // iOS only unlocks audio inside some gestures, so keep listening until the context really runs.
  const first = () => {
    start()
    if (ac?.state === 'running' || !musicOn()) for (const t of ['pointerdown', 'touchend', 'click']) window.removeEventListener(t, first)
  }
  for (const t of ['pointerdown', 'touchend', 'click']) window.addEventListener(t, first)
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(0.2); else if (ac) start() })
}
