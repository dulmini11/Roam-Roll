import { useEffect, useSyncExternalStore } from 'react'
import { isMusicOn, onMusicChange, setMusicOn } from './music'

export const useMusicOn = () => useSyncExternalStore(onMusicChange, isMusicOn)

/** Music on / off, also with the N key; the choice is remembered. */
export default function MusicButton() {
  const on = useMusicOn()
  useEffect(() => {
    const key = (e) => e.code === 'KeyN' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && setMusicOn(!isMusicOn())
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return (
    <button className="sound-button music-button" type="button" aria-pressed={on} aria-label="Music" title={on ? 'Music off (N)' : 'Music on (N)'} onClick={(e) => { setMusicOn(!on); e.currentTarget.blur() }}>
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 17.5V6l10-2v11.5" />
        <circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" />
        <circle cx="16.5" cy="15.5" r="2.5" fill="currentColor" />
        {!on && <path d="m4 4 16 16" />}
      </svg>
    </button>
  )
}
