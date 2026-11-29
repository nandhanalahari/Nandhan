import { EXPERIENCE, LINKS, PROFILE } from '../data'
import { useCosmosPark } from '../cosmos/journey'
import { useTitle } from '../hooks'
import Starfield from '../components/Starfield'
import './about.css'

/**
 * /about: the portrait is the planet. Two orbit rings circle it, with a few
 * facts riding them as satellites. Story beside it, what I'm on now below.
 */

const SATELLITES = [
  { label: `UT Dallas · ${PROFILE.gpa} GPA`, at: 'a' },
  { label: 'ACL 2025', at: 'b' },
  { label: '4 competition awards', at: 'c' },
]

const NOW = EXPERIENCE.filter((r) => r.current)

const EXTERNAL = [
  { label: 'linkedin', href: LINKS.linkedin },
  { label: 'github', href: LINKS.github },
  { label: 'devpost', href: LINKS.devpost },
]

function Portrait() {
  return (
    <figure className="planet">
      <span className="planet__ring planet__ring--outer" aria-hidden="true">
        <span className="planet__moon" />
      </span>
      <span className="planet__ring planet__ring--inner" aria-hidden="true">
        <span className="planet__moon planet__moon--small" />
      </span>
      <span className="planet__glow" aria-hidden="true" />
      <img className="planet__photo" src="/nandhan.png" width={800} height={800} decoding="async" alt="Portrait of Nandhan Alahari" />
      <ul className="planet__sats" aria-label="At a glance">
        {SATELLITES.map((s) => (
          <li key={s.label} className={`sat sat--${s.at}`}>
            <span className="sat__dot" aria-hidden="true" />
            {s.label}
          </li>
        ))}
      </ul>
    </figure>
  )
}

export default function About() {
  useTitle('About')
  useCosmosPark('principles', 'center', 1)

  return (
    <div className="about container">
      <Starfield />
      <section className="about__hero" aria-labelledby="about-title">
        <div className="about__copy">
          <p className="about__hi">Hi, I’m {PROFILE.short}.</p>
          <h1 id="about-title" className="about__title">
            I build ML systems
            <br />
            people actually use.
          </h1>
          <p className="about__lede">
            I study Computer Science at UT Dallas, graduating December 2027, and I like problems where a model has a real
            user waiting on the other end.
          </p>
          <p className="about__story">
            I’ve co-authored a paper at ACL 2025, won hackathons on tight deadlines, and built research pipelines for
            two UT Dallas labs. I look for the better method before working harder, and back every result with evidence.
          </p>
          <div className="about__links">
            <a className="btn btn--primary" href={LINKS.email}>
              say hi
            </a>
            {EXTERNAL.map((l) => (
              <a key={l.label} className="btn" href={l.href} target="_blank" rel="noreferrer">
                {l.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </div>
        </div>
        <Portrait />
      </section>

      <section className="about__now" aria-labelledby="now-title">
        <h2 id="now-title" className="about__h2">
          Right now
        </h2>
        <ul className="nowgrid">
          {NOW.map((r) => (
            <li key={r.id} className="nowcard">
              <p className="nowcard__name">{r.name}</p>
              <p className="nowcard__role">{r.title}</p>
              <p className="nowcard__desc">{r.short}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
