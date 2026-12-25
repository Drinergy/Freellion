import { useState } from 'react'
import { api } from './api'
import { characterOf, type Creature } from './creatures'
import { when } from './Logbook'
import { Pager, usePages } from './Pager'
import { Back, CROWN, Loading, Sprite } from './sprites'
import { zoneAt, ZONES } from './zones'

const SIZE = 6 // like my_challenges in the database

// Two lists that never mix: the challenges you sent, and the ones friends sent you.
export function Challenges({ me, onBack }: { me: Creature; onBack: () => void }) {
  const [sent, setSent] = useState(true)
  const [seen, setSeen] = useState('') // when you last looked. Only the first reply counts: loading the list sets it to now.
  return (
    <section>
      <h1>Your challenges</h1>
      <Back to="Your profile" onClick={onBack} />
      <div className="row" role="group" aria-label="Which challenges">
        <button className="link" aria-pressed={sent} onClick={() => setSent(true)}>Sent by you</button>
        <button className="link" aria-pressed={!sent} onClick={() => setSent(false)}>Sent to you</button>
      </div>
      <Duels key={String(sent)} sent={sent} me={me} seen={seen} onSeen={at => setSeen(old => old || at)} />
    </section>
  )
}

function Duels({ sent, me, seen, onSeen }: { sent: boolean; me: Creature; seen: string; onSeen: (at: string) => void }) {
  const { data, error, retry, ...turn } = usePages(SIZE, async before => {
    const page = await api.challenges(sent, before)
    if (sent) onSeen(page.seen) // the other list could answer first, with the time this visit just set
    return page
  })
  if (!data && !error) return <Loading />
  return (
    <>
      {data && data.total > 0 && <Tally won={data.won} lost={data.lost} tied={data.total - data.won - data.lost} />}
      {data?.total === 0 && <p className="lead">{sent ? 'Nobody has finished one yet. After your next dive, press “Challenge a friend” and send the link.'
        : 'None yet. Open a challenge link from a friend to take one.'}</p>}
      {data && data.total > 0 && <ol className="duels">{data.dives.map(d => {
        const gap = Math.abs(d.mine - d.theirs) * 10
        return (
          <li key={d.name + d.finished_at} data-zone={zoneAt(Math.max(d.mine, d.theirs) * 10)}>
            <h2>{d.mine === d.theirs ? 'A tie' : <>{d.mine > d.theirs ? 'You' : d.name} won by <span className="num">{gap.toLocaleString('en')} m</span></>}{sent && new Date(d.finished_at) > new Date(seen) && <em>New</em>}</h2>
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
      <Pager {...turn} />
      {error && <p className="error" role="alert">{error} {!data && <button className="link" onClick={retry}>Try again</button>}</p>}
    </>
  )
}

function Tally(counts: { won: number; lost: number; tied: number }) {
  const parts = Object.entries(counts)
  return (
    <div className="tally">
      <dl>{parts.map(([name, n]) => <div key={name} className={name}><dt>{name}</dt><dd>{n.toLocaleString('en')}</dd></div>)}</dl>
      <div className="split" aria-hidden="true">{parts.map(([name, n]) => n > 0 && <i key={name} className={name} style={{ flexGrow: n }} />)}</div>
    </div>
  )
}
