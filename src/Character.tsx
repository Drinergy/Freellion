import { useRef } from 'react'
import { CHARACTERS, type Creature } from './creatures'
import { Sprite } from './sprites'

// Everyone you have met on a dive can carry the lantern. The rest stay shadows with a depth to aim for.
export function Crew({ of, me, deepest, onPick }: { of: Creature[]; me: Creature; deepest: number; onPick: (c: Creature) => void }) {
  return (
    <ul className="crew">{of.map(c => {
      const met = c.depth <= deepest
      return (
        <li key={c.name}>
          <button aria-pressed={c === me} disabled={!met} onClick={() => onPick(c)}>
            <Sprite art={c.art} size={2} />
            <span>{met ? c.name.replace(/^an? /, '') : <><span className="sr">Someone at </span><span className="num">{c.depth.toLocaleString('en')} m</span></>}</span>
          </button>
        </li>
      )
    })}</ul>
  )
}

export function CharacterPicker({ me, deepest, onOpen, onPick }: { me: Creature; deepest: number; onOpen: () => void; onPick: (c: Creature) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button className="icon" aria-label="Change character" title="Change character" onClick={() => { onOpen(); dialog.current!.showModal() }}><Sprite art={me.art} size={2} /></button>
      <dialog ref={dialog} className="cast" aria-labelledby="cast-title" aria-describedby="cast-text">
        <h1 id="cast-title">Who holds the lantern?</h1>
        <p id="cast-text">Meet a creature on a dive to play as it.</p>
        <Crew of={CHARACTERS} me={me} deepest={deepest} onPick={c => { onPick(c); dialog.current!.close() }} />
        <button className="big" onClick={() => dialog.current!.close()}>Close</button>
      </dialog>
    </>
  )
}
