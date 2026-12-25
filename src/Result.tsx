import { useEffect, useState } from 'react'
import { api, TIERS, type Result as Data } from './api'
import { LogIn } from './App'
import { CREATURES, metBy } from './creatures'
import { scene } from './scene'
import { share } from './share'
import { Back, Loading, Sprite } from './sprites'
import { zoneAt, ZONES } from './zones'

const STATUS = { pending: 'Sent for review', approved: 'Approved', denied: 'Not accepted' }

// Without onAgain it is an old dive, opened from Your dives: there is only the way back.
export function Result({ dive, guest, onAgain, onBack }: { dive: string; guest: boolean; onAgain?: (pack: string | null) => void; onBack: () => void }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [link, setLink] = useState('')
  useEffect(() => {
    api.result(dive).then(r => { setData(r); scene.sink(r.score * 10); scene.light(1) }, e => setError(e.message))
  }, [dive])

  const send = async (id: number) => {
    try { await api.sendForReview(id); setData(await api.result(dive)) } catch (e) { setError((e as Error).message) }
  }
  if (!data) return error ? <p className="error" role="alert">{error} <button className="link" onClick={onBack}>{onAgain ? 'Home' : 'Back to your dives'}</button></p> : <Loading />
  const { score, rival, steps } = data
  return (
    <section>
      <h1>You reached <span className="num">{(score * 10).toLocaleString('en')} m</span></h1>
      <p className="entered"><strong>{ZONES[zoneAt(score * 10)].name}</strong></p>
      <p className="lead">
        {score} of 700 points.
        {rival && (score > rival.score ? ` You beat ${rival.name} by ${score - rival.score}.` : score === rival.score ? ` A tie with ${rival.name}.` : ` ${rival.name} is still ${rival.score - score} ahead.`)}
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      {!onAgain ? <Back to="Back to your dives" onClick={onBack} /> : <div className="row">
        <button className="big" autoFocus onClick={() => onAgain(data.pack)}>Dive again</button>
        {!guest && !rival && <button onClick={async () => setLink(await share(`I scored ${score} on Freellion. Same seven questions, your turn.`, `${location.origin}/?challenge=${dive}`))}>Challenge a friend</button>}
        <button onClick={onBack}>Home</button>
      </div>}
      {onAgain && rival && <p className="note">To challenge {rival.name} back, start a new dive and send that one.</p>}
      <p className="note" role="status">{link}</p>
      {guest && <LogIn why="You played this dive as a guest, so it won’t move to your account. Log in before your next one to keep it, join the leaderboard and challenge friends." />}
      <Met metres={score * 10} />
      <ol className="log">
        {steps.map(s => (
          <li key={s.pos} className={`t${s.tier ?? 'x'}`}>
            <div><span className="note">{s.text}</span><strong>{s.label ?? 'No answer'}</strong></div>
            <div className="earned"><b>{s.points}</b><span>{s.tier === null ? 'Out of light' : TIERS[s.tier]}</span></div>
            {s.rejected.length > 0 && (
              <ul>{s.rejected.map(r => (
                <li key={r.id}>“{r.body}” {r.status === 'rejected'
                  ? <button className="link" onClick={() => send(r.id)}>Send for review</button>
                  : <em>{STATUS[r.status]}</em>}</li>
              ))}</ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

// Everyone the squid passed on the way down, and a shadow of whoever comes next.
function Met({ metres }: { metres: number }) {
  const met = metBy(metres), next = CREATURES[met.length]
  return (
    <div className="creatures">
      <h2>{met.length ? 'You met' : 'You met nobody yet'}</h2>
      <ul>
        {met.map(c => <li key={c.name}><Sprite art={c.art} size={2} /><span>{c.name}</span></li>)}
        {next && <li className="unmet"><Sprite art={next.art} size={2} /><span>Someone at {next.depth.toLocaleString('en')} m</span></li>}
      </ul>
      {met.length > 0 && <p className="note">You can play as anyone you’ve met. Change your character at the top right.</p>}
    </div>
  )
}
