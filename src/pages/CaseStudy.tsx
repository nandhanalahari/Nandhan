import { useRef, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PROJECTS, projectBySlug, type Project } from '../data'
import { useCosmosStop } from '../cosmos/journey'
import { useTitle } from '../hooks'
import Signature from './case/Signatures'
import NotFound from './NotFound'
import './case/case.css'

export default function CaseStudy() {
  const { slug } = useParams()
  const project = projectBySlug(slug)
  if (!project) return <NotFound />
  return <CaseStudyView key={project.slug} project={project} />
}

const two = (n: number) => String(n).padStart(2, '0')

function CaseStudyView({ project: p }: { project: Project }) {
  useTitle(p.name)
  const heroRef = useRef<HTMLElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  // The project's world holds on the right of the hero, then recedes behind the article.
  useCosmosStop(heroRef, p.slug, 'right', 0)
  useCosmosStop(bodyRef, p.slug, 'right', 0.8)

  const i = PROJECTS.findIndex((x) => x.slug === p.slug)
  const prev = PROJECTS[(i - 1 + PROJECTS.length) % PROJECTS.length]
  const next = PROJECTS[(i + 1) % PROJECTS.length]
  const venue = p.venue.includes(p.year) ? p.venue : `${p.venue}, ${p.year}`

  return (
    <article className="cs" style={{ '--cs-accent': p.accent } as CSSProperties}>
      <header ref={heroRef} className="cs-hero">
        <div className="container cs-hero__inner">
          <p className="cs-venue">{venue}</p>
          <h1 className="cs-hero__name">{p.name}</h1>
          <p className="cs-hero__tagline">{p.tagline}</p>
          {p.honor && <p className="cs-honor">{p.honor}</p>}
          {p.links.length > 0 && (
            <ul className="cs-hero__links">
              {p.links.map((l, k) => (
                <li key={l.href}>
                  <a className={`cs-link${k === 0 ? ' cs-link--primary' : ''}`} href={l.href} target="_blank" rel="noreferrer">
                    {l.label}
                    <span aria-hidden="true"> ↗</span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      <div ref={bodyRef} className="cs-body">
        <div className="container cs-intro">
          <section className="cs-problem" aria-labelledby="cs-problem">
            <h2 id="cs-problem" className="cs-eyebrow">
              The problem
            </h2>
            <p className="cs-lead">{p.problem}</p>
          </section>

          <dl className="cs-facts">
            <div>
              <dt>My part</dt>
              <dd>{p.role}</dd>
            </div>
            {p.team && (
              <div>
                <dt>Team</dt>
                <dd>{p.team}</dd>
              </div>
            )}
            <div>
              <dt>Built with</dt>
              <dd>{p.stack.join(', ')}</dd>
            </div>
          </dl>
        </div>

        <section className="container cs-results" aria-label={`${p.name} results`}>
          <dl className="cs-stats" data-n={p.metrics.length}>
            {p.metrics.map((m) => (
              <div key={m.label} className="cs-stat">
                <dt>{m.label}</dt>
                <dd>{m.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <Signature slug={p.slug} />

        <section className="container cs-how" aria-labelledby="cs-how">
          <h2 id="cs-how" className="cs-h2">
            How it works
          </h2>
          <ol className="cs-steps">
            {p.approach.map((a, k) => (
              <li key={a.title} className="cs-step">
                <span className="cs-step__n" aria-hidden="true">
                  {two(k + 1)}
                </span>
                <h3 className="cs-step__title">{a.title}</h3>
                <p className="cs-step__body">{a.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {p.evaluation && (
          <section className="container cs-eval" aria-labelledby="cs-eval">
            <div>
              <h2 id="cs-eval" className="cs-h2">
                {p.evaluation.title}
              </h2>
              <p className="cs-eval__intro">{p.evaluation.intro}</p>
              <p className="cs-caption">{p.evaluation.caveat}</p>
            </div>
            <table className="cs-table">
              <tbody>
                {p.evaluation.rows.map((r) => (
                  <tr key={r.label}>
                    <th scope="row">{r.label}</th>
                    <td>{r.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <nav className="container cs-pager" aria-label="More projects">
          <Link to={`/work/${prev.slug}`} className="cs-pager__link" style={{ '--to': prev.accent } as CSSProperties}>
            <span className="cs-pager__dir">← Previous</span>
            <span className="cs-pager__name">{prev.name}</span>
          </Link>
          <Link to={`/work/${next.slug}`} className="cs-pager__link cs-pager__link--next" style={{ '--to': next.accent } as CSSProperties}>
            <span className="cs-pager__dir">Next →</span>
            <span className="cs-pager__name">{next.name}</span>
          </Link>
        </nav>
      </div>
    </article>
  )
}
