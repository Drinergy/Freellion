import { useEffect, useState } from 'react'
import { api } from './api'
import { CHARACTERS } from './creatures'
import { Pager, usePages } from './Pager'
import { Result } from './Result'
import { Back, Loading, Sprite } from './sprites'
import { zoneAt, ZONES } from './zones'

const THIS_YEAR = new Date().getFullYear()
export const when = (iso: string) => {
  const d = new Date(iso)
  return d.toLocaleString('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', year: d.getFullYear() === THIS_YEAR ? undefined : 'numeric' })
}

export function Logbook({ onStart, onHome }: { onStart: (pack: string | null) => void; onHome: () => void }) {
  const { data, error, retry, ...turn } = usePages(20, api.dives) // 20 like my_dives in the database
  const [open, setOpen] = useState<string>(history.state?.dive ?? '')
  const [last, setLast] = useState(open) // coming back puts you on the dive you had open
  const show = () => { const { dive = '' } = history.state ?? {}; setOpen(dive); if (dive) setLast(dive) }
  useEffect(() => {
    addEventListener('popstate', show)
    return () => removeEventListener('popstate', show)
  }, [])

  if (open) return <Result dive={open} guest={false} onBack={() => history.back()} />
  if (!data && !error) return <Loading />
  return (
    <section>
      <h1>Your dives</h1>
      {data && <p className="lead">{data.total
        ? `${data.total.toLocaleString('en')} ${data.total === 1 ? 'dive' : 'dives'}. Deepest: ${(data.best * 10).toLocaleString('en')} m.`
        : 'No dives yet.'}</p>}
      <div className="row">
        {data?.total === 0 && <button className="big start" onClick={() => onStart(null)}>Start an Infinite dive</button>}
        <Back to="Home" onClick={onHome} />
      </div>
      {data && data.total > 0 && <ol className="ropes logbook">{data.dives.map(d => {
        const metres = d.score * 10, zone = zoneAt(metres)
        return (
          <li key={d.id} data-zone={zone} style={{ '--depth': d.score / 700 } as React.CSSProperties}>
            <button autoFocus={d.id === last} onClick={() => { history.pushState({ at: 'logbook', dive: d.id }, ''); show() }}>
              <Sprite art={CHARACTERS.findLast(c => c.depth <= metres)!.art} size={2} />
              <b>{metres.toLocaleString('en')} m</b>
              <span className="where">{ZONES[zone].name}</span>
              <span>{d.pack ?? 'Infinite'}</span>
              <time dateTime={d.finished_at}>{when(d.finished_at)}</time>
            </button>
          </li>
        )
      })}</ol>}
      <Pager {...turn} />
      {error && <p className="error" role="alert">{error} {!data && <button className="link" onClick={retry}>Try again</button>}</p>}
    </section>
  )
}
