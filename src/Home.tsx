import { useEffect, useRef, useState } from 'react'
import { version } from '../package.json'
import { api, logOut, type Challenge, type Profile, type Row } from './api'
import { LogIn } from './App'
import { SQUID } from './art'
import { characterOf, type Creature } from './creatures'
import { scene } from './scene'
import { share } from './share'
import { PACK_ART, Sprite } from './sprites'
import { zoneAt, ZONES } from './zones'

const CROWN = ['y..y..y', 'yy.y.yy', 'yyyyyyy', 'yeyyyey']

export function Home({ profile, me, onStart, onLogbook }: { profile: Profile; me: Creature; onStart: (pack: string | null, challenge?: string) => void; onLogbook: () => void }) {
  const id = sessionStorage.getItem('challenge')
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const [invite, setInvite] = useState('')
  useEffect(() => { if (id) api.challenge(id).then(setChallenge, () => {}) }, [id])
  // Scrolling down Home is a dive too: its last line is always 650 m down, among the whales.
  useEffect(() => {
    const dip = () => scene.sink(Math.min(1, Math.max(0, scrollY) / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * 650)
    dip()
    scene.play(true)
    addEventListener('scroll', dip, { passive: true })
    return () => { removeEventListener('scroll', dip); scene.play(false) }
  }, [])
  return (
    <div className="home">
      <section>
        <h1 className="logo" aria-label="Freellion">
          {[...'Freellion'].map((c, i) => <span key={i} aria-hidden="true" style={{ '--i': i } as React.CSSProperties}>{c}</span>)}
        </h1>
        <p className="lead">It’s like Family Feud. You dive deeper the rarer your answer.</p>
        {challenge && !challenge.mine && (
          <div className="challenge">
            <p><strong>{challenge.name} scored {challenge.score}</strong>{challenge.pack && ` in ${challenge.pack}`}. {challenge.taken ? 'You already took this challenge.' : 'You get the same seven questions.'}</p>
            {!challenge.taken && <button className="big" onClick={() => onStart(null, id!)}>Beat {challenge.name}</button>}
          </div>
        )}
        <button className="big start" onClick={() => onStart(null)}>Start an Infinite dive</button>
        <p className="note">7 mixed questions, 25 seconds each.</p>
      </section>
      <section>
        <h2>Pick a pack</h2>
        <div className="packs">{profile.packs.map(p => (
          <button key={p.slug} className={`pack ${p.slug}`} onClick={() => onStart(p.slug)}>
            <Sprite art={PACK_ART[p.slug] ?? SQUID} />
            <span>{p.name}</span>
          </button>
        ))}</div>
      </section>
      {profile.guest
        ? <section className="board"><h2>Deepest dives</h2><LogIn why="You’re playing as a guest. Log in to keep your dives, hang your squid here and challenge friends. Guest dives don’t move to your account." /></section>
        : <>
          <Board me={me} onLogbook={onLogbook} />
          <section>
            <div className="row">
              <button onClick={async () => setInvite(await share('Play Freellion with me. It’s like Family Feud. You dive deeper the rarer your answer.', location.origin))}>Invite friends</button>
              <button className="link" onClick={logOut}>Log out</button>
              <DeleteAccount name={profile.name!} me={me} />
            </div>
            <p className="note" role="status">{invite}</p>
          </section>
        </>}
      <footer className="legal"><a href="/how-to-play/">How to play</a> <a href="/privacy/">Privacy Policy</a> <a href="/terms/">Terms of Service</a> <a href="/changelog/">What’s new in v{version}</a></footer>
    </div>
  )
}

function DeleteAccount({ name, me }: { name: string; me: Creature }) {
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
        <div className="hanging"><Sprite art={me.art} size={me.art[0].length > 20 ? 3 : 5} /></div>
        <h1 id="delete-title">Delete your account?</h1>
        <p id="delete-text">{name} leaves the leaderboard. Your name, dives and answers will be gone for good.</p>
        {failed && <p className="hint" role="alert">Your account was not deleted. Check your connection and try again.</p>}
        {/* The safe button comes first, because the browser focuses the first one. */}
        <button className="big" disabled={busy} onClick={() => dialog.current!.close()}>Keep my account</button>
        <button className="danger" disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Delete for good'}</button>
      </dialog>
    </>
  )
}

function Board({ me, onLogbook }: { me: Creature; onLogbook: () => void }) {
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
          <Sprite art={(r.me ? me : characterOf(r.character)).art} size={i === 0 ? 5 : 3} />
          <span className="who">{r.name}{r.me && ' (you)'}</span>
          <b>{(r[span]! * 10).toLocaleString('en')} m</b>
          <span className="where">{ZONES[zoneAt(r[span]! * 10)].name}</span>
        </li>
      ))}</ol>}
      <button onClick={onLogbook}>Your dives</button>
    </section>
  )
}
