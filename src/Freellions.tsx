import { useEffect, useState } from 'react'
import { api, type Found, type Pack } from './api'
import { SQUID } from './art'
import { Pager } from './Pager'
import { Back, Loading, PACK_ART, Sprite } from './sprites'

// The rarest answers you have given, by pack. It never says what is left to find: that would be a clue.
export function Freellions({ packs, onBack }: { packs: Pack[]; onBack: () => void }) {
  const [found, setFound] = useState<Found[] | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState('')
  const load = () => { setError(''); api.freellions().then(f => { setFound(f); setOpen(f[0]?.pack ?? '') }, e => setError(e.message)) }
  useEffect(load, [])

  if (!found && !error) return <Loading />
  const inPack = (slug: string) => found!.filter(f => f.pack === slug)
  return (
    <section>
      <h1>{found?.length ? <><span className="num">{found.length.toLocaleString('en')}</span> {found.length === 1 ? 'Freellion' : 'Freellions'} found</> : 'Freellions found'}</h1>
      <Back to="Your profile" onClick={onBack} />
      {error && <p className="error" role="alert">{error} <button className="link" onClick={load}>Try again</button></p>}
      {found && !found.length && <p className="lead">None yet. A Freellion is the rarest kind of answer, worth 100 points.</p>}
      {found && found.length > 0 && <>
        <p>These are the rarest answers you have given. Pick a pack to see yours.</p>
        <div className="packs">{packs.map(p => {
          const n = inPack(p.slug).length
          return (
            <button key={p.slug} className={`pack ${p.slug}`} disabled={!n} aria-pressed={p.slug === open} onClick={() => setOpen(p.slug)}>
              <Sprite art={PACK_ART[p.slug] ?? SQUID} />
              <span>{p.name} <span className="num">{n.toLocaleString('en')}</span></span>
            </button>
          )
        })}</div>
        <h2>{packs.find(p => p.slug === open)?.name}</h2>
        <List key={open} found={inPack(open)} />
      </>}
    </section>
  )
}

const SIZE = 10
function List({ found }: { found: Found[] }) {
  const [page, setPage] = useState(1)
  return (
    <>
      <ol className="log">{found.slice((page - 1) * SIZE, page * SIZE).map(f => <li key={f.text + f.label} className="t4"><div><span className="note">{f.text}</span><strong>{f.label}</strong></div></li>)}</ol>
      <Pager page={page} pages={Math.ceil(found.length / SIZE)} onTurn={by => setPage(page + by)} />
    </>
  )
}
