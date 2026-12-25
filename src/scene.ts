import { ANGLER, BLUE_WHALE, BOAT, COLORS, FISH, GOLDFISH, GOLD_ANGLER, JELLY, LANTERN, PINK, SQUID, WRECK } from './art'
import { beforeDiver, behindDiver, flip, shake, startBurst, stepBurst } from './burst'
import { characterOf, CREATURES, type Creature } from './creatures'
import { sound } from './sound'
import { FLOOR, zoneAt, zoneEnd, ZONES } from './zones'

// The sea, drawn small and scaled up. The lantern is the clock: `light` runs from 1 to 0 with the timer.
// One low-res pixel is one metre, so even a common answer visibly moves the sea.
type Thing = { art: string[]; depth: number; x: number; speed: number; size?: number; glow?: boolean }
// `count` creatures spread evenly from one depth to another, the same on every visit.
const spread = (count: number, from: number, to: number, make: (i: number) => Omit<Thing, 'depth' | 'x'>): Thing[] =>
  Array.from({ length: count }, (_, i) => ({ depth: from + ((to - from) * (i + 0.5)) / count, x: (0.13 + i * 0.381) % 1, ...make(i) }))
const THINGS: Thing[] = [
  ...spread(6, 60, 250, i => ({ art: FISH, speed: 5 + (i % 3) * 2 })),
  ...spread(22, 270, 600, i => ({ art: GOLDFISH, speed: (i % 2 ? 1 : 1.4) * (6 + (i % 3) * 2) })),
  ...spread(3, 640, 1100, i => ({ art: BLUE_WHALE, speed: 5 - i, size: 3 })),
  ...spread(9, 610, 1100, i => ({ art: FISH, speed: 7 + (i % 3) * 2 })),
  ...spread(34, 1110, 1800, i => ({ art: i % 3 ? PINK : JELLY, speed: 1.5, size: 1 + (i % 4 === 1 ? 2 : i % 2), glow: true })),
  ...spread(9, 1850, 3000, i => ({ art: ANGLER, speed: -3, size: 1 + (i % 2) })),
  ...spread(16, 3050, FLOOR - 100, i => ({ art: GOLD_ANGLER, speed: -2, size: 1 + (i % 3), glow: true })),
  { art: WRECK, depth: 2350, x: 0.8, speed: 0, size: 2 }, { art: WRECK, depth: 5200, x: 0.75, speed: 0, size: 2 },
]

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const mix = (a: string, b: string, share: number) => `rgb(${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * share)).join()})`
// Water is painted in steps, five to a zone, so the pixels stay honest.
const STEPS = 5
const WATER = ZONES.flatMap((z, i) => Array.from({ length: STEPS }, (_, k) => ({
  from: z.from + ((zoneEnd(i) - z.from) * k) / STEPS, color: mix(z.water[0], z.water[1], k / (STEPS - 1)),
})))
const noise = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v) }

let meter: HTMLElement | null = null
let hero = characterOf(localStorage.getItem('character')) // the database has the real choice; this copy avoids a flash of squid
const target = { depth: 0, light: 1, playful: false }
export const scene = {
  sink(metres: number) {
    target.depth = Math.min(metres, FLOOR)
    const zone = zoneAt(target.depth)
    document.documentElement.dataset.zone = String(zone)
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', ZONES[zone].water[1])
  },
  burst: startBurst,
  light: (share: number) => { target.light = share },
  // On Home the squid swims toward the mouse and squirts ink when poked.
  play: (on: boolean) => { target.playful = on },
  character: () => hero,
  setCharacter(c: Creature) { hero = c; localStorage.setItem('character', c.name) },
  // Shows the depth in this element as the squid sinks.
  meter: (el: HTMLElement | null) => { meter = el },
}

// Scrolling the page down sinks the squid, until the last line is this many metres down. Returns how to stop.
export function followScroll(metres: number) {
  const dip = () => scene.sink(Math.min(1, Math.max(0, scrollY) / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * metres)
  dip()
  scene.play(true)
  addEventListener('scroll', dip, { passive: true })
  return () => { removeEventListener('scroll', dip); scene.play(false) }
}

export function startScene(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!
  const dark = document.createElement('canvas')
  const dg = dark.getContext('2d')!
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let W = 0, H = 0, V = 0, depth = 0, light = 1, last = 0, under = 0
  let mx = 0, my = 0, ox = 0, oy = 0 // where the mouse pulls the squid, and how far it has gone
  let ink: { x: number; y: number; vx: number; vy: number; age: number }[] = []

  // A phone's address bar slides in and out as you pull the page. The canvas (H) is as tall as the screen without the bar,
  // and things are placed by the part that is always visible (V), so neither changes while it slides.
  const resize = () => {
    const px = innerWidth < 700 ? 3 : 4
    const w = Math.ceil(innerWidth / px), h = Math.ceil(canvas.clientHeight / px)
    V = Math.ceil(document.documentElement.clientHeight / px)
    if (w === W && h === H) return
    W = dark.width = canvas.width = w
    H = dark.height = canvas.height = h
    last = 0 // setting a size wipes the canvas, so draw again in this same frame
  }
  addEventListener('resize', resize)
  resize()

  // Where the squid belongs. On a phone's Home it waits beside the title, clear of the buttons.
  const home = () => innerWidth >= 900 ? [W * 0.74, V * 0.5] : target.playful ? [W * 0.82, V * 0.35] : [W * 0.5, V * 0.8]
  let hx = -1, hy = 0
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return
    const [x, y] = home()
    mx = Math.max(-22, Math.min(22, (e.clientX / innerWidth * W - x) * 0.25))
    my = Math.max(-16, Math.min(16, (e.clientY / canvas.clientHeight * H - y) * 0.25))
  })
  addEventListener('pointerdown', e => {
    if (!target.playful || (e.target as Element).closest('button, a, input')) return
    const [x, y] = home()
    if (Math.hypot(e.clientX / innerWidth * W - x - ox, e.clientY / canvas.clientHeight * H - y - oy) > 18) return
    sound.ink()
    if (still.matches) return
    for (let i = 0; i < 26; i++) ink.push({ x: x + ox, y: y + oy + 6, vx: (Math.random() - 0.5) * 34, vy: 6 + Math.random() * 22, age: Math.random() * 0.4 })
    oy -= 14 // it darts up, then drifts back
  })

  const draw = (art: string[], x: number, y: number, wave = 0, from = 99, size = 1) => art.forEach((row, j) => {
    const shift = j >= from ? Math.round(Math.sin(wave + j * 0.7)) : 0
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '.') continue
      g.fillStyle = COLORS[row[i]]
      g.fillRect(Math.round(x) + (i + shift) * size, Math.round(y) + j * size, size, size)
    }
  })
  const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    for (let j = -Math.floor(r); j <= r; j++) {
      const half = Math.floor(Math.sqrt(r * r - j * j))
      c.fillRect(Math.round(x) - half, Math.round(y) + j, half * 2 + 1, 1)
    }
  }

  function frame(now: number) {
    requestAnimationFrame(frame)
    if (now - last < 32) return // 30 frames a second suits pixel art and saves battery
    const dt = Math.min((now - last) / 1000, 0.1)
    last = now
    const t = still.matches ? 0 : now / 1000
    const burst = stepBurst(dt, target.playful || still.matches), big = burst?.size ?? 1
    depth += still.matches ? target.depth - depth : (target.depth - depth) * Math.min(1, dt * 1.6 * (burst?.rush ?? 1))
    under += ((target.playful ? 0 : 60) - under) * (still.matches ? 1 : Math.min(1, dt * 2)) // a dive starts just below the waves
    if (meter) meter.textContent = Math.round(Math.abs(target.depth - depth) < 10 ? target.depth : depth).toLocaleString('en')
    light += (target.light - light) * Math.min(1, dt * 6)

    const wide = innerWidth >= 900
    const [gx, gy] = home(), glide = hx < 0 || still.matches ? 1 : Math.min(1, dt * 3)
    hx += (gx - hx) * glide
    hy += (gy - hy) * glide
    const sx = Math.round(hx), sy = Math.round(hy)
    const pull = target.playful && !still.matches ? 1 : 0
    ox += (mx * pull - ox) * Math.min(1, dt * 2.5)
    oy += (my * pull - oy) * Math.min(1, dt * 2.5)
    const qx = sx + Math.round(ox), qy = burst ? Math.min(sy + Math.round(oy + burst.lift), Math.max(sy, V - 14 * (big + 1))) : sy + Math.round(oy) // the squid itself; the sea stays put
    const line = Math.round(V * (wide ? 0.17 : 0.14)) // where the waterline sits before a dive, clear of the text
    const top = Math.round(depth + under) - line // world row at the top of the screen; the sea starts at 0
    const at = sy - line + under // zones, creatures and the floor arrive when the squid does, not the top of the screen
    const row = (metres: number) => Math.round(metres + at - top)

    // Sky
    if (top < 0) {
      // Sunset, in bands that meet at the waterline, with the sun half under
      const sky = ['#e2583a', '#ee7a42', '#f79f52', '#fdc672']
      sky.forEach((color, b) => {
        const y = b ? Math.round(-top - line * (1 - b / sky.length)) : 0
        g.fillStyle = color
        g.fillRect(0, y, W, -top - y)
        if (b) for (let x = 0; x < W; x += 2) g.fillRect(x, y - 1, 1, 1)
      })
      g.fillStyle = '#fff3c9'
      disc(g, W * 0.6, -top - 2, 11)
    }
    // Water, one colour step at a time, with a dithered seam
    WATER.forEach(({ from, color }, b) => {
      const y0 = b ? Math.max(0, row(from)) : Math.max(0, -top), y1 = b === WATER.length - 1 ? H : Math.min(H, row(WATER[b + 1].from))
      if (y1 <= 0 || y0 >= H) return
      g.fillStyle = color
      g.fillRect(0, y0, W, y1 - y0)
      const seam = b % STEPS ? 6 : 18 // a new zone bleeds in further
      if (b && y0 > 0) for (let j = 1; j <= seam; j++) for (let x = j % 2; x < W; x += j < seam / 3 ? 2 : j < seam / 1.5 ? 4 : 8) g.fillRect(x, y0 - j, 1, 1)
    })
    const zone = zoneAt(depth)
    // Sunbeams, fading out above the kelp
    if (depth < 330) {
      g.fillStyle = `rgba(255,226,170,${0.1 * (1 - depth / 330)})`
      for (let k = 0; k < 5; k++) for (let y = Math.max(0, -top); y < H; y++) {
        const x = W * (0.35 + k * 0.17) - (y + top) * 0.35 + Math.sin(t / 3 + k) * 4
        g.fillRect(Math.round(x), y, 7 + k * 3, 1)
      }
    }
    // Kelp in two layers. Each strand trails off at its own depth, so the forest has no straight edge
    const k0 = Math.max(0, row(ZONES[1].from + 10)), k1 = Math.min(H, row(ZONES[2].from + 90))
    if (k1 > 0 && k0 < H) for (const [gap, thick, dark, lit] of [[17, 2, '#1c3a1a', '#2f5522'], [31, 4, '#2b5420', '#7aa63a']] as const)
      for (let x = gap / 2, n = 0; x < W; x += gap, n++) {
        g.globalAlpha = !wide || x < W * 0.38 ? 0.45 : 1 // faint behind the words
        const tip = row(ZONES[1].from + 15 + noise(n + gap) * 110)
        const end = row(ZONES[2].from - 70 + noise(n * 3 + gap) * 160)
        for (let y = Math.max(k0, tip); y < Math.min(k1, end); y++) {
          const thin = Math.min(1, (y - tip + 6) / 40, (end - y) / 60), stem = Math.max(1, Math.round(thick * thin))
          const m = y + top, sway = Math.round(Math.sin(m / 23 + n * 1.7 + t * 0.8) * 4)
          g.fillStyle = dark
          g.fillRect(Math.round(x) + sway, y, stem, 1)
          const leaf = m % 14
          const w = Math.round((thick * 2 + 3 - leaf) * thin)
          if (leaf < 5 && w > 0) { g.fillStyle = lit; g.fillRect(Math.round(x) + sway + (Math.floor(m / 14) % 2 ? stem : -w), y, w, 1) }
        }
      }
    g.globalAlpha = 1
    // Rock closes in on both sides, from the vents down
    const r0 = Math.max(0, row(ZONES[4].from - 60))
    if (r0 < H) for (let y = r0; y < H; y++) {
      const m = y + top - at, deep = Math.min(1, (m - ZONES[4].from + 60) / 200)
      const edge = (side: number) => Math.round(deep * W * (0.05 + 0.05 * noise(Math.floor(m / 9) + side) + 0.05 * noise(Math.floor(m / 41) + side)))
      const l = edge(7), rr = edge(99)
      g.fillStyle = m > ZONES[5].from ? '#081215' : '#0f0603'
      g.fillRect(0, y, l, 1)
      g.fillRect(W - rr, y, rr, 1)
      g.fillStyle = m > ZONES[5].from ? '#1d3a40' : '#5a2413'
      g.fillRect(l - 1, y, 1, 1)
      g.fillRect(W - rr, y, 1, 1)
    }
    if (top < 0) {
      g.fillStyle = '#ffe0a6'
      for (let x = 0; x < W; x++) g.fillRect(x, Math.round(-top + Math.sin(x / 9 + t * 1.4)), 1, 1)
      draw(BOAT, sx - 34, -top - 7 + Math.round(Math.sin(t)))
    }
    // Drifting specks
    g.fillStyle = ZONES[zone].speck
    const rise = zone === 4 ? 14 : 2 // embers climb from the vents
    for (let i = 0; i < 46; i++) {
      const y = (((i * 71 - top - t * rise) % H) + H) % H
      if (y > -top) g.fillRect((i * 131 + Math.sin(t / 2 + i) * 3) % W, y, 1, 1)
    }
    const place = (o: Thing) => {
      const size = o.size ?? 1, w = o.art[0].length * size, span = W + w * 2
      const x = o.speed ? ((((o.x * W - t * o.speed) % span) + span) % span) - w : o.x * W - w / 2
      const y = row(o.depth) + (o.glow ? Math.sin(t + o.x * 9) * 3 : 0)
      if (y < -40 || y > H) return
      if (o.glow) g.globalAlpha = !wide || x < W * 0.4 ? 0.3 : 1 // stay faint behind the words
      draw(o.art, x, y, t * 2, o.glow ? 4 : 99, size)
      g.globalAlpha = 1
    }
    THINGS.filter(o => !o.glow).forEach(place)
    // Black smokers on ledges, with a hot throat
    for (let n = 0; n < 7; n++) {
      const base = row(1930 + n * 165), x = Math.round(W * (n % 2 ? 0.88 : 0.58) + noise(n) * 14)
      if (base < -10 || base > H + 90) continue
      for (let j = 0; j < 46; j++) {
        const half = 4 + Math.floor(j / 7) + (noise(Math.floor(j / 4) + n) > 0.5 ? 1 : 0)
        g.fillStyle = COLORS.c
        g.fillRect(x - half, base - 46 + j, half * 2, 1)
        g.fillStyle = j < 5 ? '#ffcf5c' : j < 14 ? COLORS.h : '#7a2418'
        if (j < 14 || j % 5 < 2) g.fillRect(x - (j < 14 ? 2 : half - 1), base - 46 + j, j < 14 ? 4 : 2, 1)
      }
      g.fillStyle = 'rgba(12,6,4,.6)'
      for (let k = 0; k < 9; k++) { const up = (k * 9 + t * 9) % 81; disc(g, x + Math.sin(up / 11 + n) * (up / 9), base - 48 - up, 3 + up / 12) }
    }
    const floor = row(FLOOR) + 24
    if (floor < H) for (let x = 0; x < W; x++) {
      const y = floor + Math.round(Math.sin(x / 13) * 3 + Math.sin(x / 5))
      g.fillStyle = '#0e2b33'
      g.fillRect(x, y, 1, H - y)
      if (x % 17 < 2) { g.fillStyle = '#1f9d98'; g.fillRect(x, y - 3 - (x % 5), 1, 3 + (x % 5)) }
    }

    // Darkness, with holes where the lantern reaches
    const into = (depth - ZONES[zone].from) / (zoneEnd(zone) - ZONES[zone].from)
    const gloom = ZONES[zone].gloom + ((ZONES[zone + 1]?.gloom ?? 0.8) - ZONES[zone].gloom) * into
    // Squids hold the lantern out on an arm. Everyone else lets it hang below.
    const half = hero.art.length >> 1, arm = hero.art.length === SQUID.length
    const lx = arm ? qx + 11 * big : qx, ly = arm ? qy + 13 * big : qy + half * big + 9
    const reach = (22 + light * Math.min(W, H) * 0.42) * (burst?.light ?? 1) * (1 + Math.sin(t * 5) * 0.015)
    dg.globalCompositeOperation = 'source-over'
    dg.clearRect(0, 0, W, H)
    dg.fillStyle = `rgba(2,7,12,${gloom})`
    dg.fillRect(0, Math.max(0, -top), W, H)
    dg.globalCompositeOperation = 'destination-out'
    dg.fillStyle = 'rgba(0,0,0,.42)'
    for (const k of [1, 0.78, 0.56]) disc(dg, lx, ly, reach * k)
    g.drawImage(dark, 0, 0)
    g.fillStyle = 'rgba(255,214,133,.07)'
    for (const k of [0.6, 0.38, 0.2]) disc(g, lx, ly, reach * k)

    THINGS.filter(o => o.glow).forEach(place)
    // One of each named creature, circling near the squid at its own depth
    g.globalAlpha = target.playful && !wide ? 0.3 : 1 // Home's words cover a phone's whole screen
    CREATURES.slice(0, -1).forEach((c, i) => {
      const size = wide ? 3 : 2, w = c.art[0].length * size, y = row(c.depth) + (wide ? 34 : -60) + Math.sin(t + i) * 4
      if (y > -60 && y < H) draw(c.art, W * (wide ? 0.72 : 0.5) - w / 2 + Math.sin(t / 5 + i) * W * 0.12, y, t * 2, 99, size)
    })
    g.globalAlpha = 1
    // The Freellion itself: too big to see, except for the lights along its arms and the eyes that follow you
    if (depth > 4600) {
      const near = Math.min(1, (depth - 4600) / 900), s = wide ? 9 : 7
      const fx = Math.round(W * (wide ? 0.72 : 0.5) - 7 * s), fy = Math.round(H * (wide ? 0.42 : 0.56) - 12 * s + (1 - near) * H * 0.7 + Math.sin(t / 2) * 3)
      g.globalAlpha = 0.5 * near
      SQUID.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.' && 'ab'.includes(r[i])) { g.fillStyle = r[i] === 'a' ? '#17505a' : '#0e343c'; g.fillRect(fx + i * s + (j > 11 ? Math.round(Math.sin(t + j) * 3) : 0), fy + j * s, s, s) } })
      g.globalAlpha = near
      const look = (v: number) => Math.max(-2, Math.min(2, v))
      for (const ex of [5, 8]) {
        g.fillStyle = COLORS.y
        disc(g, fx + (ex + 0.5) * s, fy + 8.8 * s, s * 0.75)
        g.fillStyle = COLORS.s
        disc(g, fx + (ex + 0.5) * s + look((qx - fx - 7 * s) / 20), fy + 8.8 * s + look((qy - fy - 9 * s) / 20), s * 0.35)
      }
      SQUID.slice(12).forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { g.fillStyle = (i + j) % 2 ? COLORS.t : COLORS.y; g.globalAlpha = near * (0.45 + 0.55 * Math.abs(Math.sin(t + i * 2 + j))); g.fillRect(fx + i * s + 3 + Math.round(Math.sin(t + j + 12) * 3), fy + (j + 12) * s + 3, 2, 2) } })
      g.globalAlpha = 1
    }
    const bob = Math.round(Math.sin(t * 1.5) * 2)
    ink = ink.filter(p => (p.age += dt) < 1.8)
    g.fillStyle = COLORS.s
    for (const p of ink) disc(g, p.x += p.vx * dt * (1.8 - p.age), p.y += p.vy * dt * (1.8 - p.age), 3.5 - p.age * 1.9)
    const pen = { g, W, H, x: qx, y: qy + bob, art: hero.art, draw, dim: (x: number, y = 0) => (wide ? x > W * 0.4 : y > V * 0.42) ? 1 : 0.45 } // faint behind the words
    if (burst) behindDiver(pen)
    if (!arm) { g.fillStyle = COLORS.o; g.fillRect(qx, qy + bob, 1, half * big + 6) } // the cord, behind the body
    if (big > 1) flip(g, hero.art, qx, qy - half * big + bob, big, burst!.turn)
    else draw(hero.art, qx - (hero.art[0].length >> 1), qy - half + bob, t * 4, 12)
    if (arm) { g.fillStyle = hero.art === SQUID ? COLORS.b : COLORS.o; g.fillRect(big > 1 ? qx : qx + 5, qy + 7 * big + bob, big > 1 ? 10 * big : 5, big) }
    draw(LANTERN, lx - 2, ly - 5 + bob)
    if (burst) {
      beforeDiver(pen)
      const [dx, dy] = shake()
      if (dx || dy) g.drawImage(canvas, dx, dy)
    }
  }
  requestAnimationFrame(frame) // the browser pauses this while the tab is hidden
}
