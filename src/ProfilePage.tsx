import { useRef, useState } from 'react'
import { api, logOut } from './api'
import type { Creature } from './creatures'
import { Back, Sprite } from './sprites'

export function ProfilePage({ name, me, onHome }: { name: string; me: Creature; onHome: () => void }) {
  return (
    <section>
      <div className="player"><Sprite art={me.art} size={me.art[0].length > 20 ? 3 : 5} /><h1>{name}</h1></div>
      <Back to="Home" onClick={onHome} />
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
