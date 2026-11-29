import { useEffect, useRef, useState } from 'react'
import { EXPERIENCE, PROFILE, PUBLICATION, type Role } from '../data'
import { useCosmosPark } from '../cosmos/journey'
import { useTitle } from '../hooks'
import Starfield from '../components/Starfield'
import './experience.css'

/**
 * /experience: a flight path. One curved trajectory with every role as an
 * evenly spaced waypoint (no time scale). Scrolling flies a craft along it;
 * the waypoint it reaches tells its story beside the path.
 */

// First role to now, so the craft flies toward the present.
const ROUTE = [...EXPERIENCE].reverse()
const N = ROUTE.length
const STEP_VH = 62 // scroll distance per waypoint

// The trajectory, in a 400 × 1000 box (stretched to the map; strokes don't scale).
const PATH = 'M 210 30 C 380 150, 60 260, 190 400 S 360 640, 200 760 S 120 930, 230 975'

function monogram(name: string) {
  const caps = name.replace(/[^A-Za-z ]/g, '').match(/[A-Z]/g) ?? []
  if (caps.length >= 2) return caps.slice(0, 2).join('')
  return name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()
}

const dates = (r: Role) => `${r.start} – ${r.end}`

function Story({ role }: { role: Role }) {
  return (
    <article className="story" key={role.id}>
      <p className="story__when">
        {dates(role)}
        {role.current && <span className="story__now">Current</span>}
      </p>
      <h2 className="story__title">{role.title}</h2>
      <p className="story__org">
        <span className="story__mark" aria-hidden="true">
          {monogram(role.name)}
        </span>
        {role.org}
      </p>
      <p className="story__desc">{role.short}</p>
      <ul className="story__wins">
        {role.wins.map((w) => (
          <li key={w}>{w}</li>
        ))}
      </ul>
      <ul className="story__tags" aria-label="Tools">
        {role.tech.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </article>
  )
}

function FlightPath() {
  const wrap = useRef<HTMLElement>(null)
  const path = useRef<SVGPathElement>(null)
  const trail = useRef<SVGPathElement>(null)
  const craft = useRef<HTMLSpanElement>(null)
  const [points, setPoints] = useState<{ x: number; y: number }[]>([])
  const [active, setActive] = useState(0)
  const activeRef = useRef(0)

  // Waypoints sit at equal lengths along the curve.
  useEffect(() => {
    const p = path.current
    if (!p) return
    const L = p.getTotalLength()
    setPoints(
      ROUTE.map((_, i) => {
        const pt = p.getPointAtLength((L * i) / (N - 1))
        return { x: (pt.x / 400) * 100, y: (pt.y / 1000) * 100 }
      }),
    )
  }, [])

  // Scroll flies the craft: progress 0..1 across the section's sticky span.
  useEffect(() => {
    const p = path.current
    const el = wrap.current
    if (!p || !el) return
    const L = p.getTotalLength()
    if (trail.current) trail.current.style.strokeDasharray = `${L} ${L}`
    let raf = 0
    const update = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const span = r.height - window.innerHeight
      const prog = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0
      const pt = p.getPointAtLength(L * prog)
      if (craft.current) {
        craft.current.style.left = `${(pt.x / 400) * 100}%`
        craft.current.style.top = `${(pt.y / 1000) * 100}%`
      }
      if (trail.current) trail.current.style.strokeDashoffset = `${L * (1 - prog)}`
      const next = Math.round(prog * (N - 1))
      if (next !== activeRef.current) {
        activeRef.current = next
        setActive(next)
      }
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const flyTo = (i: number) => {
    const el = wrap.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    const span = el.offsetHeight - window.innerHeight
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: top + (span * i) / (N - 1) + 1, behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <section ref={wrap} className="fp" style={{ height: `calc(100svh + ${(N - 1) * STEP_VH}svh)` }} aria-label="Roles, from the first to now">
      <div className="fp__stage">
        <div className="fp__map">
          <svg className="fp__svg" viewBox="0 0 400 1000" preserveAspectRatio="none" aria-hidden="true">
            <path ref={path} className="fp__route" d={PATH} vectorEffect="non-scaling-stroke" />
            <path ref={trail} className="fp__trail" d={PATH} vectorEffect="non-scaling-stroke" />
          </svg>
          <span ref={craft} className="fp__craft" aria-hidden="true" />
          <ol className="fp__points">
            {ROUTE.map((r, i) => {
              const pt = points[i]
              return (
                <li key={r.id} style={pt ? { left: `${pt.x}%`, top: `${pt.y}%` } : { visibility: 'hidden' }}>
                  <button
                    type="button"
                    className={`wp${i === active ? ' is-active' : ''}${i < active ? ' is-passed' : ''}${r.current ? ' is-current' : ''}${pt && pt.x > 50 ? ' is-right' : ''}`}
                    aria-current={i === active ? 'step' : undefined}
                    onClick={() => flyTo(i)}
                  >
                    <span className="wp__dot" aria-hidden="true" />
                    <span className="wp__label">
                      <span className="wp__name">{r.name}</span>
                      <span className="wp__year">{r.current ? 'now' : r.end.split(' ')[1]}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
        <div className="fp__panel" aria-live="polite">
          <Story role={ROUTE[active]} />
        </div>
      </div>
    </section>
  )
}

/** Phones: the same route as a vertical flight line, every story inline. */
function FlightLine() {
  return (
    <ol className="fl" aria-label="Roles, from the first to now">
      {ROUTE.map((r) => (
        <li key={r.id} className={`fl__stop${r.current ? ' is-current' : ''}`}>
          <span className="fl__dot" aria-hidden="true" />
          <Story role={r} />
        </li>
      ))}
    </ol>
  )
}

export default function Experience() {
  useTitle('Experience')
  useCosmosPark('principles', 'center', 1)

  return (
    <div className="xp">
      <Starfield />
      <header className="xp__head container">
        <h1 className="xp__title">Experience</h1>
        <p className="xp__lede">Research labs, student engineering teams, and a nonprofit client. Scroll to fly the route.</p>
      </header>

      <div className="xp__desktop">
        <FlightPath />
      </div>
      <div className="xp__mobile container">
        <FlightLine />
      </div>

      <section className="xmore container" aria-label="Education and publication">
        <div className="xmore__item">
          <p className="xmore__label">Education</p>
          <h2 className="xmore__title">{PROFILE.school}</h2>
          <p className="xmore__sub">
            {PROFILE.degree}, {PROFILE.grad} · {PROFILE.gpa} GPA
          </p>
        </div>
        <div className="xmore__item">
          <p className="xmore__label">Publication</p>
          <h2 className="xmore__title">
            <a className="xmore__link" href={PUBLICATION.href} target="_blank" rel="noreferrer">
              {PUBLICATION.title}
              <span className="sr-only"> (opens ACL Anthology in a new tab)</span>
            </a>
          </h2>
          <p className="xmore__sub">ACL 2025 · co-author</p>
        </div>
      </section>
    </div>
  )
}
