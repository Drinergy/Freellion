import { COLORS, LANTERN } from './art'

// One letter per pixel, colours from art.ts, dots are empty.
export const CROWN = ['y..y..y', 'yy.y.yy', 'yyyyyyy', 'yeyyyey']
export const PACK_ART: Record<string, string[]> = {
  food: [
    '..........s..s..', '...w..w...s.s...', '..w..w...s.s....', '...w..w..ss.....', '.....yyyysyyy...', '..yywyyyyyywyyy.', 'ssssssssssssssss',
    'seeeeeeeeeeeeees', 'sewewewewewewees', '.seeeeeeeeeeees.', '.seeeeeeeeeeees.', '..seeeeeeeeees..', '...ssssssssss...', '....ssssssss....',
  ],
  geography: [
    '.....ssssss.....', '...ssppttppss...', '..sppttttppwps..', '..spttttttpwps..', '.spptttttppppps.', '.sppptttpppttps.', '.spppptppptttts.',
    '.sppppttpptttps.', '..sppptttpptps..', '..spppptttppps..', '...sspptpppss...', '.....ssssss.....', '.......ss.......', '....ssssssss....',
  ],
  movies: [
    '............sss.', '........ssswwss.', '....ssswwssswws.', 'ssswwssswwssss..', 'swwsssssss......', 'ssssssssssssssss', 'swwsswwsswwsswws',
    'ssssssssssssssss', 'sdddddddddddddds', 'sdddddwwddddddds', 'sdddddwwwwddddds', 'sdddddwwddddddds', 'sdddddddddddddds', 'ssssssssssssssss',
  ],
  music: [ // a cassette
    'ssssssssssssssssss', 'swwwwwwwwwwwwwwwws', 'sweeeeeeeeeeeeeews', 'swwwwwwwwwwwwwwwws', 'swwsssssssssssswws', 'swwswwwsyyswwwswws', 'swwswswsyyswswswws',
    'swwswwwsyyswwwswws', 'swwsssssssssssswws', 'swwwwwwwwwwwwwwwws', 'swwwsssssssssswwws', 'ssssssssssssssssss',
  ],
  animals: [ // a tarsier
    '.sss........sss.', 'soaos......soaos', 'soaoossssssooaos', '.soooooooooooos.', '.soyyyooooyyyos.', 'soyyyyyooyyyyyos', 'soyyssyooyssyyos',
    'soyyssyooyssyyos', 'soyyyyyooyyyyyos', '.soyyyossoyyyos.', '..soooooooooos..', '...sooossooos...', '....ssssssss....',
  ],
  sports: [
    '....ssssss....', '...ssyososs...', '..syyyosooos..', '.ssyyyosoooss.', 'ssysyyosoososs', 'soosooosoosoos', 'soosooosoosoos',
    'ssssssssssssss', 'soosooosoosoos', 'ssosooosoososs', '.ssoooosoooss.', '..soooosooos..', '...ssoososs...', '....ssssss....',
  ],
  games: [
    'ssssssssssss', 'swwwwwwwwwws', 'swssssssssws', 'swsttttttsws', 'swstuttutsws', 'swsttuuttsws', 'swssssssssws',
    'swwwwwwwwwws', 'swwswwwweews', 'swssswwwwwws', 'swwswweewwws', 'swwwwwwwwwws', 'ssssssssssss',
  ],
  science: [
    '.....ssssss.....', '......swws......', '......swws......', '......swws......', '.....swwwws.....', '....swwwwwws....', '...swwwwwwwws...',
    '...stttttttts...', '..stttwtttttts..', '.sttttttttwwtts.', '.sttwwtttttttts.', '..ssssssssssss..',
  ],
  brands: [
    '.....ssssss.....', '....s......s....', '....s......s....', '.ssssssssssssss.', '.seeeseeeeseees.', '.seeeeeeeeeeees.', '.seeeeewweeeees.',
    '.seeewwwwwweees.', '.seeeewwwweeees.', '.seeeewwwweeees.', '.seeewweewweees.', '.seeeeeeeeeeees.', '.ssssssssssssss.',
  ],
}

export function Sprite({ art, size = 4 }: { art: string[]; size?: number }) {
  const w = art[0].length
  return (
    <svg aria-hidden="true" className="sprite" viewBox={`0 0 ${w} ${art.length}`} width={w * size} height={art.length * size} shapeRendering="crispEdges">
      {art.flatMap((row, y) => [...row].map((c, x) => c !== '.' && <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill={COLORS[c]} />))}
    </svg>
  )
}

export const ARROW = ['...w.....', '..ww.....', '.wwwwwwww', 'wwwwwwwww', '.wwwwwwww', '..ww.....', '...w.....']
export const Back = ({ to, onClick }: { to: string; onClick: () => void }) => (
  <button className="goback" autoFocus onClick={onClick}><Sprite art={ARROW} size={2} /> {to}</button>
)

export const Loading = ({ children }: { children?: React.ReactNode }) => (
  <div className="loading" role="status">
    <div className="line"><Sprite art={LANTERN} size={8} /></div>
    <p>Lowering the lantern…</p>
    {children}
  </div>
)
