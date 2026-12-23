// Pixel pictures: one letter per pixel, dots are empty.
export const COLORS: Record<string, string> = {
  a: '#ff9f8a', b: '#cc5650', w: '#fffdf5', k: '#0b2029', // squid
  y: '#ffd685', o: '#e08c3c', // lantern
  t: '#45e6c8', u: '#1f9d98', // glow
  s: '#0a1c26', d: '#10394a', p: '#1f6a7d', r: '#7d9b4e', // shapes in the dark
  e: '#e2476b', // red, for the pack pictures
  f: '#ffb0c4', g: '#d4537a', // jellyfish
  n: '#0b2358', m: '#2c62b8', // whales
  c: '#14070c', h: '#ff7a2e', // vents
}

export const SQUID = [
  '......aa......', '.....aaaa.....', '....aaaaab....', '..aaaaaaaabb..', '.aaaaaaaaabbb.', '.aa.aaaaab.bb.',
  '....aaaaab....', '....aaaaab....', '....awwaww....', '....awkawk....', '....aaaaab....', '....aaaabb....',
  '...aa.ab.bb...', '...a..ab..b...', '..aa..a.b.bb..', '..a..aa.b..b..', '.....a..bb....',
]
export const LANTERN = ['..d..', '.ddd.', 'dyyyd', 'dywyd', 'doyod', '.ddd.']
export const FISH = ['..ss...s', '.ssssss.', 'ssssssss', '.ssssss.', '..ss...s']
export const JELLY = ['..tttt..', '.tttttt.', 'ttuttutt', 'tttttttt', '.u.u.u.u', '.u..u.u.', 'u..u..u.', '..u...u.']
export const ANGLER = ['...tt.........', '..d..d........', '.....dd.......', '...ddddddd..d.', '..dwdddddddddd', '.ddddddddddddd', '.w.w.dddddddd.', '..w.dddddddd.d', '...dddddddd...']
export const WHALE = [
  '..........dddddddddddd..............d...d', '......dddddddddddddddddddddd.........ddd.', '...dddddddddddddddddddddddddddd......dd..',
  '..ddddddddddddddddddddddddddddddddddddd..', '.ddkdddddddddddddddddddddddddddddddddd...', '.dddddddddddddddddddddddddddddddd........',
  '..pppppppddddddddddddddddddd.............', '....pppppppppp..ddd......................', '................dddd.....................',
]
export const WRECK = [
  '..............p...............p.........', '..............pp..............p.........', '..........p...p.p.............pp........',
  '..........pppppppp......pp....p.p.......', '..............p.........p..ppppppp......', '..............p.........p.....p.........',
  'dd............p....dddddddd...p.......d.', 'ddddd.........p....dkdkdkdd...p.....ddd.', '.ddddddddddddddddddddddddddddddddddddd..',
  '..dddkddddkddddd..dddkddddkddddkddddd...', '...ddddddddddd....ddddddddddddddddd.....', '....ddddddddd......dddddddddddddd.......',
]
export const BOAT = ['.......y......', '.......s......', '.......s......', '.....sssss....', '.....sysys....', 'ssssssssssssss', '.ssssssssssss.', '..ssssssssss..']

const recolor = (art: string[], from: string, to: string) => art.map(row => row.replace(/./g, c => to[from.indexOf(c)] ?? c))
export const GOLDFISH = recolor(FISH, 's', 'o'), PINK = recolor(JELLY, 'tu', 'fg'), BLUE_WHALE = recolor(WHALE, 'dp', 'nm'), GOLD_ANGLER = recolor(ANGLER, 'dt', 'cy')
