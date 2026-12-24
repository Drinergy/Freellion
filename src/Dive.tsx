import { useCallback, useEffect, useRef, useState } from 'react'
import { api, TIERS, type Prompt, type Verdict } from './api'
import { metBy } from './creatures'
import { scene } from './scene'
import { sound } from './sound'
import { Loading, Sprite } from './sprites'
import { FLOOR, zoneAt, zoneEnd, ZONES } from './zones'

type Reveal = { label: string; typed: string; tier: number; points: number; entered?: string; met?: ReturnType<typeof metBy>[number] } | 'timeout'
const PRAISE = ['Everyone says that one.', 'Fair, but the shoal got there first.', 'Good pull.', 'Very few people reach this.', 'Hardly anyone says that one.']

export function Dive({ dive, onDone, onLeave }: { dive: string; onDone: () => void; onLeave: () => void }) {
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [ends, setEnds] = useState(0)
  const [left, setLeft] = useState(25)
  const [score, setScore] = useState(0)
  const [hint, setHint] = useState('')
  const [reveal, setReveal] = useState<Reveal | null>(null)
  const [error, setError] = useState('')
  const busy = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const gone = useRef(false) // replies that arrive after leaving must not move the sea or change the screen
  useEffect(() => () => { gone.current = true }, [])

  const next = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    setError('')
    try {
      const p = await api.nextPrompt(dive)
      if (gone.current) return
      if (!p) return onDone()
      setPrompt(p)
      setScore(p.score)
      scene.sink(p.score * 10)
      setEnds(performance.now() + p.seconds * 1000)
      setLeft(p.seconds)
      setReveal(null)
      setHint('')
    } catch (e) { setError((e as Error).message) } finally { busy.current = false }
  }, [dive, onDone])

  const started = useRef(false)
  useEffect(() => { if (!started.current) { started.current = true; next() } }, [next])
  useEffect(() => { if (prompt && !reveal) input.current?.focus() }, [prompt, reveal])

  const accept = useCallback((v: Extract<Verdict, { status: 'accepted' }>, typed: string) => {
    setError('')
    sound.tier(v.tier)
    setScore(v.score)
    scene.sink(v.score * 10)
    scene.light(1)
    scene.burst(v.tier)
    const zone = zoneAt(v.score * 10), fresh = zone > zoneAt(score * 10)
    if (fresh) setTimeout(() => sound.zone(zone), v.tier === 4 ? 1700 : v.tier === 3 ? 900 : 650) // after the notes for the answer
    setReveal({ ...v, typed, entered: fresh ? ZONES[zone].name : undefined, met: metBy(v.score * 10).filter(c => c.depth > score * 10).at(-1) })
  }, [score])

  const timeUp = useCallback(async (pos: number) => {
    busy.current = true
    // If this call is lost, the server closes the prompt by its own clock.
    const v = await api.endPrompt(dive, pos).catch(() => null)
    if (gone.current) return
    busy.current = false
    if (v) return accept(v, v.label) // it was accepted, but the reply got lost
    sound.timeout()
    scene.light(0)
    setReveal('timeout')
  }, [dive, accept])

  useEffect(() => {
    if (!prompt || reveal) return
    let ticked = 6
    const timer = setInterval(() => {
      const s = Math.max(0, (ends - performance.now()) / 1000)
      setLeft(s)
      scene.light(s / 25)
      if (s > 0 && s <= 5 && Math.ceil(s) < ticked) { ticked = Math.ceil(s); sound.tick() }
      if (s === 0 && !busy.current) { clearInterval(timer); timeUp(prompt.pos) }
    }, 100)
    return () => clearInterval(timer)
  }, [prompt, reveal, ends, timeUp])

  // A plain form submit, so Enter also behaves with Japanese and Chinese keyboards.
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const typed = input.current!.value.trim()
    if (!typed || busy.current || !prompt) return
    busy.current = true
    setError('')
    try {
      const v = await api.submit(dive, prompt.pos, typed)
      if (gone.current) return
      if (v.status === 'accepted') {
        accept(v, typed)
      } else if (v.status === 'late') {
        await timeUp(prompt.pos) // this clock can lag the server's, for example after the phone slept
      } else {
        sound.no()
        setHint(v.status === 'unclear' ? `“${typed}” could be two things. Check the spelling.` : `“${typed}” is not on our list. Try another.`)
        input.current!.select()
      }
    } catch (err) { setError((err as Error).message) } finally { busy.current = false }
  }

  if (!prompt && !error) return <Loading><button className="link" onClick={onLeave}>Leave dive</button></Loading>
  const zone = zoneAt(score * 10)
  return (
    <section className="dive">
      <Gauge metres={score * 10} />
      <div className="hud">
        <span className="depth"><b><span ref={scene.meter} aria-hidden="true" /><span className="sr">{(score * 10).toLocaleString('en')}</span> m</b> {ZONES[zone].name}</span>
        <span><b>{score}</b> points</span>
        <button className="link" onClick={onLeave}>Leave dive</button>
      </div>
      {error && <p className="error" role="alert">{error} <button className="link" onClick={next}>Try again</button></p>}
      {prompt && (
        <>
          <ol className="pips" aria-label={`Question ${prompt.pos} of 7`}>
            {Array.from({ length: 7 }, (_, i) => <li key={i} className={i + 1 < prompt.pos ? 'done' : i + 1 === prompt.pos ? 'now' : ''} />)}
          </ol>
          <h1 className="prompt">{prompt.text}</h1>
          {!reveal ? (
            <form onSubmit={submit}>
              <div className="answer">
                <input ref={input} key={prompt.pos} aria-label="Your answer" aria-describedby="hint" maxLength={80}
                  placeholder="Type one answer" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go" />
                <button className="big">Dive</button>
              </div>
              <p className={left <= 5 ? 'clock low' : 'clock'} role="timer"><b>{Math.ceil(left)}</b> seconds of light left</p>
              <p id="hint" className="hint" role="status">{hint}</p>
            </form>
          ) : (
            <div className={`reveal t${reveal === 'timeout' ? 'x' : reveal.tier}`} role="status">
              {reveal === 'timeout' ? (
                <><h2>The light went out</h2><p>No points this time. If we missed a right answer, you can send it in after the dive.</p></>
              ) : (
                <>
                  <h2>{TIERS[reveal.tier]}</h2>
                  <p className="caught">{reveal.label}{reveal.label.toLowerCase() !== reveal.typed.toLowerCase() && <small> from “{reveal.typed}”</small>}</p>
                  <p><b>+{reveal.points}</b> points, {(reveal.points * 10).toLocaleString('en')} m deeper. {PRAISE[reveal.tier]}</p>
                </>
              )}
              {reveal !== 'timeout' && reveal.entered && <p className="entered">You reached <strong>{reveal.entered}</strong></p>}
              {reveal !== 'timeout' && reveal.met && <p className="met"><Sprite art={reveal.met.art} size={3} /> <span>You met <strong>{reveal.met.name}</strong></span></p>}
              {/* The panel can still be hidden behind the drop. A second Enter must not skip it unseen. */}
              <button className="big" autoFocus onClick={e => { if (getComputedStyle(e.currentTarget.parentElement!).opacity !== '0') next() }}>{prompt.pos === 7 ? 'See your dive' : 'Next question'}</button>
            </div>
          )}
        </>
      )}
    </section>
  )
}

// Every zone gets the same length, so the shallow ones stay readable. Places you have not reached keep their names to themselves.
function Gauge({ metres }: { metres: number }) {
  const zone = zoneAt(metres)
  const share = Math.min(1, (metres - ZONES[zone].from) / (zoneEnd(zone) - ZONES[zone].from))
  return (
    <div className="gauge" aria-hidden="true" style={{ '--at': (zone + (metres >= FLOOR ? 1 : share)) / ZONES.length } as React.CSSProperties}>
      {ZONES.map((z, i) => <i key={z.name} className={i <= zone ? 'reached' : ''}><span>{i <= zone ? z.name : `${z.from.toLocaleString('en')} m`}</span></i>)}
      <b />
    </div>
  )
}
