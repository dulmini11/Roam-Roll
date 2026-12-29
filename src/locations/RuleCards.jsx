import { useEffect, useRef } from 'react'
import './rulecards.css'

// one simple picture per kind of rule, drawn in the card's own colour
const ART = {
  time: (
    <>
      <circle cx="60" cy="68" r="38" />
      <path d="M50 14h20M60 14v16M89 35l7-7" />
      <path className="is-solid" d="M60 68V44A24 24 0 0 1 81 80z" />
      <path d="M60 68V44" />
    </>
  ),
  rivals: (
    <>
      <path d="M36 108V18" />
      <path d="M36 20c18-9 32 9 52 0v44c-20 9-34-9-52 0z" />
      <path className="is-solid" d="M36 20c6-3 12-3 17-2v15c-5-1-11-1-17 2zM53 33c6 2 12 4 18 5v15c-6-1-12-3-18-5zM71 23c6 1 11 0 17-3v15c-6 3-11 4-17 3zM36 50c6-3 12-3 17-2v13c-5-1-11 0-17 3zM71 53c6 1 11 0 17-3v14c-6 3-11 3-17 2z" />
    </>
  ),
  checkpoints: (
    <>
      <path d="M22 106V34M98 106V34" />
      <path className="is-solid" d="M16 20h88v22H16z" />
      <path d="M16 20h88v22H16zM52 106l5-46M68 106l-5-46" />
      <path d="M60 54v8M60 74v10M60 94v12" />
    </>
  ),
  damage: (
    <>
      <path className="is-solid" d="M60 14l38 14v28c0 26-16 42-38 52z" />
      <path d="M60 14l38 14v28c0 26-16 42-38 52-22-10-38-26-38-52V28z" />
      <path d="M66 32L50 56l18 8-14 24" />
    </>
  ),
  police: (
    <>
      <path className="is-solid" d="M32 78V60a28 28 0 0 1 28-28v46z" />
      <path d="M32 78V60a28 28 0 0 1 56 0v18M22 78h76v18H22zM60 32v46" />
      <path d="M60 8v10M24 22l7 8M96 22l-7 8M8 52l10 2M112 52l-10 2" />
    </>
  ),
}

/** The rules of a location as glass cards; picking one starts it */
export default function RuleCards({ modes, laps, onPick }) {
  const first = useRef()
  useEffect(() => first.current.focus({ preventScroll: true }), [])
  return (
    <div className="rules">
      {modes.map((m, k) => (
        <button key={k} data-sound="start" ref={k ? undefined : first} className={`rule rule-${m.rule.type}`} style={{ '--k': k }} onClick={() => onPick(k)}>
          <span className="rule-top">
            <span>{laps} {laps > 1 ? 'laps' : 'lap'}</span>
            <b>{String(k + 1).padStart(2, '0')}</b>
          </span>
          <svg className="rule-art" viewBox="0 0 120 120" aria-hidden="true">{ART[m.rule.type]}</svg>
          <strong>{m.goal}</strong>
          <span className="rule-how">{m.how}</span>
          <span className="rule-go">Start <i aria-hidden="true">→</i></span>
        </button>
      ))}
    </div>
  )
}
