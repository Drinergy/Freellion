let ctx: AudioContext | undefined
let muted = localStorage.getItem('muted') === '1'

export const isMuted = () => muted
export function setMuted(m: boolean) {
  muted = m
  localStorage.setItem('muted', m ? '1' : '0')
}

function notes(list: number[], step: number, type: OscillatorType, volume = 0.15) {
  if (muted) return
  ctx ??= new AudioContext()
  ctx.resume() // browsers pause it after sleep or a phone call
  list.forEach((hz, i) => {
    const at = ctx!.currentTime + i * step
    const osc = ctx!.createOscillator()
    const gain = ctx!.createGain()
    osc.type = type
    osc.frequency.value = hz
    gain.gain.setValueAtTime(volume, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + step * 1.8)
    osc.connect(gain).connect(ctx!.destination)
    osc.start(at)
    osc.stop(at + step * 2)
  })
}

const SCALE = [330, 392, 494, 587, 740, 988]
export const sound = {
  tier: (t: number) => notes(SCALE.slice(0, t + 2), 0.09, 'square'),
  zone: (z: number) => notes([392, 330, 262].map(hz => hz / 2 ** ((z - 1) / 3)), 0.28, 'triangle', 0.4), // lower the deeper you are
  ink: () => notes([440, 330, 247], 0.05, 'triangle', 0.35),
  tap: () => notes([523, 784], 0.045, 'triangle', 0.3),
  dive: () => notes([784, 659, 523, 392, 262], 0.08, 'triangle', 0.35),
  no: () => notes([150, 120], 0.08, 'triangle', 0.4),
  tick: () => notes([880], 0.04, 'square', 0.08),
  timeout: () => notes([300, 220, 150], 0.14, 'triangle', 0.4),
}
