import { lazy, Suspense, useEffect, useState } from 'react'
import Landing from './landing/Landing'
import LocationSelect from './locations/LocationSelect'
import GaragePage from './garage/GaragePage'
import MyGarage from './garage/MyGarage'
import Progress from './progress/Progress'
import About from './about/About'
import Credits from './about/Credits'
import SoundButton from './drive/SoundButton'
import PhoneNotice, { cantDrive } from './shared/PhoneNotice'

// The 3D world is only downloaded when a location is opened
const Game = lazy(() => import('./game/Game'))

// Routes: #/ landing · #/garage pick a car · #/my-car your car in its garage · #/progress what you've achieved · #/about the game · #/credits who made its models · #/play location select · #/play/<location> game
// Playing goes: #/play → #/garage/<location> → #/my-car/<location> → #/my-car/<location>/rule → #/play/<location>/<rule number>
function readRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '')
  if (hash === 'play') return { screen: 'locations' }
  if (hash === 'progress') return { screen: 'progress' }
  if (window.location.hash === '#/about') return { screen: 'about' } // (#about is a section of the landing page)
  if (hash === 'credits') return { screen: 'credits' }
  const [screen, location, extra] = hash.split('/')
  if (screen === 'play') return { screen: 'game', location, extra }
  if (screen === 'garage' || screen === 'my-car') return { screen, location, extra }
  return { screen: 'landing' }
}

function Screen({ route }) {
  const [phone] = useState(cantDrive)
  const isGame = route.screen === 'game'
  if (phone && isGame) return <PhoneNotice key="race" race />
  return (
    <>
      <Page route={route} />
      {!isGame && <SoundButton menu />}
      {phone && !['about', 'credits'].includes(route.screen) && <PhoneNotice key="hello" />}
    </>
  )
}

export default function App() {
  const [route, setRoute] = useState(readRoute)

  useEffect(() => {
    // in-page links like #garage keep the landing screen and just scroll
    const onChange = () => {
      const next = readRoute()
      setRoute((prev) => {
        if (prev.screen !== next.screen || prev.location !== next.location || prev.extra !== next.extra) {
          window.scrollTo(0, 0)
          return next
        }
        return prev
      })
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  return <Screen route={route} />
}

function Page({ route }) {
  if (route.screen === 'locations') return <LocationSelect />
  if (route.screen === 'progress') return <Progress />
  if (route.screen === 'about') return <About />
  if (route.screen === 'credits') return <Credits />
  if (route.screen === 'garage') return <GaragePage locationId={route.location} />
  if (route.screen === 'my-car') return <MyGarage locationId={route.location} choosing={route.extra === 'rule'} />
  if (route.screen === 'game') {
    return (
      <Suspense fallback={<div className="screen-loader">Loading location…</div>}>
        <Game key={`${route.location}/${route.extra}`} locationId={route.location} mode={route.extra} />
      </Suspense>
    )
  }
  return <Landing />
}
