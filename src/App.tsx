import { useCallback, useEffect, useRef, useState } from 'react'
import { api, logIn, logInLocally, supabase, type Profile } from './api'
import { Challenges } from './Challenges'
import { CharacterPicker } from './Character'
import { characterOf, type Creature } from './creatures'
import { Dive } from './Dive'
import { Freellions } from './Freellions'
import { Home } from './Home'
import { Logbook } from './Logbook'
import { ProfilePage } from './ProfilePage'
import { Result } from './Result'
import { scene } from './scene'
import { isMuted, setMuted, sound } from './sound'
import { Loading, Sprite } from './sprites'

// A challenge link has to survive the trip to Google and back. It stays in the address until its dive starts,
// because a chat app's browser may refuse Google, and its "Open in browser" only takes the address along.
const challenged = new URLSearchParams(location.search).get('challenge')
if (challenged) sessionStorage.setItem('challenge', challenged)

const SOUND_ON = ['....w......', '...ww....y.', '..www.y...y', 'wwwww..y..y', 'wwwww..y..y', 'wwwww..y..y', '..www.y...y', '...ww....y.', '....w......']
const SOUND_OFF = ['....w......', '...ww......', '..www.e...e', 'wwwww..e.e.', 'wwwww...e..', 'wwwww..e.e.', '..www.e...e', '...ww......', '....w......']

export type Page = 'logbook' | 'profile' | 'challenges' | 'freellions'
type Screen = { at: 'home' | Page } | { at: 'dive' | 'result'; dive: string }

export function App() {
  const [user, setUser] = useState<string | null>(supabase ? null : '') // null until Supabase has checked for a session
  const [profile, setProfile] = useState<Profile | null>(null)
  const [me, setMe] = useState(scene.character())
  const [error, setError] = useState('')
  const [quiet, setQuiet] = useState(isMuted())
  const [screen, setScreen] = useState<Screen>(() => {
    const dive = sessionStorage.getItem('dive'), result = sessionStorage.getItem('result')
    return dive ? { at: 'dive', dive } : result ? { at: 'result', dive: result } : { at: history.state?.at ?? 'home' }
  })

  const refresh = useCallback(() => { setError(''); return api.profile().then(setProfile, e => setError(e.message)) }, [])
  useEffect(() => {
    const sub = supabase?.auth.onAuthStateChange((_, session) => setUser(session?.user.id ?? '')).data.subscription
    return () => sub?.unsubscribe()
  }, [])
  useEffect(() => {
    const tap = (e: MouseEvent) => {
      const b = (e.target as Element).closest('button')
      if (b && !b.closest('.mute, .dive form')) b.matches('.start, .pack') ? sound.dive() : sound.tap()
    }
    addEventListener('click', tap)
    return () => removeEventListener('click', tap)
  }, [])
  useEffect(() => {
    scrollTo(0, 0) // Home can be left while scrolled down
    if (profile) setError('') // without a profile, the error holds the only Try again button
  }, [screen])
  useEffect(() => { if (user !== null) refresh() }, [user, refresh])

  const play = (c: Creature) => { scene.setCharacter(c); setMe(c) }
  // Only the first profile sets the character. A later, slower reply could be older than the player's last pick.
  const loaded = !!profile
  const saved = useRef(me), saving = useRef(Promise.resolve())
  useEffect(() => { if (profile) play(saved.current = characterOf(profile.character)) }, [loaded])
  const pick = (c: Creature) => {
    if (c === me) return
    play(c)
    setError('')
    // One save at a time, so the last pick is the one that stays. After the last one, show what was really saved.
    const save = saving.current.then(() => api.setCharacter(c.name))
      .then(() => { saved.current = c; refresh() }, e => setError(e.message))
      .then(() => { if (saving.current === save) play(saved.current) })
    saving.current = save
  }

  const home = () => { history.replaceState(null, ''); sessionStorage.removeItem('dive'); sessionStorage.removeItem('result'); scene.sink(0); scene.light(1); setScreen({ at: 'home' }) }
  // Every Page, and a dive opened from Your dives, are steps in the browser's history, so a phone's Back button works there.
  const show = (at: Page) => { sessionStorage.removeItem('result'); scene.sink(0); setScreen(s => s.at === at ? s : { at }) }
  const visit = (at: Page) => { history.pushState({ at }, ''); show(at) }
  useEffect(() => {
    const move = () => { if (!sessionStorage.getItem('dive')) history.state ? show(history.state.at) : home() } // never out of a running dive
    addEventListener('popstate', move)
    return () => removeEventListener('popstate', move)
  }, [])
  const starting = useRef(false)
  const start = async (pack: string | null, challenge?: string) => {
    if (starting.current) return // a double click is one dive
    starting.current = true
    setError('')
    try {
      const dive = await api.startDive(pack, challenge)
      sessionStorage.setItem('dive', dive)
      sessionStorage.removeItem('result')
      if (challenge) { sessionStorage.removeItem('challenge'); history.replaceState(history.state, '', '/') }
      scene.sink(0)
      setScreen({ at: 'dive', dive })
    } catch (e) { setError((e as Error).message) } finally { starting.current = false }
  }
  const finish = (dive: string) => { sessionStorage.removeItem('dive'); sessionStorage.setItem('result', dive); setScreen({ at: 'result', dive }) }

  return (
    <>
      <div className="icons">
        {profile && screen.at !== 'dive' && <CharacterPicker me={me} deepest={profile.deepest} onOpen={refresh} onPick={pick} />}
        <button className="icon mute" role="switch" aria-label="Sound" title="Sound" aria-checked={!quiet} onClick={() => { setMuted(!quiet); setQuiet(!quiet); sound.tap() }}>
          <Sprite art={quiet ? SOUND_OFF : SOUND_ON} size={2} />
        </button>
      </div>
      <main>
        {error && <p className="error" role="alert">{error} {!profile && screen.at !== 'dive' && <button className="link" onClick={refresh}>Try again</button>}</p>}
        {screen.at === 'dive' ? <Dive key={screen.dive} dive={screen.dive} onDone={() => finish(screen.dive)} onLeave={home} />
          : !profile ? !error && <Loading />
          : !profile.guest && !profile.name ? <Name onDone={refresh} />
          : screen.at === 'result' ? <Result dive={screen.dive} guest={profile.guest} onAgain={start} onBack={home} />
          : screen.at === 'logbook' && !profile.guest ? <Logbook onStart={start} onHome={() => history.back()} />
          : screen.at === 'profile' && !profile.guest ? <ProfilePage profile={profile} me={me} refresh={refresh} onPick={pick} onVisit={visit} onHome={() => history.back()} />
          : screen.at === 'challenges' && !profile.guest ? <Challenges me={me} fresh={profile.new_challenges} onBack={() => history.back()} />
          : screen.at === 'freellions' && !profile.guest ? <Freellions packs={profile.packs} onBack={() => history.back()} />
          : <Home profile={profile} me={me} onStart={start} onVisit={visit} />}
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
        ? <button className="google" onClick={() => logIn().catch(e => setError(e.message))}><GoogleLogo /> Log in with Google</button>
        : <div className="row">
            <button onClick={() => logInLocally(false)}>Log in as a new player</button>
            <button onClick={() => logInLocally(true)}>Log in as test player 1</button>
          </div>}
      <p className="note">By logging in, you agree to the <a href="/terms/">Terms</a> and <a href="/privacy/">Privacy Policy</a>.</p>
      <p className="note">If Google does not open here, open this page in Safari or Chrome.</p>
      {!supabase && <p className="note">Local test mode. These stand in for Google.</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

// Google asks for its logo in its own colours, on a plain background.
const GoogleLogo = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
)

const Name = ({ onDone }: { onDone: () => void }) => <section><h1>What’s your name?</h1><NameForm onDone={onDone} /></section>

export function NameForm({ name, onDone, children }: { name?: string; onDone: () => void; children?: React.ReactNode }) {
  const [error, setError] = useState('')
  // onSubmit, not a form action: React clears the fields after an action, even a failed one.
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    try { await api.setName(String(new FormData(e.currentTarget).get('name'))); onDone() } catch (e) { setError((e as Error).message) }
  }
  return (
    <form onSubmit={submit} className="stack">
      <label>Shown on the leaderboard<input name="name" required maxLength={24} autoComplete="nickname" autoFocus defaultValue={name} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row"><button className="big">Save name</button>{children}</div>
    </form>
  )
}
