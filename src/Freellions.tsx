import type { Pack } from './api'
import { SQUID } from './art'
import { Back, PACK_ART, Sprite } from './sprites'

// Only counts. The answers, the questions or how many are left would all be clues.
export function Freellions({ packs, onBack }: { packs: Pack[]; onBack: () => void }) {
  const total = packs.reduce((sum, p) => sum + p.found, 0)
  return (
    <section>
      <h1>{total ? <><span className="num">{total.toLocaleString('en')}</span> {total === 1 ? 'Freellion' : 'Freellions'} found</> : 'Freellions found'}</h1>
      <Back to="Your profile" onClick={onBack} />
      <p className="lead">{total ? 'A Freellion is the rarest kind of answer. Each one counts once.' : 'None yet. A Freellion is the rarest kind of answer, worth 100 points.'}</p>
      <ul className="packs">{packs.map(p => (
        <li key={p.slug} className={`pack ${p.slug}`}>
          <Sprite art={PACK_ART[p.slug] ?? SQUID} />
          <span>{p.name}</span>
          <b>{p.found.toLocaleString('en')}</b>
        </li>
      ))}</ul>
    </section>
  )
}
