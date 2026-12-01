import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { PROJECTS, type Project, type ProjectSlug } from '../data'
import { cosmos, useCosmosLineup } from '../cosmos/journey'
import { useTitle } from '../hooks'
import { Console, Kicker, Row, Section } from '../components/term/Term'
import './worklist.css'

/**
 * /work: the five project worlds stand in a row. Each world is drawn by the universe
 * inside a slot this page lays out (the button over it owns click, focus and its name).
 * Opening one glides the camera in to it and slides its console in beside it; the
 * selection lives in the URL (?p=kolana) so it can be shared and Back closes it.
 */

const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
const COUNT = WORDS[PROJECTS.length] ?? String(PROJECTS.length)

const bySlug = (s: string | null) => PROJECTS.find((p) => p.slug === s) ?? null

/** Metrics that don't just repeat the badge ("1st", "Top 5"). */
const metricsOf = (p: Project) => p.metrics.filter((m) => m.value !== p.badge).slice(0, 3)

function Detail({ project, open, onClose, headRef }: { project: Project; open: boolean; onClose: () => void; headRef: RefObject<HTMLHeadingElement> }) {
  const external = project.links[0]
  return (
    <section className="wl__panel" id="work-detail" aria-labelledby="work-detail-title" data-open={open || undefined}>
      <Console
        title={`work/${project.slug}`}
        className="wl__console"
        onClose={onClose}
        closeLabel="Close, back to all projects"
        closeTabIndex={open ? undefined : -1}
        footer={
          <>
            <Link className="btn btn--primary" to={`/work/${project.slug}`} tabIndex={open ? undefined : -1}>
              open case study
            </Link>
            {external && (
              <a className="btn" href={external.href} target="_blank" rel="noreferrer" tabIndex={open ? undefined : -1}>
                {external.label.toLowerCase()}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
            <span className="wl__esc" aria-hidden="true">
              <kbd>esc</kbd> to close
            </span>
          </>
        }
      >
        <header className="wl__top">
          <h2 className="wl__h2" id="work-detail-title" ref={headRef} tabIndex={-1}>
            {project.name}
          </h2>
          {project.award && <p className="wl__award">{project.award}</p>}
        </header>
        <Section>about</Section>
        <p className="wl__tagline">{project.tagline}</p>
        <Section>results</Section>
        <div className="wl__metrics">
          {metricsOf(project).map((m) => (
            <Row key={m.label} label={m.value}>
              {m.label}
            </Row>
          ))}
        </div>
        <Section>stack</Section>
        <p className="wl__stack">{project.stack.slice(0, 6).join('  ·  ')}</p>
      </Console>
    </section>
  )
}

export default function Work() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const project = bySlug(params.get('p'))
  const slug = project?.slug ?? null
  useTitle(project ? project.name : 'Work')
  useCosmosLineup(slug)

  // The panel is always mounted (hidden when closed) and keeps the last project, so it can fade in and out.
  const [last, setLast] = useState<Project>(project ?? PROJECTS[0])
  if (project && project !== last) setLast(project)

  const buttons = useRef<Partial<Record<ProjectSlug, HTMLButtonElement | null>>>({})
  const head = useRef<HTMLHeadingElement>(null)
  const prev = useRef<ProjectSlug | null>(slug)
  const stage = useCallback((el: HTMLElement | null) => cosmos.lineupStage(el), [])
  // stable ref callbacks: each slot tells the universe where to draw its world
  const slots = useMemo(() => Object.fromEntries(PROJECTS.map((p) => [p.slug, (el: HTMLElement | null) => cosmos.lineupSlot(p.slug, el)])) as Record<ProjectSlug, (el: HTMLElement | null) => void>, [])

  const openProject = (s: ProjectSlug) => {
    cosmos.lineupHover(null)
    setParams({ p: s }, { state: { fromRow: true } })
  }
  const close = () => {
    if ((location.state as { fromRow?: boolean } | null)?.fromRow) navigate(-1)
    else setParams({}, { replace: true })
  }

  // Focus follows the panel: into it on open, back to the world's button on close.
  useEffect(() => {
    if (slug) head.current?.focus({ preventScroll: true })
    else if (prev.current) buttons.current[prev.current]?.focus({ preventScroll: true })
    prev.current = slug
  }, [slug])

  // Esc returns to the row (re-bound each render so it always closes the current state)
  useEffect(() => {
    if (!slug) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => () => cosmos.lineupHover(null), [])

  const onRowKey = (e: KeyboardEvent) => {
    const i = PROJECTS.findIndex((p) => buttons.current[p.slug] === document.activeElement)
    if (i < 0) return
    const moves: Record<string, number> = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: PROJECTS.length - 1 }
    if (!(e.key in moves)) return
    e.preventDefault()
    const n = (moves[e.key] + PROJECTS.length) % PROJECTS.length
    buttons.current[PROJECTS[n].slug]?.focus()
  }

  // Clicking empty space while a world is open returns to the row.
  const onBackdrop = (e: MouseEvent) => {
    if (slug && !(e.target as HTMLElement).closest('.wl__panel')) close()
  }

  return (
    <div className="wl" data-open={slug ? '' : undefined} onClick={onBackdrop}>
      <header className="wl__head container">
        <Kicker>work</Kicker>
        <h1 className="wl__title">
          {COUNT} builds, {COUNT.toLowerCase()} worlds.
        </h1>
        <p className="wl__hint">
          <span className="wl__hint-dot" aria-hidden="true" />
          <span>
            <span className="wl__hint-mouse">click</span>
            <span className="wl__hint-touch">tap</span> a world to open it
          </span>
        </p>
      </header>

      <ol className="wl__row container" aria-label="Projects" onKeyDown={onRowKey}>
        {PROJECTS.map((p) => (
          <li key={p.slug} className="wl__item">
            <button
              type="button"
              className="wl__planet"
              ref={(el) => {
                buttons.current[p.slug] = el
              }}
              aria-expanded={slug === p.slug}
              aria-controls="work-detail"
              tabIndex={slug ? -1 : undefined}
              onClick={() => openProject(p.slug)}
              onPointerEnter={() => cosmos.lineupHover(p.slug)}
              onPointerLeave={() => cosmos.lineupHover(null)}
              onFocus={() => cosmos.lineupHover(p.slug)}
              onBlur={() => cosmos.lineupHover(null)}
            >
              <span className="wl__orb" ref={slots[p.slug]} aria-hidden="true" />
              <span className="wl__name">{p.name}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="wl__open" data-open={slug ? '' : undefined}>
        {/* the open world is framed inside this box */}
        <div className="wl__stage" ref={stage} aria-hidden="true" />
        <Detail project={project ?? last} open={!!project} onClose={close} headRef={head} />
      </div>
    </div>
  )
}
