import { ANGLER, BLUE_WHALE, PINK, SQUID } from './art.ts'

// Who lives where. The deeper a creature is, the fewer dives ever reach it.
// Kept in order of depth. Letters are the colours in art.ts.
export type Creature = { name: string; depth: number; art: string[] }
export const CREATURES: Creature[] = [
  { name: 'a sea turtle', depth: 100, art: [
    '......uuuu......', '....uuttttuu....', '...utttuutttu...', '..uttuttttuttu.w', '..utttuuuutttuww', '.wuuuuuuuuuuuwkw', 'ww.wwww..wwww.ww', '.w..ww....ww....'] },
  { name: 'a seahorse', depth: 300, art: [
    '..yyy...', '.yykyy..', '.yyyyooo', '..yy....', '.yyyy...', 'yyooyy..', 'yoooyo..', 'yyooyy..', '.yyyy...', '..yy....', '..yy..y.', '..yyyyy.', '...yyy..'] },
  { name: 'an octopus', depth: 450, art: [
    '....eeeeee....', '...eeeeeeee...', '..eeeeeeeeee..', '..eewweewwee..', '..eewkeewkee..', '..eeeeeeeeee..', '.eeeeeeeeeeee.', 'ee.ee.ee.ee.ee', 'e..e..ee..e..e', 'ee.ee....ee.ee', '.e..e....e..e.'] },
  { name: 'a manta ray', depth: 650, art: [
    '.........nn.nn.........', '........nnnnnnn........', '......nnnmnnnmnnn......', '...nnnnnnnnnnnnnnnnn...', 'nnnnnnnmnnnnnnnmnnnnnnn', 'nnn..nnnnnnnnnnnnn..nnn', 'n......nnnnnnnnn......n', '.........nnnnn.........', '...........n...........', '...........n...........', '............n..........'] },
  { name: 'a blue whale', depth: 850, art: BLUE_WHALE },
  { name: 'a moon jelly', depth: 1150, art: PINK },
  { name: 'a nautilus', depth: 1450, art: [
    '.....wwwww....', '...wwoowooww..', '..woowwowwoow.', '.wooowwwwwooow', '.wwwwwoowwwwww', '.woowoooowooow', '..wwwooowwooow', 'ffkwwwwwwooow.', 'ffffwwwwwwww..', 'f.f.f.wwww....'] },
  { name: 'an anglerfish', depth: 1900, art: ANGLER },
  { name: 'a gulper eel', depth: 2400, art: [
    '..rrrr..................', '.rwkrrrrr...............', 'rrrrrrrrrrrr............', 'w.w.w.rrrrrrrrr......ff.', '......errrrrrrrrrr..rr..', '.....eerr...rrrrrrrrr...', 'w.w.werrr......rrrrr....', 'rrrrrrrr................', '.rrrrrr.................'] },
  { name: 'a dumbo octopus', depth: 3100, art: [
    '......yyyy......', 'yy...yyyyyy...yy', 'yyy.yyyyyyyy.yyy', '.yyyyyyyyyyyyyy.', '..yyykyyyykyyy..', '...yyyyyyyyyy...', '...yyyyooyyyy...', '..yyyyyyyyyyyy..', '.oyyoyyooyyoyyo.', '..oo..oooo..oo..'] },
  { name: 'an oarfish', depth: 4000, art: [
    '..e..e..........................', '...ee.eeeeeeeeeeeeeeeeeeeeee....', '..wwwwwwwwwwwwwwwwwwwwwwwwwwwee.', '.wkwwtwwwtwwwtwwwtwwwtwwwtwwwwwe', 'wwwwwwwwwwwwwwwwwwwwwwwwwwwww...', '...e............................', '....e...........................'] },
  { name: 'the Freellion', depth: 5500, art: SQUID.map(row => row.replace(/[ab]/g, c => (c === 'a' ? 'y' : 'o'))) },
]
// Who you can play as: the squid from the start, the others once you have been as deep as they live.
export const CHARACTERS: Creature[] = [{ name: 'the squid', depth: 0, art: SQUID }, ...CREATURES]
export const characterOf = (name: string | null | undefined) => CHARACTERS.find(c => c.name === name) ?? CHARACTERS[0]
export const metBy = (metres: number) => CREATURES.filter(c => c.depth <= metres)
