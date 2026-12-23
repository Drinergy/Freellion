import { useCallback, useEffect, useRef, useState } from 'react'
import { api, logIn, logInLocally, supabase, type Profile } from './api'
import { Dive } from './Dive'
import { Home } from './Home'
import { Result } from './Result'
import { scene } from './scene'
import { isMuted, setMuted, sound } from './sound'

// A challenge link has to survive the trip to Google and back.
const challenged = new URLSearchParams(location.search).get('challenge')
if (challenged) {
  sessionStorage.setItem('challenge', challenged)
  history.replaceState(null, '', '/')
}

type Screen = { at: 'home' } | { at: 'dive' | 'result'; dive: string }

export function App() {
  const [user, setUser] = useState<string | null>(supabase ? null : '') // null until Supabase has checked for a session
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState('')
  const [quiet, setQuiet] = useState(isMuted())
  const [screen, setScreen] = useState<Screen>(() => {
    const dive = sessionStorage.getItem('dive'), result = sessionStorage.getItem('result')
    return dive ? { at: 'dive', dive } : result ? { at: 'result', dive: result } : { at: 'home' }
  })

  const refresh = useCallback(() => { setError(''); return api.profile().then(setProfile, e => setError(e.message)) }, [])
  useEffect(() => {
    const sub = supabase?.auth.onAuthStateChange((_, session) => setUser(session?.user.id ?? '')).data.subscription
    return () => sub?.unsubscribe()
  }, [])
  useEffect(() => {
    const tap = (e: MouseEvent) => {
      const b = (e.target as Element).closest('button')
      if (b && !b.closest('.mute, .taster, .dive form')) b.matches('.start, .pack') ? sound.dive() : sound.tap()
    }
    addEventListener('click', tap)
    return () => removeEventListener('click', tap)
  }, [])
  useEffect(() => { scrollTo(0, 0) }, [screen]) // Home can be left while scrolled down. Braces matter: scrollTo returns a promise in new browsers
  useEffect(() => { if (user !== null) refresh() }, [user, refresh])

  const home = () => { sessionStorage.removeItem('dive'); sessionStorage.removeItem('result'); scene.sink(0); scene.light(1); setScreen({ at: 'home' }) }
  const starting = useRef(false)
  const start = async (pack: string | null, challenge?: string) => {
    if (starting.current) return // a double click is one dive
    starting.current = true
    setError('')
    try {
      const dive = await api.startDive(pack, challenge)
      sessionStorage.setItem('dive', dive)
      sessionStorage.removeItem('result')
      if (challenge) sessionStorage.removeItem('challenge')
      scene.sink(0)
      setScreen({ at: 'dive', dive })
    } catch (e) { setError((e as Error).message) } finally { starting.current = false }
  }
  const finish = (dive: string) => { sessionStorage.removeItem('dive'); sessionStorage.setItem('result', dive); setScreen({ at: 'result', dive }) }

  return (
    <>
      <button className="mute" role="switch" aria-checked={!quiet} onClick={() => { setMuted(!quiet); setQuiet(!quiet); sound.tap() }}>
        Sound <span aria-hidden="true">{quiet ? 'off' : 'on'}</span>
      </button>
      <main>
        {error && <p className="error" role="alert">{error} {!profile && screen.at !== 'dive' && <button className="link" onClick={refresh}>Try again</button>}</p>}
        {screen.at === 'dive' ? <Dive key={screen.dive} dive={screen.dive} onDone={() => finish(screen.dive)} onLeave={home} />
          : !profile ? !error && <p>Loading…</p>
          : !profile.guest && !profile.name ? <Name onDone={refresh} />
          : screen.at === 'result' ? <Result dive={screen.dive} guest={profile.guest} onAgain={start} onHome={home} />
          : <Home profile={profile} onStart={start} />}
      </main>
    </>
  )
}

export function LogIn({ why }: { why: string }) {
  const [error, setError] = useState('')
  return (
    <div className="login">
      <p>{why}</p>
      {supabase
        ? <button onClick={() => logIn().catch(e => setError(e.message))}>Log in with Google</button>
        : <div className="row">
            <button onClick={() => logInLocally(false)}>Log in as a new player</button>
            <button onClick={() => logInLocally(true)}>Log in as test player 1</button>
          </div>}
      {!supabase && <p className="note">Local test mode. These stand in for Google.</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

function Name({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState('')
  // onSubmit, not a form action: React clears the fields after an action, even a failed one.
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    try { await api.setName(String(new FormData(e.currentTarget).get('name'))); onDone() } catch (e) { setError((e as Error).message) }
  }
  return (
    <section>
      <h1>What’s your name?</h1>
      <form onSubmit={submit} className="stack">
        <label>Shown on the leaderboard<input name="name" required maxLength={24} autoComplete="nickname" autoFocus /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="big">Save name</button>
      </form>
    </section>
  )
}
