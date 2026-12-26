import { CARS } from '../shared/cars'
import { favouriteCar, locationProgress } from '../shared/progress'
import { getCarColor, getSelectedCarId } from '../shared/selectedCar'
import { clockText } from '../drive/race'
import { isOpen, LOCATIONS, lockText } from '../locations/locations'
import LocationArt from '../locations/LocationArt'
import CarShow from './CarShow'
import '../landing/landing.css'
import '../locations/locations.css'
import './progress.css'

const STAR = 'M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7L12 17.7l-6.3 3.4 1.3-7L1.8 9.2l7.1-.9z'

function Stars({ n }) {
  return (
    <span className="prog-stars" role="img" aria-label={`${n} of 3 stars`}>
      {[1, 2, 3].map((k) => (
        <svg key={k} viewBox="0 0 24 24" className={k <= n ? 'is-on' : ''} aria-hidden="true"><path d={STAR} /></svg>
      ))}
    </span>
  )
}

/** "My progress": everything the player has achieved, read from this browser */
export default function Progress() {
  const rows = LOCATIONS.filter((l) => l.available).map((l) => ({ ...l, ...locationProgress(l.id), open: isOpen(l) }))
  const sum = (key) => rows.reduce((n, r) => n + r[key], 0)
  const stars = sum('stars')
  const passed = rows.filter((r) => r.passed).length
  const races = sum('races')
  const favourite = favouriteCar()
  const car = favourite?.car ?? CARS.find((c) => c.id === getSelectedCarId())
  const next = rows.find((r) => r.open && !r.passed) ?? rows.find((r) => r.stars < 3)

  return (
    <div className="pick prog" style={{ '--glow': getCarColor(car.id) ?? '#8b5cf6' }}>
      <div className="pick-glow" aria-hidden="true" />
      <header className="pick-top">
        <a className="btn btn-ghost" href="#/">← Home</a>
        <a className="btn btn-primary" href="#/play">Play</a>
      </header>

      <section className="prog-top">
        <div className="prog-sum">
          <h1>My progress</h1>
          <p className="prog-total">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>
            <b>{stars}</b>
            <span>of {rows.length * 3} stars</span>
          </p>
          <div className="prog-bar" aria-hidden="true"><i style={{ width: `${(stars / (rows.length * 3)) * 100}%` }} /></div>
          <dl>
            <div><dt>Locations passed</dt><dd>{passed}<small>/{rows.length}</small></dd></div>
            <div><dt>Races won</dt><dd>{sum('wins')}<small>/{races}</small></dd></div>
          </dl>
          <p className="prog-next">
            {!next ? 'All stars collected. You finished the game!'
              : <>{races === 0 ? 'Start with ' : next.passed ? 'Get more stars in ' : 'Next to pass: '}<a href={`#/garage/${next.id}`}>{next.name}</a></>}
          </p>
        </div>
        <figure className="prog-car">
          <CarShow car={car} />
          <figcaption>
            <span>{favourite ? 'Favourite car' : 'Your car'}</span>
            <b>{car.name}</b>
            <span>{favourite ? `${favourite.races} ${favourite.races === 1 ? 'race' : 'races'}` : 'Finish a race to find your favourite'}</span>
          </figcaption>
        </figure>
      </section>

      <h2 className="prog-title">Locations</h2>
      <ul className="prog-list">
        {rows.map((r) => (
          <li key={r.id} className={r.passed ? 'is-passed' : ''}>
            <LocationArt kind={r.art} />
            <div className="prog-name">
              <b>{r.name}</b>
              <span>{r.passed ? 'Passed' : !r.open ? `🔒 ${lockText(r)}` : r.races ? 'Not passed yet' : 'Not driven yet'}</span>
            </div>
            <Stars n={r.stars} />
            <dl>
              <div><dt>Best score</dt><dd>{r.score ? r.score.toLocaleString('en') : '–'}</dd></div>
              <div><dt>Best time</dt><dd>{r.time ? clockText(r.time) : '–'}</dd></div>
              <div><dt>Best lap</dt><dd>{r.lap ? clockText(r.lap) : '–'}</dd></div>
            </dl>
            {r.open && <a className="btn btn-ghost" href={`#/garage/${r.id}`} aria-label={`Drive in ${r.name}`}>{r.races ? 'Drive again' : 'Drive'}</a>}
          </li>
        ))}
      </ul>
      <p className="prog-note">Your progress is saved in this browser only. <a href="#/about">About this game</a></p>
    </div>
  )
}
