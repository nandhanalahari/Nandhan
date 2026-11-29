import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { PROJECTS, type Project } from '../../data'
import { useCosmosStop, type Side } from '../../cosmos/journey'

/** Up to three numbers per world, skipping any the award line already says. */
function pickMetrics(p: Project) {
  const said = (p.award ?? '').toLowerCase()
  return p.metrics.filter((m) => !said.includes(m.value.toLowerCase())).slice(0, 3)
}

/**
 * One project, one world, one template: the award, the name, one line, three
 * numbers, one link. Text sits in the half of the screen the world leaves free.
 */
export default function World({ project: p, side }: { project: Project; side: Side }) {
  const ref = useRef<HTMLElement>(null)
  useCosmosStop(ref, p.slug, side, 0)

  const titleId = `${p.slug}-title`

  return (
    <section
      ref={ref}
      id={p.slug}
      className={`stop stop--body-${side} world world--${p.slug}`}
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <div className="stop__col">
        <div className="stop__panel">
          <p className="world__honor">{p.award ?? p.venue}</p>
          <h2 id={titleId} className="world__name">
            {p.name}
          </h2>
          <p className="world__tagline">{p.tagline}</p>

          <dl className="world__metrics">
            {pickMetrics(p).map((m) => (
              <div key={m.label} className="world__metric">
                <dt className="world__label">{m.label}</dt>
                <dd className="world__value">{m.value}</dd>
              </div>
            ))}
          </dl>

          <Link to={`/work/${p.slug}`} className="cta-link world__cta">
            Read the case study<span className="sr-only">: {p.name}</span>
          </Link>
        </div>
      </div>
    </section>
  )
}

const others = PROJECTS.filter((p) => !p.featured)

/** The projects without a world of their own, and the way to the full list. */
export function AlsoInOrbit() {
  return (
    <div className="also">
      <div className="also__bar">
        <p className="also__line">
          Also in orbit:{' '}
          {others.map((p, i) => (
            <span key={p.slug}>
              {i > 0 && ', '}
              <Link to={`/work/${p.slug}`} className="link">
                {p.name}
              </Link>{' '}
              <span className="muted">({p.award ?? p.venue})</span>
            </span>
          ))}
        </p>
        <Link to="/work" className="btn">
          All work
        </Link>
      </div>
    </div>
  )
}
