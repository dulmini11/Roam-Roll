import { useEffect, useRef } from 'react'
import { isOpen, LOCATIONS } from '../locations/locations'
import { getBest } from '../shared/scores'
import { clockText, MAX_DRIFT, STAR_SCORES } from './race'
import './results.css'

const PLACES = ['1st', '2nd', '3rd', '4th']

export const FAILED = {
  late: ["Time's up!", 'The clock reached zero before you finished.'],
  beaten: ['Beaten!', 'All the other cars finished before you.'],
  caught: ['Busted!', 'The police car caught you.'],
  wrecked: ['Wrecked!', 'Too many wall hits. Brake earlier before the corners.'],
}

const ICONS = {
  speed: 'M4 17a8.5 8.5 0 1 1 16 0M12 15l4-5.5',
  wall: 'M3 8h18v7H3zM7 8l-3 7M13 8l-3 7M19 8l-3 7M6 15v4M18 15v4',
  road: 'M8 4 4 20M16 4l4 16M12 5v3M12 11v3M12 17v3',
  flag: 'M6 21V4M6 5h12l-3 4 3 4H6',
  drift: 'M3 17c5 0 4-9 9-9s4 5 9 5M3 21c6 0 6-9 10-9s4 4 8 4',
  star: 'M12 3.4l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.8l6.1-.8z',
}

const n = (v) => v.toLocaleString('en')

function Row({ icon, label, children }) {
  return (
    <li>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[icon]} /></svg>
      <span>{label}</span>
      <b>{children}</b>
    </li>
  )
}

/** After the race: the player's car and times on the left, the points on the right, and where to go next */
export default function Results({ location, plan, laps, car, result, onRetry, onChoose }) {
  const { failed, score, speedPoints, hitPoints, driftPoints, stars, time, bestLap, topSpeed, hits, done, place, lap, gate, gap, old, isNew, opened, newCars, photo, rival } = result
  const { type } = plan.rule
  // the location just opened, or the one after this, or any still to pass
  const following = LOCATIONS[LOCATIONS.indexOf(location) + 1]
  const next = opened ?? (following && isOpen(following) ? following : LOCATIONS.find((l) => isOpen(l) && !getBest(l.id)))
  const goNext = !failed && next
  const main = useRef()
  useEffect(() => main.current.focus({ preventScroll: true }), [])
  const finished = done >= 1 // crossed the line, even if not as the first
  const apart = gap >= 1 && `${Math.round(gap)} m ${failed ? 'ahead' : 'behind'}`

  return (
    <div className="results" role="dialog" aria-label="Race results">
      <div className="res">
        <section className={`res-panel res-race${failed ? ' is-lost' : ''}`}>
          <h2 className="res-ribbon">{failed ? FAILED[failed][0] : 'Winner'}</h2>
          <p className="res-where">{location.name}<span>{plan.goal}</span></p>
          <div className={`res-cars${rival ? ' is-duel' : ''}`}>
            <figure>
              {photo && <img src={photo} alt="" />}
              <figcaption>
                <b>{clockText(time)}</b>
                {car.name}
              </figcaption>
            </figure>
            {rival && (
              <figure className="is-rival">
                {rival.photo && <img src={rival.photo} alt="" />}
                <figcaption>
                  <b>{failed === 'caught' ? 'Caught you' : failed === 'beaten' ? 'Finished 1st' : apart || 'Level'}</b>
                  {rival.name}
                </figcaption>
              </figure>
            )}
          </div>
          <table>
            <thead><tr><td /><th scope="col">This race</th><th scope="col">Your best</th></tr></thead>
            <tbody>
              <tr><th scope="row">Time</th><td>{failed && !finished ? '–' : clockText(time)}</td><td>{old ? clockText(old.time) : '–'}</td></tr>
              <tr><th scope="row">Fastest lap</th><td>{bestLap ? clockText(bestLap) : '–'}</td><td>{old?.bestLap ? clockText(old.bestLap) : '–'}</td></tr>
              <tr><th scope="row">Top speed</th><td>{Math.round(topSpeed)} km/h</td><td /></tr>
            </tbody>
          </table>
        </section>

        <section className="res-panel res-points">
          {failed ? (
            <>
              <ul>
                <Row icon="road" label="Road driven">{Math.floor(done * 100)}%</Row>
                <Row icon="flag" label="Lap">{lap} / {laps}</Row>
                {type === 'checkpoints' && <Row icon="star" label="Checkpoints">{gate - 1} / {plan.rule.count * laps}</Row>}
                {type === 'rivals' && <Row icon="star" label="Position">{PLACES[place - 1]}</Row>}
                <Row icon="wall" label="Wall hits">{hits}{type === 'damage' && ` / ${plan.rule.hits}`}</Row>
              </ul>
              <div className="res-road" aria-hidden="true"><i style={{ '--done': done }} /></div>
              <p className="res-tip">{failed === 'beaten' && finished ? 'You finished, but only first place wins.' : FAILED[failed][1]}</p>
            </>
          ) : (
            <>
              <ul>
                <Row icon="speed" label="Speed">+{n(speedPoints)}</Row>
                <Row icon="wall" label={hits ? `Wall hits × ${hits}` : 'No wall hits'}>{hits ? `−${n(hitPoints)}` : 'Clean!'}</Row>
                {driftPoints > 0 && <Row icon="drift" label={driftPoints >= MAX_DRIFT ? 'Drift (most)' : 'Drift'}>+{n(driftPoints)}</Row>}
                {type === 'rivals' && <Row icon="flag" label="Position">1st</Row>}
              </ul>
              <div className="res-total">
                <div role="img" aria-label={`${stars} of 3 stars`}>
                  {[1, 2, 3].map((k) => (
                    <svg key={k} viewBox="0 0 24 24" className={k <= stars ? 'is-on' : ''} style={{ '--k': k }} aria-hidden="true"><path d={ICONS.star} /></svg>
                  ))}
                </div>
                <b>{n(score)}</b>
              </div>
              <p className="res-tip">
                {isNew ? 'New best score!' : `Your best: ${n(old.score)}`}
                {stars < 3 && ` · ${n(STAR_SCORES[stars])} for ${stars + 1} stars`}
              </p>
              {opened && <p className="res-open">New location<b>{opened.name}</b></p>}
              {newCars.length > 0 && <p className="res-open">New {newCars.length > 1 ? 'cars' : 'car'}<b>{newCars.map((c) => c.name).join(', ')}</b></p>}
            </>
          )}
        </section>

        <nav className="res-actions" aria-label="What next">
          <a className="res-btn res-home" data-sound="back" href="#/"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 3 2.5 11.2l1.4 1.6L5 11.9V20a1 1 0 0 0 1 1h4.2v-6h3.6v6H18a1 1 0 0 0 1-1v-8.1l1.1.9 1.4-1.6z" /></svg>Home</a>
          <a className="res-btn" href={`#/garage/${location.id}`}>Change car</a>
          {onChoose && <button className="res-btn" onClick={onChoose}>Other rule</button>}
          <button ref={goNext ? undefined : main} data-sound="start" className={`res-btn${goNext ? '' : ' is-main'}`} onClick={onRetry}>{failed ? 'Try again' : 'Retry'}</button>
          {goNext && <a ref={main} className="res-btn is-main" href={`#/garage/${next.id}`}>Next: {next.name}</a>}
        </nav>
      </div>
    </div>
  )
}
