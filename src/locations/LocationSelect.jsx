import { isOpen, LOCATIONS, lockText } from './locations'
import LocationArt from './LocationArt'
import LockChain from './LockChain'
import { RULES } from './rules'
import '../landing/landing.css'
import './locations.css'

// First step after "Play": choose where to drive (then the car, the garage, and the race)
export default function LocationSelect() {
  const open = LOCATIONS.filter(isOpen).length

  return (
    <div className="pick">
      <div className="pick-glow" aria-hidden="true" />
      <header className="pick-top">
        <a className="btn btn-ghost" href="#/">← Home</a>
        <div className="pick-side">
          <span className="pick-count">
            {open} / {LOCATIONS.length} unlocked
          </span>
          <a className="btn btn-ghost" href="#/progress">My progress</a>
        </div>
      </header>

      <div className="pick-head">
        <p className="eyebrow">Choose a location</p>
        <h1>Where do you want to drive?</h1>
      </div>

      <div className="pick-grid">
        {LOCATIONS.map((l) => {
          const free = isOpen(l)
          const Tag = free ? 'a' : 'div'
          return (
            <Tag
              key={l.id}
              className={`pick-card ${free ? '' : 'locked'}`}
              href={free ? `#/garage/${l.id}` : undefined}
              aria-disabled={!free || undefined}
            >
              <LocationArt kind={l.art} />
              {!free && <LockChain />}
              <div className="pick-body">
                <span className="loc-num">Location {l.number}</span>
                <h2>{l.name}</h2>
                <p>{l.tagline}</p>
                {l.available && <p className="pick-goal">🏁 {RULES[l.id].modes.map((m) => m.goal).join(' or ')}</p>}
                <ul className="pick-tags">
                  {l.tags.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                <span className={free ? 'btn btn-primary' : 'pick-soon'}>
                  {free ? 'Drive here →' : lockText(l)}
                </span>
              </div>
            </Tag>
          )
        })}
      </div>
    </div>
  )
}
