import { useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PROJECTS, projectBySlug, type Project } from '../data'
import { useCosmosStop } from '../cosmos/journey'
import { useTitle } from '../hooks'
import { Console, Kicker } from '../components/term/Term'
import WeekReplay from '../components/WeekReplay/WeekReplay'
import NotFound from './NotFound'
import './work.css'

export default function CaseStudy() {
  const { slug } = useParams()
  const project = projectBySlug(slug)
  if (!project) return <NotFound />
  return <CaseStudyView key={project.slug} project={project} />
}

const two = (n: number) => String(n).padStart(2, '0')

/** A section label that is also the section's heading: `• 01 — problem`. */
function Label({ id, n, children }: { id: string; n: number; children: string }) {
  return (
    <h2 id={id} className="kicker">
      <span className="kicker__dot" aria-hidden="true" />
      <span className="kicker__index">{two(n)} — </span>
      {children}
    </h2>
  )
}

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
  const isRouter = p.slug === 'dc-router'
  const replayN = 4
  const evalN = isRouter ? 5 : 4

  return (
    <article className="cs">
      <header ref={heroRef} className="cs-hero">
        <div className="container cs-hero__inner">
          <Kicker>{p.venue.includes(p.year) ? p.venue : `${p.venue} · ${p.year}`}</Kicker>
          <div className="cs-hero__top">
            <h1 className="cs-hero__name">{p.name}</h1>
            {p.honor && <span className="chip">{p.honor}</span>}
          </div>
          <p className="cs-hero__tagline">{p.tagline}</p>
          {p.links.length > 0 && (
            <ul className="cs-hero__links">
              {p.links.map((l, k) => (
                <li key={l.href}>
                  <a className={`btn${k === 0 ? ' btn--primary' : ''}`} href={l.href} target="_blank" rel="noreferrer">
                    {l.label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      <div ref={bodyRef} className="cs-body">
        <div className="container cs-brief">
          <div className="cs-brief__main">
            <section className="cs-sec" aria-labelledby="cs-problem">
              <Label id="cs-problem" n={1}>
                problem
              </Label>
              <p className="cs-lead">{p.problem}</p>
            </section>

            <section className="cs-sec" aria-labelledby="cs-role">
              <Label id="cs-role" n={2}>
                my part
              </Label>
              <p className="cs-role">{p.role}</p>
              {p.team && <p className="cs-team">{p.team}</p>}
            </section>

            <section className="cs-sec" aria-labelledby="cs-how">
              <Label id="cs-how" n={3}>
                approach
              </Label>
              <Console title={`${p.slug}/approach`}>
                <ol className="cs-steps">
                  {p.approach.map((a, k) => (
                    <li key={a.title} className="cs-step">
                      <span className="cs-step__n" aria-hidden="true">
                        {two(k + 1)}
                      </span>
                      <div>
                        <h3 className="cs-step__title">{a.title}</h3>
                        <p className="cs-step__body">{a.body}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </Console>
            </section>
          </div>

          <aside className="cs-rail" aria-label={`${p.name} results`}>
            <Console title={`${p.slug}/results`}>
              <dl className="cs-metrics">
                {p.metrics.map((m) => (
                  <div key={m.label} className="cs-metric">
                    <dt className="cs-metric__label">{m.label}</dt>
                    <dd className="cs-metric__value">{m.value}</dd>
                  </div>
                ))}
              </dl>
              <ul className="cs-stack" aria-label="Built with">
                {p.stack.map((s) => (
                  <li key={s} className="tag">
                    {s}
                  </li>
                ))}
              </ul>
            </Console>
          </aside>
        </div>

        {isRouter && (
          <section className="cs-band" aria-labelledby="cs-replay-title">
            <div className="container">
              <Kicker index={two(replayN)}>replay</Kicker>
              <h2 id="cs-replay-title" className="cs-band__title">
                Replay the week
              </h2>
              <p className="cs-band__lede">The same seven days, planned two ways. Scrub to see where ASAP overheats.</p>
              <div className="cs-replay__stage">
                <WeekReplay variant="full" />
              </div>
            </div>
          </section>
        )}

        {p.evaluation && (
          <section className="cs-band" aria-labelledby="cs-eval">
            <div className="container cs-eval">
              <div>
                <Kicker index={two(evalN)}>evaluation</Kicker>
                <h2 id="cs-eval" className="cs-band__title">
                  {p.evaluation.title}
                </h2>
                <p className="cs-band__lede">{p.evaluation.intro}</p>
                <p className="cs-eval__caveat">{p.evaluation.caveat}</p>
              </div>
              <Console title={`${p.slug}/eval`}>
                <dl className="cs-eval__rows">
                  {p.evaluation.rows.map((r) => (
                    <div key={r.label} className="cs-eval__row">
                      <dt>{r.label}</dt>
                      <dd>{r.value}</dd>
                    </div>
                  ))}
                </dl>
              </Console>
            </div>
          </section>
        )}

        <nav className="container cs-pager" aria-label="More projects">
          <Link to={`/work/${prev.slug}`} className="card cs-pager__link">
            <span className="cs-pager__dir">← previous</span>
            <span className="cs-pager__name">{prev.name}</span>
          </Link>
          <Link to={`/work/${next.slug}`} className="card cs-pager__link cs-pager__link--next">
            <span className="cs-pager__dir">next →</span>
            <span className="cs-pager__name">{next.name}</span>
          </Link>
        </nav>
      </div>
    </article>
  )
}
