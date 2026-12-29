import { useEffect, useRef, useState } from 'react'
import { isSoundOn, setSoundOn } from './sound'
import { playButton } from '../shared/uiSound'
import './soundbutton.css'

/** Sound on / off, also with the M key; the choice is remembered. menu = on the pages outside a race */
export default function SoundButton({ menu }) {
  const [on, setOn] = useState(isSoundOn)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) return void (first.current = false)
    setSoundOn(on)
    if (on && menu) playButton('go') // hear at once that it's on
  }, [on, menu])
  useEffect(() => {
    const key = (e) => e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && setOn((v) => !v)
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return (
    <button className={`sound-button${menu ? ' menu-sound' : ''}`} type="button" aria-pressed={on} aria-label="Sound" title={on ? 'Sound off (M)' : 'Sound on (M)'} onClick={(e) => { setOn(!on); e.currentTarget.blur() }}>
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
        {on ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
      </svg>
    </button>
  )
}
