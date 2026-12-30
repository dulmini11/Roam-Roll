import { useState } from 'react'
import { useProgress } from '@react-three/drei'
import CarStage from './CarStage'
import HeroSmoke from './HeroSmoke'
import { CARS } from '../shared/cars'
import { isOpen, LOCATIONS, lockText } from '../locations/locations'
import LocationArt from '../locations/LocationArt'
import LockChain from '../locations/LockChain'
import './landing.css'

// download progress while a newly picked car loads
function CarLoading({ ready }) {
  const { active, progress } = useProgress()
  if (ready) return null
  return (
    <div className="car-loading">
      <span className="spinner" />
      {active ? `Loading car… ${Math.round(progress)}%` : 'Getting the car ready…'}
    </div>
  )
}

// the best-looking cars; the Garage page has them all
const SHOWCASE = ['turbo-legend', 'gt-striker', 'open-top', 'street'].map((id) => CARS.find((c) => c.id === id))

export default function Landing() {
  const [carIndex, setCarIndex] = useState(0)
  const [ready, setReady] = useState(null) // id of the car that's on the stage
  const car = SHOWCASE[carIndex]

  return (
    <div className="landing">
      <div className="guides" aria-hidden="true">
        <span />
        <span />
      </div>

      {/* NAV */}
      <header className="nav">
        <nav className="nav-pill">
          <a href="#top" className="active">Home</a>
          <a href="#/garage">Garage</a>
          <a href="#/progress">My progress</a>
          <a href="#locations">Locations</a>
          <a href="#about">About</a>
        </nav>
        <a className="btn btn-primary nav-play" href="#/play">
          Play Now <span className="dot" />
        </a>
      </header>

      {/* HERO */}
      <section className="hero" id="top">
        <img className="hero-car" src="/hero/car.webp" width="2560" height="1360" alt="A black racing car with a thin red light on a shiny floor" fetchpriority="high" />
        <HeroSmoke />
        <h1 className="hero-title">
          <span>Roam</span> <span>&amp; Roll</span>
        </h1>

        <p className="hero-tag">Pick a car, pick a place, and drive at full speed.</p>

        <a className="hero-play" href="#/play" aria-label="Play">
          <span className="ring" />
          <span className="core">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
            </svg>
          </span>
          <span className="label">Play</span>
        </a>

        <div className="hero-foot">
          <div className="socials">
            <a href="https://github.com/dulmini11/Roam-Roll" target="_blank" rel="noreferrer" aria-label="GitHub">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.7.3 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z" />
              </svg>
            </a>
          </div>
          <a className="scroll-cue" href="#about">
            <span className="mouse" />
            Scroll to explore
          </a>
        </div>
      </section>

      {/* ABOUT ROW */}
      <section className="about" id="about">
        <h2 className="about-q">
          Why
          <br />
          Roam?
        </h2>
        <p className="about-text">
          <span className="drop">N</span>o fuel to buy, no rules to learn. Just a living little world, cars that each drive their own way, and a winding road that is always worth one more lap.
        </p>
        <div className="about-cta">
          <h3>Pick a Ride. Pick a Road.</h3>
          <a className="btn btn-ghost" href="#garage">
            Open Garage
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 13l2-5a2 2 0 0 1 2-1h10a2 2 0 0 1 2 1l2 5v5h-3v-2H6v2H3z" />
            </svg>
          </a>
        </div>
      </section>

      {/* GARAGE */}
      <section className="garage" id="garage">
        <div className="garage-copy">
          <p className="eyebrow">The Garage</p>
          <h2>
            Not Just
            <br />A Car Game.
          </h2>
          <div className="garage-rule" />
          <div className="car-tabs" role="tablist">
            {SHOWCASE.map((c, i) => (
              <button
                key={c.id}
                role="tab"
                aria-selected={i === carIndex}
                className={i === carIndex ? 'on' : ''}
                style={{ '--glow': c.glow }}
                onClick={() => setCarIndex(i)}
              >
                <span className="num">0{i + 1}</span>
                {c.name}
              </button>
            ))}
          </div>
          <p className="car-blurb">
            {car.blurb}
          </p>
          <dl className="stats">
            {Object.entries(car.stats).map(([k, v]) => (
              <div key={k} className="stat">
                <dt>{k}</dt>
                <dd>
                  <span style={{ width: `${v}%`, background: car.glow }} />
                </dd>
                <b>{v}</b>
              </div>
            ))}
          </dl>
          <a className="btn btn-primary select-car" href="#/garage">
            Select your car <span aria-hidden="true">→</span>
          </a>
          <p className="more-cars">{CARS.length} cars in the Garage</p>
        </div>
        <div className="garage-view" style={{ '--glow': car.glow }}>
          <CarStage car={car} camera={[6, 2.2, 6.5]} fov={32} ready={ready === car.id} onReady={setReady} />
          <CarLoading ready={ready === car.id} />
          <div className="garage-nav">
            <button aria-label="Previous car" onClick={() => setCarIndex((carIndex - 1 + SHOWCASE.length) % SHOWCASE.length)}>
              ‹
            </button>
            <span>
              <b>{String(carIndex + 1).padStart(2, '0')}</b> / {String(SHOWCASE.length).padStart(2, '0')}
            </span>
            <button aria-label="Next car" onClick={() => setCarIndex((carIndex + 1) % SHOWCASE.length)}>
              ›
            </button>
          </div>
          <span className="drag-hint">Drag to spin</span>
        </div>
      </section>

      {/* LOCATIONS */}
      <section className="locations" id="locations">
        <div className="section-head">
          <p className="eyebrow">Locations</p>
          <h2>Every Road Is An Invitation.</h2>
        </div>
        <div className="loc-grid">
          {LOCATIONS.map((l) => (
            <a
              key={l.id}
              className={`loc-card ${isOpen(l) ? '' : 'locked'}`}
              href={isOpen(l) ? `#/garage/${l.id}` : undefined}
              aria-disabled={!isOpen(l)}
            >
              <LocationArt kind={l.art} />
              {!isOpen(l) && <LockChain />}
              <div className="loc-body">
                <span className="loc-num">{l.number}</span>
                <h3>{l.name}</h3>
                <p>{!isOpen(l) && l.available ? lockText(l) : l.tagline}</p>
              </div>
              <span className="loc-badge">{isOpen(l) ? 'Play' : l.available ? 'Locked' : 'Coming soon'}</span>
            </a>
          ))}
        </div>
      </section>

      {/* STATEMENT */}
      <section className="statement">
        <div className="streaks" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} style={{ '--i': i }} />
          ))}
        </div>
        <h2>
          <span className="big">W</span>e Believe The Road
          <br />
          Has No Finish Line.
        </h2>
        <a className="btn btn-primary" href="#/play">
          Choose a Location →
        </a>
      </section>

      <footer className="footer">
        <span className="brand">Roam &amp; Roll</span>
        <span>A tiny open-world driving game · made with React &amp; three.js · <a href="#/about">About this game</a> · <a href="https://dulmini.netlify.app" target="_blank" rel="noreferrer">My portfolio</a></span>
      </footer>
    </div>
  )
}
