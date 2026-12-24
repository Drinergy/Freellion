import { useEffect, useRef, useState } from 'react'
import { api, logOut, TIERS, type Challenge, type Profile, type Row } from './api'
import { LogIn } from './App'
import { SQUID } from './art'
import { scene } from './scene'
import { share } from './share'
import { sound } from './sound'
import { PACK_ART, Sprite } from './sprites'
import { zoneAt, ZONES } from './zones'

const CROWN = ['y..y..y', 'yy.y.yy', 'yyyyyyy', 'yeyyyey']
const POINTS = [10, 25, 50, 80, 100]
// Real answers to "Name a shark", one from each Tier.
const TASTERS = [
  { label: 'Frilled shark', tier: 3 }, { label: 'Great white shark', tier: 0 }, { label: 'Blind shark', tier: 4 }, { label: 'Bull shark', tier: 1 }, { label: 'Leopard shark', tier: 2 },
]
const SAY = ['Everyone says this one.', 'Still easy to think of.', 'Now it gets dark.', 'Few people go here.', 'Hardly anyone says this one.']

export function Home({ profile, onStart }: { profile: Profile; onStart: (pack: string | null, challenge?: string) => void }) {
  const id = sessionStorage.getItem('challenge')
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const [invite, setInvite] = useState('')
  useEffect(() => { if (id) api.challenge(id).then(setChallenge, () => {}) }, [id])
  // Scrolling down Home is a dive too.
  useEffect(() => {
    const dip = () => scene.sink(Math.max(0, scrollY) * 0.6)
    dip()
    scene.play(true)
    addEventListener('scroll', dip, { passive: true })
    return () => { removeEventListener('scroll', dip); scene.play(false) }
  }, [])
  const total = profile.packs.reduce((n, p) => n + p.prompts, 0)
  return (
    <div className="home">
      <section>
        <h1 className="logo" aria-label="Freellion">
          {[...'Freellion'].map((c, i) => <span key={i} aria-hidden="true" style={{ '--i': i } as React.CSSProperties}>{c}</span>)}
        </h1>
        <p className="lead">It’s Family Feud backwards. The answer nobody else thinks of wins.</p>
        {challenge && !challenge.mine && (
          <div className="challenge">
            <p><strong>{challenge.name} scored {challenge.score}</strong>{challenge.pack && ` in ${challenge.pack}`}. {challenge.taken ? 'You already took this challenge.' : 'You get the same seven questions.'}</p>
            {!challenge.taken && <button className="big" onClick={() => onStart(null, id!)}>Beat {challenge.name}</button>}
          </div>
        )}
        <button className="big start" onClick={() => onStart(null)}>Start an Infinite dive</button>
        <p className="note">7 questions, 25 seconds each.</p>
      </section>
      <Taster />
      <section>
        <h2>Pick a pack</h2>
        <div className="packs">{profile.packs.map(p => (
          <button key={p.slug} className={`pack ${p.slug}`} onClick={() => onStart(p.slug)}>
            <Sprite art={PACK_ART[p.slug] ?? SQUID} />
            <span>{p.name}</span>
          </button>
        ))}</div>
        <p className="note">Infinite mixes all {total} questions from every pack.</p>
      </section>
      {profile.guest
        ? <section className="board"><h2>Deepest dives</h2><LogIn why="You’re playing as a guest. Log in to hang your squid here and challenge friends." /></section>
        : <>
          <Board />
          <section>
            <div className="row">
              <button onClick={async () => setInvite(await share('Play Freellion with me. It’s Family Feud backwards: the answer nobody else thinks of wins.', location.origin))}>Invite friends</button>
              <button className="link" onClick={logOut}>Log out</button>
              <DeleteAccount name={profile.name!} />
            </div>
            <p className="note" role="status">{invite}</p>
          </section>
        </>}
      <footer className="legal"><a href="/privacy/">Privacy Policy</a> <a href="/terms/">Terms of Service</a></footer>
    </div>
  )
}

function DeleteAccount({ name }: { name: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const remove = async () => {
    setBusy(true)
    setFailed(false)
    try { await api.deleteAccount(); await logOut() } catch { setFailed(true); setBusy(false) }
  }
  return (
    <>
      <button className="link" onClick={() => { setFailed(false); dialog.current!.showModal() }}>Delete my account</button>
      <dialog ref={dialog} aria-labelledby="delete-title" aria-describedby="delete-text">
        <div className="hanging"><Sprite art={SQUID} size={5} /></div>
        <h1 id="delete-title">Delete your account?</h1>
        <p id="delete-text">{name}’s squid leaves the leaderboard. Your name, dives and answers will be gone for good.</p>
        {failed && <p className="hint" role="alert">Your account was not deleted. Check your connection and try again.</p>}
        {/* The safe button comes first, because the browser focuses the first one. */}
        <button className="big" disabled={busy} onClick={() => dialog.current!.close()}>Keep my account</button>
        <button className="danger" disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Delete for good'}</button>
      </dialog>
    </>
  )
}

// Teaches the one rule by letting you try it: tap an answer and the squid sinks that far.
function Taster() {
  const [tried, setTried] = useState<number[]>([])
  const now = TASTERS[tried.at(-1)!]
  const tap = (i: number) => {
    setTried(t => [...t.filter(x => x !== i), i])
    scene.sink(POINTS[TASTERS[i].tier] * 10)
    sound.tier(TASTERS[i].tier)
  }
  return (
    <section className="taster">
      <h2>Which shark sinks deepest?</h2>
      <div className="row">{TASTERS.map((a, i) => (
        <button key={a.label} className={tried.includes(i) ? `tried t${a.tier}` : ''} onClick={() => tap(i)}>
          {a.label}{tried.includes(i) && <b> +{POINTS[a.tier]}</b>}
        </button>
      ))}</div>
      <p role="status">{now ? <><strong className={`t${now.tier}`}>{TIERS[now.tier]}.</strong> {SAY[now.tier]}</> : 'Tap one and watch the squid.'}</p>
    </section>
  )
}

function Board() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [span, setSpan] = useState<'week' | 'all'>('week')
  useEffect(() => { api.leaderboard().then(setRows, () => setFailed(true)) }, [])
  const ranked = (rows ?? []).filter(r => r[span] !== null).sort((a, b) => b[span]! - a[span]!)
  return (
    <section className="board">
      <div className="boardhead">
        <h2>Deepest dives</h2>
        <div role="group" aria-label="Time span">
          <button className="link" aria-pressed={span === 'week'} onClick={() => setSpan('week')}>This week</button>
          <button className="link" aria-pressed={span === 'all'} onClick={() => setSpan('all')}>All time</button>
        </div>
      </div>
      {failed && <p className="note" role="alert">Could not load the leaderboard. Refresh the page to try again.</p>}
      {rows && !ranked.length && <p className="note">Nobody has finished a dive {span === 'week' ? 'this week' : 'yet'}. Go first.</p>}
      {ranked.length > 0 && <ol className="ropes">{ranked.map((r, i) => (
        <li key={r.name} className={r.me ? 'me' : ''} data-zone={zoneAt(r[span]! * 10)} style={{ '--depth': r[span]! / 700 } as React.CSSProperties}>
          {i === 0 && <Sprite art={CROWN} size={3} />}
          <Sprite art={SQUID} size={i === 0 ? 5 : 3} />
          <span className="who">{r.name}{r.me && ' (you)'}</span>
          <b>{(r[span]! * 10).toLocaleString('en')} m</b>
          <span className="where">{ZONES[zoneAt(r[span]! * 10)].name}</span>
        </li>
      ))}</ol>}
    </section>
  )
}
