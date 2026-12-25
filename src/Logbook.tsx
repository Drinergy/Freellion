import { useEffect, useState } from 'react'
import { api, type Logbook as Data } from './api'
import { CHARACTERS } from './creatures'
import { Result } from './Result'
import { Loading, Sprite } from './sprites'
import { zoneAt, ZONES } from './zones'

const ARROW = ['...w.....', '..ww.....', '.wwwwwwww', 'wwwwwwwww', '.wwwwwwww', '..ww.....', '...w.....']
const THIS_YEAR = new Date().getFullYear()
const when = (iso: string) => {
  const d = new Date(iso)
  return d.toLocaleString('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', year: d.getFullYear() === THIS_YEAR ? undefined : 'numeric' })
}

export function Logbook({ onStart, onHome }: { onStart: (pack: string | null) => void; onHome: () => void }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState<string>(history.state?.dive ?? '')
  const [last, setLast] = useState(open) // coming back puts you on the dive you had open
  const load = async (before?: string) => {
    setBusy(true)
    setError('')
    try {
      const page = await api.dives(before)
      setData(old => before && old ? { ...page, dives: [...old.dives, ...page.dives] } : page)
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const show = () => { const { dive = '' } = history.state ?? {}; setOpen(dive); if (dive) setLast(dive) }
  useEffect(() => {
    load()
    addEventListener('popstate', show)
    return () => removeEventListener('popstate', show)
  }, [])

  if (open) return <Result dive={open} guest={false} onAgain={onStart} back="Back to your dives" onBack={() => history.back()} />
  if (!data && !error) return <Loading />
  return (
    <section>
      <h1>Your dives</h1>
      {data && <p className="lead">{data.total
        ? `${data.total.toLocaleString('en')} ${data.total === 1 ? 'dive' : 'dives'}. Deepest: ${(data.best * 10).toLocaleString('en')} m.`
        : 'No dives yet.'}</p>}
      <div className="row">
        {data?.total === 0 && <button className="big start" onClick={() => onStart(null)}>Start an Infinite dive</button>}
        <button className="goback" onClick={onHome}><Sprite art={ARROW} size={2} /> Home</button>
      </div>
      {data && data.total > 0 && <ol className="ropes logbook">{data.dives.map(d => {
        const metres = d.score * 10, zone = zoneAt(metres)
        return (
          <li key={d.id} data-zone={zone} style={{ '--depth': d.score / 700 } as React.CSSProperties}>
            <button autoFocus={d.id === last} onClick={() => { history.pushState({ dive: d.id }, ''); show() }}>
              <Sprite art={CHARACTERS.findLast(c => c.depth <= metres)!.art} size={2} />
              <b>{metres.toLocaleString('en')} m</b>
              <span className="where">{ZONES[zone].name}</span>
              <span>{d.pack ?? 'Infinite'}</span>
              <time dateTime={d.finished_at}>{when(d.finished_at)}</time>
            </button>
          </li>
        )
      })}</ol>}
      {error && <p className="error" role="alert">{error} {!data && <button className="link" onClick={() => load()}>Try again</button>}</p>}
      {data && data.dives.length < data.total && <button disabled={busy} onClick={() => load(data.dives.at(-1)!.finished_at)}>{busy ? 'Loading…' : 'Show more'}</button>}
    </section>
  )
}
