import { CREDITS } from './modelCredits'
import '../landing/landing.css'
import '../locations/locations.css'
import './about.css'

const licence = (id) => [`CC ${id.toUpperCase()} 4.0`, `https://creativecommons.org/licenses/${id}/4.0/`]
const out = { target: '_blank', rel: 'noreferrer' }

/** Who made the 3D models. Their licences ask for this list to be somewhere players can reach. */
export default function Credits() {
  return (
    <div className="pick credits">
      <header className="pick-top">
        <a className="btn btn-ghost" href="#/about">← About</a>
      </header>
      <h1>Credits</h1>
      <p>
        These 3D models are by artists on Sketchfab. They were changed for this game: made lighter, resized, recoloured or
        used in part. Changed versions of models marked SA keep the same licence. The artists don't endorse this game.
      </p>
      {Object.entries(CREDITS).map(([group, list]) => (
        <section key={group}>
          <h2>{group}</h2>
          <ul>
            {list.map(([title, maker, id, page]) => {
              const [name, url] = licence(id)
              return (
                <li key={page}>
                  <a href={page} {...out}>{title}</a> by {maker}, <a href={url} {...out}>{name}</a>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
