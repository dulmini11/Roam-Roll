import { useEffect, useRef, useState } from 'react'
import './phonenotice.css'

const KEY = 'roam-roll-phone-ok'
const seen = () => {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}
const remember = (v) => {
  try {
    sessionStorage.setItem(KEY, v)
  } catch { /* asked again next time */ }
}

// a phone or tablet: touch, and no mouse or trackpad
export const isPhone = () =>
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 0 && !window.matchMedia('(any-pointer: fine)').matches)

/** true = this device can't drive, unless the player said there's a keyboard */
export const cantDrive = () => isPhone() && seen() !== 'keyboard'

/**
 * Tells phone players that driving needs a computer.
 * Shown once per visit when the game opens; `race` = in place of a race, which would only load for nothing.
 */
export default function PhoneNotice({ race, onKeyboard }) {
  const [open, setOpen] = useState(() => race || !seen())
  const [copied, setCopied] = useState(false)
  const main = useRef()
  useEffect(() => {
    if (open) main.current?.focus({ preventScroll: true })
  }, [open])
  if (!open) return null

  const copy = async () => {
    const link = window.location.href.split('#')[0]
    try {
      if (navigator.share) await navigator.share({ title: 'Roam & Roll', url: link })
      else {
        await navigator.clipboard.writeText(link)
        setCopied(true)
      }
    } catch { /* the player closed the share sheet */ }
  }

  return (
    <div className={`phone${race ? ' is-race' : ''}`} role="dialog" aria-modal={!race} aria-labelledby="phone-title">
      <div className="phone-card">
        <svg viewBox="0 0 96 64" aria-hidden="true">
          <rect x="14" y="4" width="68" height="42" rx="4" />
          <path d="M4 56h88M40 46v10M56 46v10" />
          <path className="phone-road" d="M40 40l5-22h6l5 22M48 22v4M48 31v5" />
        </svg>
        <h2 id="phone-title">Better on a computer</h2>
        <p>
          {race ? 'Races are locked on phones, because you drive with a keyboard.' : 'Roam & Roll is made for a big screen and a keyboard, so races are locked on phones.'} Open it on a
          computer for the best experience.
        </p>
        <button ref={main} className="btn btn-primary" onClick={copy}>{copied ? 'Link copied' : 'Send me the link'}</button>
        {race ? (
          <>
            <a className="btn btn-ghost" href="#/play">Back to locations</a>
            <button className="phone-keys" onClick={() => (remember('keyboard'), onKeyboard())}>I have a keyboard</button>
          </>
        ) : (
          <button className="btn btn-ghost" onClick={() => (remember('seen'), setOpen(false))}>Just look around</button>
        )}
      </div>
    </div>
  )
}
