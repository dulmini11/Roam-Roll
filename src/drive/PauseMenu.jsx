import { useEffect, useRef } from 'react'
import { telemetry } from './telemetry'
import './pause.css'

// only while there's something to stop: not on the challenge cards, the finish or the results
const canPause = () => ['countdown', 'racing'].includes(telemetry.race?.phase)

/** Pause button, Esc / P, and the menu. Also pauses by itself when the player goes to another window. */
export default function PauseMenu({ location, paused, setPaused }) {
  const menu = useRef()
  const main = useRef()

  useEffect(() => {
    const pause = () => canPause() && setPaused(true)
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'KeyP') setPaused((on) => !on && canPause())
      else if (e.code === 'Escape' && !menu.current.open) {
        e.preventDefault() // or this same key press would close the menu again
        pause()
      }
    }
    const onHide = () => document.hidden && pause()
    window.addEventListener('keydown', onKey)
    window.addEventListener('blur', pause)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [])

  useEffect(() => {
    if (paused && !menu.current.open) {
      menu.current.showModal() // keeps the keyboard inside the menu; Esc closes it
      main.current.focus()
    } else if (!paused && menu.current.open) menu.current.close()
  }, [paused])

  const restart = () => {
    telemetry.restart = true
    setPaused(false)
  }

  return (
    <>
      <button className="sound-button pause-button" onClick={() => canPause() && setPaused(true)} aria-label="Pause" title="Pause (Esc)">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" /></svg>
      </button>
      <dialog className="pause" ref={menu} onClose={() => setPaused(false)} aria-labelledby="pause-title">
        <p>{location.name}</p>
        <h2 id="pause-title">Paused</h2>
        <button className="pause-item btn-primary" data-sound="move" ref={main} onClick={() => setPaused(false)}>Continue <kbd>Esc</kbd></button>
        <button className="pause-item" data-sound="start" onClick={restart}>Restart race</button>
        <a className="pause-item" data-sound="back" href="#/play">Leave race</a>
      </dialog>
    </>
  )
}
