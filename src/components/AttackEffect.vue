<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { EFFECT_MS, IMPACT_MS } from '../services/battleTiming'
import type { ElementType } from '../types'

const props = defineProps<{ element: ElementType | 'neutral'; target: string }>()
const canvas = ref<HTMLCanvasElement>()
let frame = 0
onBeforeUnmount(() => cancelAnimationFrame(frame))

const circle = Math.PI * 2
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const flame = new Path2D(
  'M0 10 C-13 9 -10 -3 -5 -8 Q-6 -3 -3 -2 Q2 -7 0 -18 Q8 -12 6 -3 L9 -7 Q14 8 0 10',
)
const leaf = new Path2D('M-12 0 Q0 -13 12 0 Q0 13 -12 0')
const spark = new Path2D('M0 -12 Q1 -2 9 0 Q1 2 0 12 Q-1 2 -9 0 Q-1 -2 0 -12')
const drop = new Path2D('M0 -11 Q-13 8 0 9 Q13 8 0 -11')
const palette = {
  fire: ['#ff4113', '#ff9c12', '#fff48a'],
  water: ['#0779d3', '#20ceff', '#eaffff'],
  grass: ['#167c41', '#74d742', '#e8ff80'],
  electric: ['#fb8e0b', '#ffea28', '#fffde8'],
  psychic: ['#7844ed', '#e474ff', '#ffefff'],
  fighting: ['#d34524', '#ff9f35', '#fff49a'],
  neutral: ['#61789d', '#aae2ff', '#ffffff'],
} as const
onMounted(() => {
  const el = canvas.value
  const context = el?.getContext('2d')
  const board = el?.parentElement
  if (!el || !context || !board) return
  const ctx = context
  const bounds = board.getBoundingClientRect()
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  el.width = bounds.width * dpr
  el.height = bounds.height * dpr
  ctx.scale(dpr, dpr)
  const fighters = Array.from(board.querySelectorAll<HTMLElement>('[data-player]'))
  function center(target: boolean) {
    const side = fighters.find((s) => (s.dataset.player === props.target) === target)
    const box = side?.querySelector('.portrait')?.getBoundingClientRect()
    return box && { x: box.left + box.width / 2 - bounds.left, y: box.top + box.height / 2 - bounds.top }
  }
  const source = center(false),
    destination = center(true)
  if (!source || !destination) return
  const a = source,
    b = destination
  const kind = props.element
  const [dark, mid, light] = palette[kind] ?? palette.neutral
  const size = Math.min(1.45, Math.max(0.7, bounds.width / 440))
  const particles = Array.from({ length: 34 }, (_, i) => ({
    angle: (circle * i) / 34 + Math.random() * 0.16,
    speed: 0.45 + Math.random() * 0.65,
    spin: Math.random() * 8 - 4,
    radius: 4 + Math.random() * 9,
  }))
  function dot(x: number, y: number, r: number, color: string) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, circle)
    ctx.fillStyle = color
    ctx.fill()
  }
  function paint(x: number, y: number, r: number, angle: number, index: number) {
    const c = ctx
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(r / 10, r / 10)
    c.lineWidth = 1.6
    c.strokeStyle = dark
    c.fillStyle = mid
    if (kind === 'fire') {
      c.fillStyle = dark
      c.fill(flame)
      c.scale(0.75, 0.78)
      c.fillStyle = mid
      c.fill(flame)
      c.translate(0, 4)
      c.scale(0.65, 0.62)
      c.fillStyle = light
      c.fill(flame)
    } else if (kind === 'water') {
      if (index % 3 === 0) {
        dot(0, 0, 9, '#52dfffaa')
        c.stroke()
        dot(-3, -4, 2.7, light)
      } else {
        c.stroke(drop)
        c.fill(drop)
        dot(-2, 1, 2.3, light)
      }
    } else if (kind === 'grass') {
      c.fill(leaf)
      c.stroke(leaf)
      c.strokeStyle = light
      c.beginPath()
      c.moveTo(-9, 0)
      c.lineTo(7, 0)
      c.stroke()
    } else if (kind === 'fighting') {
      c.fillStyle = index % 2 ? dark : mid
      c.fillRect(-6, -5, 12, 10)
      c.fillStyle = light
      c.fillRect(-6, -5, 10, 3)
    } else {
      c.fillStyle = index % 2 ? light : mid
      c.fill(spark)
      c.stroke(spark)
    }
    c.restore()
  }
  const start = performance.now()
  function draw(now: number) {
    const c = ctx
    const ms = Math.max(0, now - start)
    c.clearRect(0, 0, bounds.width, bounds.height)
    if (ms >= EFFECT_MS) return
    const travel = clamp(ms / IMPACT_MS)
    const impact = clamp((ms - IMPACT_MS) / (EFFECT_MS - IMPACT_MS))
    const x = a.x + (b.x - a.x) * travel,
      y = a.y + (b.y - a.y) * travel
    const glow = c.createRadialGradient(x, y, 0, x, y, size * 88)
    glow.addColorStop(0, light)
    glow.addColorStop(0.4, mid + 'bd')
    glow.addColorStop(1, dark + '00')
    c.globalAlpha = clamp(ms / 50) * (1 - impact)
    c.fillStyle = glow
    c.fillRect(x - 135, y - 135, 270, 270)
    // Each trail follows the actual portrait positions, including reversed turns and RTL.
    if (kind === 'electric') {
      const bolt = new Path2D()
      bolt.moveTo(a.x, a.y)
      for (let i = 1; i <= 14; i++) {
        const u = i / 14
        const bend = i === 14 ? 0 : Math.sin(i * 9.5 + Math.floor(ms / 85)) * 22 * size
        bolt.lineTo(a.x + (x - a.x) * u + bend, a.y + (y - a.y) * u)
      }
      c.globalAlpha = 1 - clamp(impact * 2.7)
      for (const [i, tint] of [dark, mid, light].entries()) {
        c.strokeStyle = tint
        c.lineWidth = [15, 11, 5][i]! * size
        c.lineJoin = 'round'
        c.stroke(bolt)
      }
    } else {
      for (let i = 19; i >= 0; i--) {
        const u = (ms - i * 7) / IMPACT_MS
        if (u < 0 || u > 1) continue
        const px = a.x + (b.x - a.x) * u
        const py = a.y + (b.y - a.y) * u
        const w = 1 - i / 21
        const bend = Math.sin(i * 1.6 + u * 7) * size * (1 - w) * 32
        c.globalAlpha = w
        paint(
          px + bend,
          py,
          (5 + 18 * w) * size,
          kind === 'fire' || kind === 'water' ? (a.y > b.y ? Math.PI : 0) : u * 9 + i,
          i,
        )
      }
    }
    if (kind === 'psychic' || impact > 0) {
      c.save()
      c.translate(x, y)
      c.rotate(ms * 0.011)
      c.globalAlpha = (1 - impact) * 0.9
      c.strokeStyle = light
      c.lineWidth = size * 4 * (1 - impact)
      c.beginPath()
      if (kind === 'psychic') {
        for (let i = 0; i < 100; i++)
          c.lineTo(Math.cos(i * 0.19) * i * 0.56 * size, Math.sin(i * 0.19) * i * 0.56 * size)
      } else if (kind === 'fighting') {
        for (let i = 0; i < 26; i++) {
          const r = (i % 2 ? 38 : 81) * size * (0.6 + impact)
          c.lineTo(Math.cos((i * circle) / 26) * r, Math.sin((i * circle) / 26) * r)
        }
        c.closePath()
        c.fillStyle = mid
        c.fill()
      } else c.arc(0, 0, (10 + 85 * Math.sqrt(impact)) * size, 0, circle)
      c.stroke()
      c.restore()
    }
    if (kind === 'fire' && impact > 0) {
      // Overlapping tongues start at the platform and curl up around the target.
      c.globalAlpha = clamp((1 - impact) * 2.1)
      for (const i of [-2, 2, -1, 1, 0]) {
        const wave = Math.sin(ms * 0.024 + i * 1.7)
        const height = (32 - 4 * Math.abs(i) + wave * 4) * size * (1 - impact * 0.45)
        paint(
          x + (i * 19 + wave * 4) * size,
          y + (24 - impact * 36) * size,
          height,
          i * 0.14 + wave * 0.15,
          0,
        )
      }
    }
    if (impact > 0) {
      particles.forEach(({ angle, speed, radius, spin }, i) => {
        const distance = (1 - (1 - impact) ** 3) * speed * 94 * size
        const dx = Math.cos(angle) * distance,
          dy = Math.sin(angle) * distance
        c.globalAlpha = clamp((1 - impact) * 1.6)
        const r = radius * size * (1 - impact * 0.74)
        if (kind === 'fire') {
          if (i % 2) paint(x + dx * 0.74, y + dy * 0.37 - impact * 48 * size, r * 1.65, spin * 0.12, i)
          else dot(x + dx, y + dy - impact * 30, 2.7 * size, i % 4 ? light : mid)
        } else {
          const fall = kind === 'water' || kind === 'fighting' ? 86 * impact ** 2 * size : 0
          paint(
            x + dx,
            y + dy + fall,
            r,
            kind === 'water' ? angle - Math.PI / 2 : angle + spin * impact,
            i,
          )
        }
      })
    }
    c.globalAlpha = 1
    frame = requestAnimationFrame(draw)
  }
  frame = requestAnimationFrame(draw)
})
</script>
<template>
  <canvas ref="canvas" class="attack-effect" :data-element="element" aria-hidden="true" />
</template>
<style scoped>
.attack-effect {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 2;
}
</style>
