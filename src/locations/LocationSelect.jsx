import { LOCATIONS } from './locations'
import LocationArt from './LocationArt'
import { RULES } from './rules'
import '../landing/landing.css'
import './locations.css'

// First step after "Play": choose where to drive (then the car, the garage, and the race)
export default function LocationSelect() {
  const open = LOCATIONS.filter((l) => l.available).length

  return (
    <div className="pick">
      <div className="pick-glow" aria-hidden="true" />
      <header className="pick-top">
        <a className="btn btn-ghost" href="#/">← Home</a>
        <span className="pick-count">
          {open} / {LOCATIONS.length} unlocked
        </span>
      </header>

      <div className="pick-head">
        <p className="eyebrow">Choose a location</p>
        <h1>Where do you want to drive?</h1>
      </div>

      <div className="pick-grid">
        {LOCATIONS.map((l) => {
          const Tag = l.available ? 'a' : 'div'
          return (
            <Tag
              key={l.id}
              className={`pick-card ${l.available ? '' : 'locked'}`}
              href={l.available ? `#/garage/${l.id}` : undefined}
              aria-disabled={!l.available || undefined}
            >
              <LocationArt kind={l.art} />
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
                <span className={l.available ? 'btn btn-primary' : 'pick-soon'}>
                  {l.available ? 'Drive here →' : '🔒 Coming soon'}
                </span>
              </div>
            </Tag>
          )
        })}
      </div>
    </div>
  )
}
