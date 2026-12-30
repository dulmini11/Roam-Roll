import { CARS } from '../shared/cars'
import { LOCATIONS } from '../locations/locations'
import LocationArt from '../locations/LocationArt'
import '../landing/landing.css'
import '../locations/locations.css'
import './about.css'

const CHALLENGES = [
  ['Beat the clock', 'Finish every lap before the time runs out.'],
  ['Checkpoint run', 'Each arch you reach gives you more seconds.'],
  ['Street race', 'Cross the line before the other cars.'],
  ['Police chase', 'Keep the police car behind you to the end.'],
  ["Don't wreck the car", 'Finish without hitting the walls too much.'],
]
const KEYS = [['↑ ↓', 'Go / brake'], ['← →', 'Steer'], ['Space + ← →', 'Drift'], ['B', 'Look behind'], ['R', 'Back on the road'], ['M', 'Car sound on / off'], ['N', 'Music on / off'], ['Esc', 'Pause']]

/** "About this game": what it is, how to win and how to drive. The model credits are linked in its footer. */
export default function About() {
  const places = LOCATIONS.filter((l) => l.available)
  return (
    <div className="pick about-page">
      <header className="pick-top">
        <a className="btn btn-ghost" href="#/">← Home</a>
        <a className="btn btn-primary" href="#/play">Play</a>
      </header>

      <h1>About this game</h1>
      <p className="about-lead">
        Roam &amp; Roll is a free 3D racing game that runs in your browser, with nothing to install. Choose one of {CARS.length} cars,
        paint it your way, and race it from a quiet village to a neon city.
      </p>

      <ul className="about-places">
        {places.map((l) => (
          <li key={l.id}>
            <LocationArt kind={l.art} />
            <span>{l.name}</span>
          </li>
        ))}
      </ul>

      <div className="about-cols">
        <section>
          <h2>The challenges</h2>
          <dl>
            {CHALLENGES.map(([name, how]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{how}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div>
          <section>
            <h2>Win to open more</h2>
            <p>
              Pass a location to open the next one. Drive fast and stay off the walls for a higher score and up to 3 stars.
              Your best scores add up, and a bigger total opens faster cars.
            </p>
          </section>
          <section>
            <h2>How to drive</h2>
            <dl className="about-keys">
              {KEYS.map(([key, does]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{does}</dd>
                </div>
              ))}
            </dl>
            <p>You need a computer with a keyboard.</p>
          </section>
        </div>
      </div>

      <footer className="footer about-footer">
        <span className="brand">Roam &amp; Roll</span>
        <span>
          Made by <a href="https://dulmini.netlify.app" target="_blank" rel="noreferrer">Dulmini Wanigasekara</a> · <a href="#/credits">Credits</a>
        </span>
      </footer>
    </div>
  )
}
