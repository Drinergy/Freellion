import { useEffect, useRef, useState } from 'react'
import { ARROW, Sprite } from './sprites'

const RIGHT = ARROW.map(row => [...row].reverse().join(''))

type Turn = { page: number; pages: number; onTurn: (by: 1 | -1) => void }

// Goes right after its list, and brings the top of that list back into view when the page turns.
// aria-disabled, not disabled: a disabled button would drop the keyboard's place.
export function Pager({ page, pages, onTurn }: Turn) {
  const bar = useRef<HTMLElement>(null), last = useRef(page)
  useEffect(() => { if (last.current !== page) bar.current?.previousElementSibling?.scrollIntoView(); last.current = page }, [page])
  if (pages < 2) return null
  const turn = (by: 1 | -1, off: boolean, label: React.ReactNode) => <button className="goback" aria-disabled={off} onClick={() => { if (!off) onTurn(by) }}>{label}</button>
  return (
    <nav ref={bar} className="row" aria-label="Pages">
      {turn(-1, page === 1, <><Sprite art={ARROW} size={2} /> Newer</>)}
      <span role="status">Page {page} of {pages}</span>
      {turn(1, page === pages, <>Older <Sprite art={RIGHT} size={2} /></>)}
    </nav>
  )
}

// Finished dives, one page at a time. The database gives the ones before a time, so this remembers where each page starts.
export function usePages<T extends { total: number; dives: { finished_at: string }[] }>(size: number, get: (before?: string) => Promise<T>) {
  const [starts, setStarts] = useState<(string | undefined)[]>([undefined])
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const busy = useRef(false)
  const load = async (next: typeof starts) => {
    if (busy.current) return
    busy.current = true
    setError('')
    try { setData(await get(next.at(-1))); setStarts(next) } catch (e) { setError((e as Error).message) } finally { busy.current = false }
  }
  useEffect(() => { load(starts) }, [])
  return {
    data, error, retry: () => load(starts), page: starts.length, pages: Math.ceil((data?.total ?? 0) / size),
    onTurn: (by: 1 | -1) => load(by < 0 ? starts.slice(0, -1) : [...starts, data!.dives.at(-1)!.finished_at]),
  }
}
