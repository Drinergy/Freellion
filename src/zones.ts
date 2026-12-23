// The six places a dive passes through. `from` is where each begins, in metres. styles.css dresses the buttons and panels to match.
// `water` runs from the top of the zone to its bottom; `gloom` is how much the lantern matters.
export const FLOOR = 7000
export const ZONES = [
  { name: 'Sunset shallows', from: 0, water: ['#0b636b', '#094c60'], speck: '#8fe0d8', gloom: 0.1 },
  { name: 'Kelp forest', from: 250, water: ['#37591f', '#1f3d1c'], speck: '#c5e07f', gloom: 0.3 },
  { name: 'Whale road', from: 600, water: ['#12479a', '#0c2869'], speck: '#8fc4ff', gloom: 0.4 },
  { name: 'Jelly garden', from: 1100, water: ['#8a1f47', '#4f0f30'], speck: '#ffb0c4', gloom: 0.5 },
  { name: 'Smoker vents', from: 1800, water: ['#34160c', '#190a05'], speck: '#ff8a3c', gloom: 0.6 },
  { name: 'Freellion trench', from: 3000, water: ['#03090b', '#010304'], speck: '#ffd685', gloom: 0.7 },
]
export const zoneAt = (metres: number) => ZONES.findLastIndex(z => metres >= z.from)
export const zoneEnd = (i: number) => ZONES[i + 1]?.from ?? FLOOR
