import { useEffect, useRef, useState } from 'react'
import { api, logOut, type Profile } from './api'
import { NameForm, type Page } from './App'
import { LANTERN } from './art'
import { Crew } from './Character'
import { CHARACTERS, CREATURES, metBy, type Creature } from './creatures'
import { followScroll } from './scene'
import { Back, Sprite } from './sprites'
import { zoneAt, zoneEnd, ZONES } from './zones'

export function ProfilePage({ profile, me, refresh, onPick, onVisit, onHome }: { profile: Profile; me: Creature; refresh: () => Promise<void>; onPick: (c: Creature) => void; onVisit: (page: Page) => void; onHome: () => void }) {
  const name = profile.name!, { deepest } = profile, here = zoneAt(deepest)
  const [dives, setDives] = useState<number | null>(null)
  const [renaming, setRenaming] = useState<boolean | null>(null) // false once the form was closed, which puts the keyboard back on its button
  useEffect(() => { refresh(); api.dives().then(d => setDives(d.total), () => {}) }, []) // without the count, the line is only shorter
  useEffect(() => followScroll(deepest), [deepest]) // scrolling down takes you as deep as you have been
  return (
    <section className="profile">
      <Back to="Home" onClick={onHome} />
      <div className="player">
        <Sprite art={me.art} size={me.art[0].length > 20 ? 3 : 6} />
        {renaming
          ? <NameForm name={name} onDone={() => refresh().then(() => setRenaming(false))}><button type="button" className="link" onClick={() => setRenaming(false)}>Cancel</button></NameForm>
          : <div><h1>{name}</h1><button className="link" autoFocus={renaming === false} onClick={() => setRenaming(true)}>Change name</button></div>}
      </div>
      <h2>{deepest ? <>You’ve been <span className="num">{deepest.toLocaleString('en')} m</span> down</> : 'You haven’t gone down yet'}</h2>
      <p>{deepest
        ? <>{metBy(deepest).length} of {CREATURES.length} creatures met{dives !== null && ` in ${dives.toLocaleString('en')} ${dives === 1 ? 'dive' : 'dives'}`}. Pick one you’ve met to play as it.</>
        : `${CREATURES.length} creatures live down here. Meet one on a dive to play as it.`}</p>
      <div className="row">
        <button onClick={() => onVisit('challenges')}>Your challenges{profile.new_challenges > 0 && ` (${profile.new_challenges} new)`}</button>
        <button onClick={() => onVisit('freellions')}>Freellions found</button>
      </div>
      <ol className="depths">{ZONES.map((z, i) => (
        <li key={z.name} data-zone={i} className={i > here ? 'ahead' : ''} style={{ '--at': i < here ? 1 : i > here ? 0 : (deepest - z.from) / (zoneEnd(i) - z.from) } as React.CSSProperties}>
          {i === here && <Sprite art={LANTERN} size={4} />}
          <h3>{z.name} <span>{z.from.toLocaleString('en')} m</span></h3>
          <Crew of={CHARACTERS.filter(c => zoneAt(c.depth) === i)} me={me} deepest={deepest} onPick={onPick} />
        </li>
      ))}</ol>
      <div className="row">
        <button className="link" onClick={logOut}>Log out</button>
        <DeleteAccount name={name} me={me} />
      </div>
    </section>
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
