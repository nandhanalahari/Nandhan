import { LINKS, PROFILE } from '../data'
import { useCosmosPark } from '../cosmos/journey'
import { useTitle } from '../hooks'
import { Kicker } from '../components/term/Term'
import './about.css'

/** /about: a heading, two short paragraphs, a few flat facts, a way to say hi. */

const FACTS = [
  { title: 'Computer Science', detail: `UT Dallas · ${PROFILE.grad.replace('December', 'Dec')} · ${PROFILE.gpa} GPA` },
  { title: 'BeyondNeuro', detail: 'Software engineer & liaison · Aug 2026 – present' },
  { title: 'Four awards, one paper', detail: '1st of 50+ teams · 2nd at HackUTD · ACL 2025' },
]

const EXTERNAL = [
  { label: 'linkedin', href: LINKS.linkedin },
  { label: 'github', href: LINKS.github },
  { label: 'devpost', href: LINKS.devpost },
]

export default function About() {
  useTitle('About')
  useCosmosPark('principles', 'center', 0.85)

  return (
    <div className="about container">
      <Kicker>about</Kicker>
      <h1 className="about__title">Better algorithms, not faster hands.</h1>

      <div className="about__grid">
        <div className="about__copy">
          <p>
            I study <strong>Computer Science</strong> at UT Dallas, graduating in December 2027, and I build machine
            learning systems with a real user at the end of them. My first Rubik’s cube solve took two minutes; five
            hundred solves later it took forty seconds. Same hands, better algorithm.
          </p>
          <p>
            Right now I’m building BeyondNeuro with UTD EPICS, AskUTD with GDG, and SkyAlert with the AI Society.
          </p>

          <div className="about__links">
            <a className="btn btn--primary" href={LINKS.email}>
              {LINKS.emailAddress}
            </a>
            {EXTERNAL.map((l) => (
              <a key={l.label} className="btn" href={l.href} target="_blank" rel="noreferrer">
                {l.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </div>
        </div>

        <ul className="about__facts">
          {FACTS.map((f) => (
            <li key={f.title} className="about__fact">
              <h2>{f.title}</h2>
              <p>
                {f.detail.split(' · ').map((part, i) => (
                  <span key={part}>
                    {i > 0 && ' · '}
                    <span className="about__nowrap">{part}</span>
                  </span>
                ))}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
