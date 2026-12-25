import { useEffect, useState } from 'react'
import { api, type Challenges as Data } from './api'
import { characterOf, type Creature } from './creatures'
import { when } from './Logbook'
import { Back, CROWN, Loading, Sprite } from './sprites'
import { zoneAt, ZONES } from './zones'

// Two lists that never mix: the challenges friends took from you, and the ones you took.
export function Challenges({ me, onBack }: { me: Creature; onBack: () => void }) {
  const [sent, setSent] = useState(true)
  return (
    <section>
      <h1>Your challenges</h1>
      <Back to="Your profile" onClick={onBack} />
      <div className="row" role="group" aria-label="Which challenges">
        <button className="link" aria-pressed={sent} onClick={() => setSent(true)}>Friends took yours</button>
        <button className="link" aria-pressed={!sent} onClick={() => setSent(false)}>You took theirs</button>
      </div>
      <Duels key={String(sent)} sent={sent} me={me} />
    </section>
  )
}

function Duels({ sent, me }: { sent: boolean; me: Creature }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = async (before?: string) => {
    setBusy(true)
    setError('')
    try {
      const page = await api.challenges(sent, before)
      setData(old => before && old ? { ...page, challenges: [...old.challenges, ...page.challenges] } : page)
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  useEffect(() => { load() }, [])

  if (!data && !error) return <Loading />
  return (
    <>
      {data && <p className="lead">{data.total ? `You won ${data.won.toLocaleString('en')} of ${data.total.toLocaleString('en')}.`
        : sent ? 'Nobody has finished one yet. After your next dive, press “Challenge a friend” and send the link.'
        : 'None yet. Open a challenge link from a friend to take one.'}</p>}
      {data && data.total > 0 && <ol className="duels">{data.challenges.map(d => {
        const gap = Math.abs(d.mine - d.theirs) * 10
        return (
          <li key={d.id} data-zone={zoneAt(Math.max(d.mine, d.theirs) * 10)}>
            <h2>{d.mine === d.theirs ? 'A tie' : <>{d.mine > d.theirs ? 'You' : d.name} won by <span className="num">{gap.toLocaleString('en')} m</span></>}{d.new && <em>New</em>}</h2>
            <ul className="ropes">{[{ who: 'You', art: me.art, score: d.mine, won: d.mine > d.theirs }, { who: d.name, art: characterOf(d.character).art, score: d.theirs, won: d.theirs > d.mine }].map((p, i) => (
              <li key={i} data-zone={zoneAt(p.score * 10)} style={{ '--depth': p.score / 700 } as React.CSSProperties}>
                {p.won && <Sprite art={CROWN} size={3} />}
                <Sprite art={p.art} size={3} />
                <span className="who">{p.who}</span>
                <b>{(p.score * 10).toLocaleString('en')} m</b>
                <span className="where">{ZONES[zoneAt(p.score * 10)].name}</span>
              </li>
            ))}</ul>
            <p className="note">{d.pack ?? 'Infinite'}, <time dateTime={d.finished_at}>{when(d.finished_at)}</time></p>
          </li>
        )
      })}</ol>}
      {error && <p className="error" role="alert">{error} {!data && <button className="link" onClick={() => load()}>Try again</button>}</p>}
      {data && data.challenges.length < data.total && <button disabled={busy} onClick={() => load(data.challenges.at(-1)!.finished_at)}>{busy ? 'Loading…' : 'Show more'}</button>}
    </>
  )
}
