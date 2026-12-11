import { IMPACT_MS } from './battleTiming'

// Original, mono sound effects. Render the short clips at the device sample rate
// so playback only needs one source per cue, even for a shower of sparks.
const random = () => Math.random() * 2 - 1
const tau = 2 * Math.PI
const between = (lo: number, hi: number) => lo + Math.random() * (hi - lo)
const lengths: Record<string, number> = {
  click: 0.16,
  hover: 0.11,
  select: 0.4,
  error: 0.45,
  draw: 0.28,
  'play-card': 0.26,
  'turn-end': 0.52,
  start: 0.89,
  victory: 1.55,
  defeat: 1.18,
  evolve: 1.08,
}

export function renderCue(key: string, rate: number) {
  const data = new Float32Array(Math.ceil(rate * (lengths[key] ?? 0.84)))
  function layer(start: number, duration: number, sample: (t: number, u: number) => number) {
    const first = Math.round(start * rate)
    const count = Math.min(data.length - first, Math.ceil(duration * rate))
    for (let i = 0; i < count; i++) {
      const end = Math.min(1, (count - i) / (0.012 * rate))
      data[first + i] = data[first + i]! + sample(i / rate, i / count) * end
    }
  }

  // A damped loop of randomly excited string. Higher harmonics decay first.
  function pluck(at: number, hz: number, volume: number, duration = 0.48) {
    const size = Math.round(rate / (hz * between(0.995, 1.005)) - 0.5)
    const line = new Float32Array(size)
    let mean = 0
    for (let i = 0; i < size; i++) {
      line[i] = random()
      mean += line[i]! / size
    }
    for (let i = 0; i < size; i++) line[i] = line[i]! - mean
    let pos = 0,
      previous = 0,
      body = 0
    layer(at, duration, (t, u) => {
      const current = line[pos]!
      line[pos] = 0.498 * (previous + current)
      previous = current
      pos = (pos + 1) % size
      body += 0.34 * (current - body)
      return volume * body * Math.min(1, t / 0.004) * Math.exp(-3.8 * u)
    })
  }
  // Two moving low-pass filters give a soft band of air, paper or spray.
  function air(at: number, duration: number, from: number, to: number, gain: number, attack = 0.16) {
    let high = 0,
      low = 0
    const a = 1 - Math.exp((-tau * from) / rate),
      b = 1 - Math.exp((-tau * to) / rate)
    layer(at, duration, (_, u) => {
      const cutoff = a + (b - a) * u
      high += cutoff * (random() - high)
      low += cutoff * 0.22 * (high - low)
      const env = Math.min(1, u / attack) * Math.pow(1 - u, 1.6)
      return (high - low) * gain * env
    })
  }
  // Resonance of a hollow object, or a bubble when the pitch rises.
  function pop(at: number, duration: number, from: number, to: number, gain: number) {
    let phase = 0
    layer(at, duration, (t, u) => {
      phase += (tau * (to + (from - to) * Math.exp(-u * 5))) / rate
      return gain * Math.sin(phase) * Math.min(1, t / 0.002) * Math.exp(-5 * u)
    })
  }
  function tap(at: number, gain: number, hz = 315) {
    const f = hz * between(0.93, 1.07)
    air(at, 0.05, 2800, 600, gain * 0.45, 0.04)
    pop(at, 0.086, f * 1.14, f, gain * 0.64)
    pop(at, 0.048, f * 2.7, f * 2.5, gain * 0.18)
  }
  function melody(notes: number[], gap: number, gain = 0.62) {
    notes.forEach((f, i) => pluck(i * gap + between(0, 0.009), f, gain * between(0.78, 1), 0.68))
  }

  const hit = IMPACT_MS / 1000
  switch (key) {
    case 'hover':
      tap(0, 0.14, 540)
      break
    case 'click':
      tap(0, 0.3)
      break
    case 'select':
      tap(0, 0.2)
      pluck(0.01, 440, 0.6, 0.36)
      break
    case 'error':
      tap(0, 0.32, 250)
      tap(0.105, 0.22, 195)
      break
    case 'play-card':
      air(0, 0.15, 2350, 800, 0.36)
      tap(0.085, 0.35, 180)
      break
    case 'draw':
      air(0, 0.15, 820, 3200, 0.34, 0.45)
      air(0.06, 0.19, 3400, 730, 0.25)
      break
    case 'attack-fire':
      air(0, 0.52, 270, 1800, 1.45, 0.48)
      air(hit - 0.04, 0.57, 1000, 145, 1.45, 0.12)
      pop(hit, 0.36, 139, 56, 0.32)
      for (let i = 0; i < 24; i++)
        air(
          between(0.1, 0.65),
          between(0.014, 0.067),
          between(2200, 6200),
          760,
          between(0.09, 0.34),
          0.05,
        )
      break
    case 'attack-water':
      air(0, 0.38, 420, 2100, 0.75, 0.5)
      air(hit - 0.02, 0.53, 3200, 550, 0.78)
      for (let i = 0; i < 14; i++) {
        const f = between(340, 1400)
        pop(between(0.13, 0.62), between(0.04, 0.13), f, f * 1.72, between(0.04, 0.15))
      }
      break
    case 'attack-grass':
      for (let i = 0; i < 18; i++)
        air(between(0, 0.51), between(0.08, 0.2), between(1000, 2900), 5300, 0.31, 0.38)
      tap(hit, 0.32, 248)
      pluck(hit + 0.055, 523, 0.38)
      break
    case 'attack-electric':
      air(0, 0.3, 800, 5400, 0.62, 0.7)
      for (let i = 0; i < 12; i++) air(between(0.1, 0.39), between(0.016, 0.052), 6400, 550, 0.45, 0.05)
      pop(hit, 0.23, 226, 76, 0.38)
      air(hit, 0.4, 1600, 120, 1.1, 0.04)
      break
    case 'attack-psychic':
      air(0, 0.76, 290, 1730, 0.74, 0.36)
      melody([330, 494, 659, 988, 1318], 0.066, 0.52)
      pop(hit, 0.46, 295, 247, 0.16)
      break
    case 'attack-fighting':
    case 'attack-normal':
    case 'attack-neutral':
      air(0, 0.32, 250, 1650, 1, 0.6)
      tap(hit, 0.49, 203)
      pop(hit, 0.35, 162, 54, 0.43)
      air(hit, 0.3, 2200, 180, 1.2, 0.03)
      for (let i = 0; i < 5; i++) tap(between(0.35, 0.55), 0.11, between(200, 510))
      break
    case 'damage':
      tap(0, 0.38, 152)
      break
    case 'ko':
      air(0, 0.38, 920, 140, 0.9)
      tap(0.155, 0.32, 127)
      break
    case 'energy':
      melody([392, 587], 0.065)
      break
    case 'heal':
      melody([440, 554, 659], 0.085)
      break
    case 'evolve':
      melody([294, 440, 587, 740, 880], 0.095)
      break
    case 'prize':
      melody([659, 988], 0.09, 0.45)
      break
    case 'turn-end':
      melody([392, 330], 0.1, 0.38)
      break
    case 'start':
      melody([294, 370, 440, 587], 0.1)
      break
    case 'victory':
      melody([294, 440, 587, 740, 659, 880, 1175], 0.146, 0.85)
      break
    case 'defeat':
      melody([392, 330, 294, 262], 0.18, 0.5)
      break
  }

  // Short, quiet room reflections soften the transients without a long echo.
  for (const ms of [19, 37, 61]) {
    const delay = Math.round((ms * rate) / 1000)
    for (let i = delay; i < data.length; i++) data[i] = data[i]! + 0.11 * data[i - delay]!
  }
  return data
}

class SoundService {
  private ctx?: AudioContext
  private master?: GainNode
  private muted = false
  private volume = 0.5
  private last = new Map<string, number>()
  private impactEnd = 0

  private audio() {
    if (typeof window === 'undefined') return
    if (!this.ctx) {
      try {
        const Ctor =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Ctor) return
        const ctx = new Ctor()
        const master = ctx.createGain()
        master.gain.value = this.volume
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -12
        limiter.ratio.value = 5
        master.connect(limiter).connect(ctx.destination)
        this.ctx = ctx
        this.master = master
      } catch {
        return
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
    return this.ctx
  }

  play(key: string) {
    if (this.muted) return
    const ctx = this.audio()
    if (!ctx || !this.master) return
    const now = ctx.currentTime
    if (now - (this.last.get(key) ?? -1) < 0.06) return
    this.last.set(key, now)
    // Keep auto-draw and reward cues out of the attack's foreground.
    if (key === 'draw' && now < this.impactEnd) return
    if (key.startsWith('attack-')) this.impactEnd = now + IMPACT_MS / 1000 + 0.1
    const offset: Record<string, number> = { ko: 0, prize: 0.13, victory: 0.35, defeat: 0.35 }
    const start = key in offset && now < this.impactEnd ? this.impactEnd + offset[key]! : now
    const samples = renderCue(key, ctx.sampleRate)
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate)
    buffer.copyToChannel(samples, 0)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(this.master)
    source.start(start)
  }
  playAttack(element: string) {
    this.play('attack-' + element)
  }
  toggleMute() {
    this.muted = !this.muted
    this.updateVolume()
    return this.muted
  }
  isMuted() {
    return this.muted
  }
  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v))
    this.updateVolume()
  }
  private updateVolume() {
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.008)
  }
}
export const soundService = new SoundService()
