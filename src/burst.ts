import { COLORS } from './art'

// What happens around the diver after an answer. The rarer the answer, the wilder the drop.
// Abyss and Freellion wind up first: the light shrinks and sparks rush in, then everything lets go.
const COLOR = ['#cfdcde', '#86c5f7', '#45e6c8', '#ffb0c4', '#ffd685'] // the same as .t0 to .t4 in styles.css
export const WIND = [0, 0, 0, 0.36, 0.54] // seconds; the notes climb during this. --hold in styles.css matches
const LIFE = [0, 1.6, 2.2, 3, 4.4]
const COIN = [['.ooo.', 'oyyyo', 'oywyo', 'oyyyo', '.ooo.'], ['.oo.', 'oyyo', 'owyo', 'oyyo', '.oo.'], ['o', 'y', 'w', 'y', 'o'], ['.oo.', 'oyyo', 'oywo', 'oyyo', '.oo.']]
const noise = (n: number) => { const v = Math.sin(n * 91.7) * 24634.63; return v - Math.floor(v) }

let tier = 0, age = 9
export const startBurst = (t: number) => { tier = t; age = 0 }

type Look = { lift: number; light: number; rush: number; size: number; turn: number }
const CALM: Look = { lift: 0, light: 1, rush: 1, size: 1, turn: 1 }
// Never quite edge on, or the diver would vanish.
const face = (turn: number) => (turn < 0 ? -1 : 1) * Math.max(0.35, Math.abs(turn))
// Moves time on, and says how the diver, the lantern and the sea should behave right now.
export function stepBurst(dt: number, off: boolean): Look | null {
  age += dt
  if (off || age >= LIFE[tier]) return null
  const wind = WIND[tier], b = age - wind
  if (b < 0) return { ...CALM, lift: -3 * tier * (age / wind), light: 1 - 0.75 * (age / wind), rush: 0 }
  const big = tier === 4 && b < 2.2
  return {
    lift: 6 * tier * Math.min(1, b / 0.15) * Math.exp(-Math.max(0, b - 0.15) * 1.5), // slams down, drifts back
    light: 1 + 0.22 * tier * Math.exp(-b * 1.2), rush: 1 + tier * 0.3, size: big ? 2 : 1,
    turn: big ? face(Math.cos(b * 14 * Math.exp(-b * 0.35))) : 1, // a coin flip that slows down
  }
}

type Pen = { g: CanvasRenderingContext2D; W: number; H: number; x: number; y: number; art: string[]; draw: (art: string[], x: number, y: number, wave?: number, from?: number, size?: number) => void; dim: (x: number, y?: number) => number }
const ring = (g: CanvasRenderingContext2D, x: number, y: number, r: number, thick: number) => {
  const inner = Math.max(0, r - thick), wide = (radius: number, j: number) => Math.floor(Math.sqrt(Math.max(0, radius * radius - j * j)))
  for (let j = -Math.floor(r); j <= r; j++) {
    const a = wide(r, j), b = Math.abs(j) < inner ? wide(inner, j) : 0
    g.fillRect(Math.round(x) - a, Math.round(y) + j, a - b + (b ? 0 : a + 1), 1)
    if (b) g.fillRect(Math.round(x) + b + 1, Math.round(y) + j, a - b, 1)
  }
}
// Two ribbons of light that wind around the diver, half of each behind the body.
const ribbons = ({ g, x, y }: Pen, b: number, front: boolean) => {
  const fade = Math.max(0, 1 - b / 1.8)
  for (const side of [0, Math.PI]) for (let j = -46; j < 30; j++) {
    const a = j * 0.13 + b * 9 + side
    if (Math.cos(a) > 0 !== front) continue
    g.globalAlpha = fade * (1 - Math.abs(j + 8) / 40) * (front ? 1 : 0.45)
    g.fillStyle = j % 7 ? COLOR[2] : '#ffffff'
    if (g.globalAlpha > 0.02) g.fillRect(Math.round(x + Math.sin(a) * (15 + b * 5)), Math.round(y + j), front ? 3 : 2, 1)
  }
}

export function behindDiver(p: Pen) {
  const { g, W, H, x, y, art, draw, dim } = p, b = age - WIND[tier], fade = Math.max(0, 1 - age / LIFE[tier])
  g.fillStyle = COLOR[tier]
  if (b < 0) {
    // Sparks rush in
    const near = 1 - age / WIND[tier]
    for (let i = 0; i < tier * 12; i++) {
      const far = near * (30 + noise(i) * 70), a = i * 2.4 + near * 2
      g.globalAlpha = 1 - near * 0.7
      for (let k = 0; k < 4; k++) g.fillRect(Math.round(x + Math.cos(a + k * 0.05) * (far + k * 3)), Math.round(y + Math.sin(a + k * 0.05) * (far + k * 3)), k ? 1 : 2, k ? 1 : 2)
    }
    g.globalAlpha = 1
    return
  }
  // Rays turning slowly behind the diver
  if (tier > 2) for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6 + b * 0.35, half = i % 2 ? 0.07 : 0.13, far = Math.min(1, b * 5) * (tier === 4 ? Math.max(W, H) : 95)
    g.globalAlpha = (tier === 4 ? 0.3 : 0.2) * fade
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a - half) * far, y + Math.sin(a - half) * far)
    g.lineTo(x + Math.cos(a + half) * far, y + Math.sin(a + half) * far)
    g.fill()
  }
  // Water rushing past
  for (let i = 0; i < tier * 10; i++) {
    const all = tier === 4, at = all ? noise(i + 1) * W : x + (noise(i + 1) * 2 - 1) * (12 + tier * 14), long = 5 + tier * 4 * (0.6 + noise(i + 5))
    g.globalAlpha = fade * 0.6 * dim(at)
    g.fillRect(Math.round(at), Math.round(H - ((noise(i + 9) + b * (0.7 + tier * 0.25)) % 1) * (H + long)), i % 4 ? 1 : 2, Math.round(long))
  }
  // Shock waves, thick at first
  for (let n = 0; n < tier - 1; n++) {
    const s = b - n * 0.22
    if (s <= 0 || s > 1.1) continue
    g.globalAlpha = (1 - s / 1.1) * 0.8
    ring(g, x, y, 10 + (1 - Math.exp(-s * 2.6)) * (40 + tier * 24), Math.max(1, Math.round((1 - s) * (tier + 2))))
  }
  if (tier === 2) ribbons(p, b, false)
  // Ghosts of the diver trail above it
  if (tier < 4) for (let k = 3; k > 0; k--) {
    g.globalAlpha = Math.max(0, (0.5 - k * 0.12) * (1 - b * 1.1))
    if (g.globalAlpha) draw(art, x - (art[0].length >> 1), y - (art.length >> 1) - k * (3 + tier * 3))
  }
  g.globalAlpha = 1
}

export function beforeDiver(p: Pen) {
  const { g, W, H, x, y, draw, dim } = p, b = age - WIND[tier], fade = Math.max(0, 1 - age / LIFE[tier])
  if (b < 0) return
  if (tier === 2) ribbons(p, b, true)
  // Bubbles shaken loose
  g.fillStyle = '#ffffff'
  for (let i = 0; i < 5 + tier * 5; i++) {
    const s = b - noise(i) * 0.5
    if (s <= 0) continue
    g.globalAlpha = fade * 0.75
    ring(g, x + (noise(i + 2) - 0.5) * (14 + tier * 10) + Math.sin(s * 5 + i) * 3, y + 4 - s * (28 + noise(i + 4) * 50), 1 + Math.floor(noise(i + 6) * 3), 1)
  }
  // Glowing sparks burst out and slow down in the water
  if (tier > 2) for (let i = 0; i < 40; i++) {
    const far = (30 + noise(i + 3) * 75) * (1 - Math.exp(-b * 3)), a = i * 2.4, on = Math.sin(b * 9 + i * 2) > -0.3
    g.fillStyle = i % 3 ? COLOR[tier] : '#ffffff'
    g.globalAlpha = on ? Math.max(0, 1 - b / 2) : 0
    const px = Math.round(x + Math.cos(a) * far), py = Math.round(y + Math.sin(a) * far + b * b * 3)
    g.fillRect(px - 1, py, 3, 1)
    g.fillRect(px, py - 1, 1, 3)
  }
  // The jackpot: coins fountain up from the diver, then rain from above
  if (tier === 4) for (let i = 0; i < 74; i++) {
    const rain = i > 43, s = b - (rain ? 0.7 + noise(i) * 1.5 : noise(i) * 0.7)
    if (s <= 0) continue
    const cx = rain ? noise(i + 7) * W : x + (noise(i + 1) - 0.5) * 150 * s, cy = rain ? -8 + s * (70 + noise(i + 2) * 50) : y - 16 - (70 + noise(i + 2) * 95) * s + 75 * s * s
    const coin = COIN[Math.floor(s * 11 + i) % 4], size = i % 5 ? 1 : 2 // a few are close to us
    g.globalAlpha = Math.min(1, fade * 3) * dim(cx, cy)
    draw(coin, cx - ((coin[0].length * size) >> 1), cy, 0, 99, size)
  }
  // One flash as it lands
  g.globalAlpha = tier > 2 ? (tier === 4 ? 0.7 : 0.3) * Math.exp(-b * 7) : 0
  g.fillStyle = tier === 4 ? '#fff3c9' : COLOR[3]
  if (g.globalAlpha > 0.01) g.fillRect(0, 0, W, H)
  g.globalAlpha = 1
}

// How far the picture shakes, in pixels
export const shake = () => {
  const b = age - WIND[tier], hard = tier > 2 && b > 0 && b < 0.5 ? (tier === 4 ? 4 : 2) * (1 - b / 0.5) : 0
  return [Math.round(Math.sin(b * 70) * hard), Math.round(Math.cos(b * 55) * hard)]
}

// The diver drawn as a spinning coin: `turn` runs from 1 (facing us) to -1 (mirrored).
export const flip = (g: CanvasRenderingContext2D, art: string[], x: number, y: number, size: number, turn: number) => art.forEach((row, j) => {
  const mid = row.length / 2, w = Math.max(1, Math.ceil(size * Math.abs(turn)))
  for (let i = 0; i < row.length; i++) if (row[i] !== '.') { g.fillStyle = COLORS[row[i]]; g.fillRect(Math.round(x + (i + (turn < 0 ? 1 : 0) - mid) * size * turn), Math.round(y) + j * size, w, size) }
})
