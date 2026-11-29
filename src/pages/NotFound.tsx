import { Link } from 'react-router-dom'
import { useCosmosPark } from '../cosmos/journey'
import { useTitle } from '../hooks'
import { Kicker } from '../components/term/Term'
import './work.css'

export default function NotFound() {
  useTitle('Not found')
  // A lonely little moon, alone in the frame above the message.
  useCosmosPark('nestor', 'center', 0.2)

  return (
    <section className="lost" aria-labelledby="lost-title">
      <div className="container lost__inner">
        <Kicker>404</Kicker>
        <h1 id="lost-title" className="lost__title">
          Lost in space.
        </h1>
        <p className="lost__line">Nothing orbits at this address.</p>
        <div className="lost__actions">
          <Link to="/" className="btn btn--primary">
            home
          </Link>
          <Link to="/work" className="btn">
            all work
          </Link>
        </div>
      </div>
    </section>
  )
}
