import { useEffect, useRef, useState } from 'react'
import { isOpen, LOCATIONS } from '../locations/locations'
import RuleCards from '../locations/RuleCards'
import { RULES } from '../locations/rules'
import { recordRace } from '../shared/progress'
import { getBest, saveResult } from '../shared/scores'
import { getSelectedCarId } from '../shared/selectedCar'
import { CARS } from '../shared/cars'
import { isCarOpen } from '../shared/carLocks'
import { clockText } from './race'
import Results, { FAILED } from './Results'
import { telemetry } from './telemetry'

const SHOW_AFTER = 1300 // ms between the end of the race and the results

const GAUGE = { time: 'Time left', checkpoints: 'Time left', damage: 'Wall hits', police: 'Police' }
const POLICE_SEES = 60 // metres at which the police bar starts to fill
// the number that decides this challenge: [text, small text after it, how full the bar is, is it getting dangerous?]
function gauge(race) {
  const { rule, timeLeft, hits, policeAway } = race
  if (rule.type === 'damage') return [hits, `/${rule.hits}`, hits / rule.hits, hits >= rule.hits - 3]
  if (rule.type === 'police') return policeAway == null ? ['–', '', 0, false] : [Math.max(0, Math.round(policeAway)), 'm', 1 - policeAway / POLICE_SEES, policeAway < 18]
  return [clockText(timeLeft), '', timeLeft / (rule.limit ?? rule.first), timeLeft < 10]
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
  const drift = useRef()
  const [big, setBig] = useState(null) // '3', '2', '1', 'Go!', 'Finish!' … in the middle of the screen
  const [wrong, setWrong] = useState(false)
  const [result, setResult] = useState(null)
  const [brief, setBrief] = useState(picked == null)

  useEffect(() => {
    let id
    let ended = 0
    let gate = 1
    let bonusUntil = 0
    let run = 0 // points of the drift on screen
    let lost = 0
    let driftUntil = 0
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
      if (flash.current) flash.current.style.opacity = (race.phase === 'racing' || race.phase === 'busted') && race.policeAway != null ? Math.min(1, Math.max(0, (32 - race.policeAway) / 24)) : 0
      // drift points count up, then stay a moment as "+120" or "Lost"
      if (race.run > 20) {
        run = race.run
        driftUntil = 0
        drift.current.className = 'race-drift is-on'
        drift.current.lastChild.textContent = Math.round(run)
      } else if (run) {
        const hit = race.lost > lost
        drift.current.className = `race-drift is-on ${hit ? 'is-lost' : 'is-kept'}`
        drift.current.lastChild.textContent = hit ? 'Lost' : `+${Math.round(run)}`
        run = 0
        driftUntil = now + 1100
      } else if (now > driftUntil) drift.current.className = 'race-drift'
      lost = race.lost
      if (race.gate > gate && race.phase === 'racing') bonusUntil = now + 1000
      gate = race.gate
      setBig(
        race.phase === 'countdown' ? String(Math.max(1, Math.ceil(race.clock)))
        : race.phase === 'busted' ? FAILED.caught[0]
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
        recordRace(location.id, getSelectedCarId(), race.result)
        const before = LOCATIONS.filter(isOpen)
        const cars = CARS.filter(isCarOpen)
        const old = getBest(location.id)
        const saved = race.result.failed ? { isNew: false } : saveResult(location.id, race.result)
        setResult({ ...race.result, ...saved, old, opened: LOCATIONS.find((l) => isOpen(l) && !before.includes(l)), newCars: CARS.filter((c) => isCarOpen(c) && !cars.includes(c)) })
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
      <div className="race-drift" ref={drift} aria-hidden="true"><span>Drift</span><b /></div>
      {wrong && <div className="race-wrong" role="alert">Wrong way! Turn round</div>}
      {brief && (
        <div className="brief" role="dialog" aria-label="Choose your challenge">
          <RuleCards modes={modes} laps={laps} onPick={start} />
        </div>
      )}
      {result && <Results location={location} plan={plan} laps={laps} car={CARS.find((c) => c.id === getSelectedCarId())} result={result} onRetry={retry} onChoose={modes.length > 1 && choose} />}
    </>
  )
}
