import { useEffect, useRef, useState } from 'react'
import { LOCATIONS } from '../locations/locations'
import RuleCards from '../locations/RuleCards'
import { RULES } from '../locations/rules'
import { getBest, saveResult } from '../shared/scores'
import { clockText, STAR_SCORES } from './race'
import { telemetry } from './telemetry'

const SHOW_AFTER = 1300 // ms between the end of the race and the results
const PLACES = ['1st', '2nd', '3rd', '4th']

const GAUGE = { time: 'Time left', checkpoints: 'Time left', damage: 'Wall hits', police: 'Police' }
const POLICE_SEES = 60 // metres at which the police bar starts to fill
// the number that decides this challenge: [text, small text after it, how full the bar is, is it getting dangerous?]
function gauge(race) {
  const { rule, timeLeft, hits, policeAway } = race
  if (rule.type === 'damage') return [hits, `/${rule.hits}`, hits / rule.hits, hits >= rule.hits - 3]
  if (rule.type === 'police') return policeAway == null ? ['–', '', 0, false] : [Math.max(0, Math.round(policeAway)), 'm', 1 - policeAway / POLICE_SEES, policeAway < 18]
  return [clockText(timeLeft), '', timeLeft / (rule.limit ?? rule.first), timeLeft < 10]
}

const FAILED = {
  late: ["Time's up!", 'The clock reached zero before you finished.'],
  beaten: ['Beaten!', 'Another car crossed the line first.'],
  caught: ['Busted!', 'The police car caught you.'],
  wrecked: ['Wrecked!', 'Too many wall hits. Brake earlier before the corners.'],
}

/** Choice of rule (when it wasn't made in the garage), countdown, lap panel, "Wrong way", and the results card */
export default function RaceHud({ location, picked }) {
  const { modes, laps } = RULES[location.id]
  const [mode, setMode] = useState(picked ?? 0)
  const plan = modes[mode]
  const lap = useRef()
  const time = useRef()
  const place = useRef()
  const own = useRef()
  const unit = useRef()
  const bar = useRef()
  const flash = useRef()
  const [big, setBig] = useState(null) // '3', '2', '1', 'Go!', 'Finish!' … in the middle of the screen
  const [wrong, setWrong] = useState(false)
  const [result, setResult] = useState(null)
  const [brief, setBrief] = useState(picked == null)

  useEffect(() => {
    let id
    let ended = 0
    let gate = 1
    let bonusUntil = 0
    const draw = (now) => {
      id = requestAnimationFrame(draw)
      const race = telemetry.race
      if (!race) return
      lap.current.textContent = race.lap
      time.current.textContent = clockText(race.time)
      if (place.current) place.current.textContent = race.place
      if (own.current) {
        const [text, after, fill, danger] = gauge(race)
        own.current.textContent = text
        unit.current.textContent = after
        bar.current.style.transform = `scaleX(${Math.min(1, Math.max(0, fill))})`
        own.current.closest('.hud').classList.toggle('is-danger', danger && race.phase !== 'countdown')
      }
      if (flash.current) flash.current.style.opacity = race.phase === 'racing' && race.policeAway != null ? Math.min(1, Math.max(0, (32 - race.policeAway) / 24)) : 0
      if (race.gate > gate && race.phase === 'racing') bonusUntil = now + 1000
      gate = race.gate
      setBig(
        race.phase === 'countdown' ? String(Math.max(1, Math.ceil(race.clock)))
        : race.phase === 'finished' ? (race.result.failed ? FAILED[race.result.failed][0] : 'Finish!')
        : race.phase === 'racing' && race.time < 0.9 ? 'Go!'
        : race.phase === 'racing' && now < bonusUntil ? `+${race.rule.more} s`
        : null
      )
      setWrong(race.wrongWay)
      if (!race.result) ended = 0
      else if (!ended) ended = now
      else if (ended > 0 && now - ended > SHOW_AFTER) {
        ended = -1 // once per race
        const saved = race.result.failed ? { best: getBest(location.id), isNew: false } : saveResult(location.id, race.result)
        setResult({ ...race.result, ...saved })
      }
    }
    id = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(id)
  }, [location.id])

  const start = (k) => {
    telemetry.go = k
    setMode(k)
    setBrief(false)
  }
  const choose = () => {
    telemetry.choose = true
    setResult(null)
    setBrief(true)
  }
  const retry = () => {
    telemetry.restart = true
    setResult(null)
  }

  return (
    <>
      {plan.rule.type === 'police' && <div className="race-police" ref={flash} aria-hidden="true" />}
      <div className="hud-top" hidden={brief}>
        <dl className="hud hud-left">
          {plan.rule.type === 'rivals' && <div><dt>Position</dt><dd><span ref={place}>1</span><small>/{plan.rule.cars.length + 1}</small></dd></div>}
          <div><dt>Lap</dt><dd><span ref={lap}>1</span><small>/{laps}</small></dd></div>
        </dl>
        {plan.rule.type !== 'rivals' && (
          <dl className="hud hud-goal">
            <div><dt>{GAUGE[plan.rule.type]}</dt><dd><span ref={own}>–</span><small ref={unit} /></dd></div>
            <div className="hud-bar" aria-hidden="true"><i ref={bar} /></div>
          </dl>
        )}
        <dl className="hud hud-right">
          <div><dt>Time</dt><dd ref={time}>0:00.0</dd></div>
        </dl>
      </div>
      {big && !result && <div className={`race-big${big.length > 1 ? ' is-word' : ''}`} key={big} role="status">{big}</div>}
      {wrong && <div className="race-wrong" role="alert">Wrong way! Turn round</div>}
      {brief && (
        <div className="brief" role="dialog" aria-label="Choose your challenge">
          <RuleCards modes={modes} laps={laps} onPick={start} />
        </div>
      )}
      {result && <Results location={location} plan={plan} result={result} onRetry={retry} onChoose={modes.length > 1 && choose} />}
    </>
  )
}

function Results({ location, plan, result, onRetry, onChoose }) {
  const { failed, score, stars, time, bestLap, hits, best, isNew } = result
  const next = LOCATIONS[LOCATIONS.indexOf(location) + 1]
  const goNext = !failed && next?.available
  const main = useRef()
  useEffect(() => main.current.focus(), [])
  return (
    <div className="results" role="dialog" aria-label="Race results">
      <div className="results-card">
        <p>{location.name} · {plan.goal}</p>
        <h2>{failed ? FAILED[failed][0] : plan.rule.type === 'rivals' ? 'You won!' : 'Level complete!'}</h2>
        {failed ? (
          <span className="results-note">{FAILED[failed][1]}</span>
        ) : (
          <>
            <div className="results-stars" role="img" aria-label={`${stars} of 3 stars`}>
              {[1, 2, 3].map((k) => (
                <svg key={k} viewBox="0 0 24 24" className={k <= stars ? 'is-on' : ''} style={{ '--k': k }} aria-hidden="true">
                  <path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7L12 17.7l-6.3 3.4 1.3-7L1.8 9.2l7.1-.9z" />
                </svg>
              ))}
            </div>
            <b className="results-score">{score.toLocaleString('en')}</b>
            <span className="results-note">
              {isNew ? 'New best score!' : `Your best: ${best.score.toLocaleString('en')}`}
              {stars < 3 && ` · ${STAR_SCORES[stars].toLocaleString('en')} for ${stars + 1} stars`}
            </span>
          </>
        )}
        <dl>
          <div><dt>Time</dt><dd>{clockText(time)}</dd></div>
          <div><dt>Best lap</dt><dd>{bestLap ? clockText(bestLap) : '–'}</dd></div>
          <div><dt>Wall hits</dt><dd>{hits}</dd></div>
        </dl>
        <div className="results-actions">
          {goNext && <a ref={main} className="btn btn-primary" href={`#/garage/${next.id}`}>Next: {next.name} →</a>}
          <button ref={goNext ? undefined : main} className={`btn ${goNext ? 'btn-ghost' : 'btn-primary'}`} onClick={onRetry}>{failed ? 'Try again' : 'Retry'}</button>
          {onChoose && <button className="btn btn-ghost" onClick={onChoose}>Other rule</button>}
          <a className="btn btn-ghost" href={`#/garage/${location.id}`}>Change car</a>
        </div>
      </div>
    </div>
  )
}
