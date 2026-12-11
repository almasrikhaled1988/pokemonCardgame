import { expect, it } from 'vitest'
import { renderCue } from '../../services/soundService'
import { IMPACT_MS } from '../../services/battleTiming'

it.each(['fire', 'grass', 'water', 'psychic', 'fighting', 'electric'])(
  'renders a %s attack with headroom at impact',
  (type) => {
    const rate = 48000
    const samples = renderCue('attack-' + type, rate)
    const hit = (rate * IMPACT_MS) / 1000
    const peak = (buffer: Float32Array) => buffer.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
    expect(peak(samples.slice(0, hit))).toBeGreaterThan(0.01)
    expect(peak(samples.slice(hit, hit + rate * 0.16))).toBeGreaterThan(0.04)
    expect(peak(samples) * 0.5).toBeLessThan(1)
    expect(Math.abs(samples[samples.length - 1]!)).toBeLessThan(0.01)
  },
)
