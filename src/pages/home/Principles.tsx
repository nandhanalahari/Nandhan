import { useEffect, useRef } from 'react'
import { PRINCIPLES } from '../../data'
import { onPins, useCosmosStop } from '../../cosmos/journey'
import { sideOf } from './stops'

/**
 * How I work: the four principles hang from the four stars of the real 3D
 * constellation. The engine publishes where each star lands on screen every
 * frame; each principle is pinned under its star by a thread that grows as the
 * camera arrives. Phones (and no WebGL) get a plain list.
 */

/** Which way each card hangs from its star, so neighbours don't collide. */
// stars 1 and 3 sit high in the figure: their cards hang above; 0 and 2 hang below
const HANG = [1, -1, 1, -1] // 1 = below the star, -1 = above

export default function Principles() {
  const ref = useRef<HTMLElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  useCosmosStop(ref, 'principles', sideOf('principles'), 0.35)

  useEffect(() => {
    const el = layer.current
    if (!el) return
    const items = [...el.querySelectorAll<HTMLElement>('.pin')]
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
    return onPins(({ pts, on }) => {
      const wide = window.innerWidth >= 1024
      // The cards live in a fixed layer but the heading scrolls with the page: only let them
      // in once the section has landed (heading at the top), and let them go as soon as it leaves.
      const sec = ref.current
      const top = sec ? sec.getBoundingClientRect().top : 0
      const vh = window.innerHeight
      const landed = clamp01(1 - (Math.abs(top) - 0.04 * vh) / (0.12 * vh))
      const gate = Math.min(on, landed)
      el.style.setProperty('--on', String(wide ? gate : 0))
      if (!wide) return
      items.forEach((it, i) => {
        const p = pts[i]
        if (!p) return
        // each star comes alive in turn as the section settles in
        const k = reduced ? (gate > 0.5 ? 1 : 0) : clamp01((gate - 0.35 - i * 0.1) / 0.3)
        it.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`
        it.style.setProperty('--k', k.toFixed(3))
        it.style.visibility = p.visible && k > 0.001 ? 'visible' : 'hidden'
      })
    })
  }, [])

  return (
    <section ref={ref} id="principles" className="stop stop--body-center principles" aria-labelledby="principles-title" tabIndex={-1}>
      <header className="principles__head">
        <h2 id="principles-title" className="stop__title">
          How I work
        </h2>
      </header>

      {/* the real content: a plain list (phones, screen readers) */}
      <ul className="principles__list">
        {PRINCIPLES.map((p) => (
          <li key={p.title}>
            <h3 className="principle__title">{p.title}</h3>
            <p className="principle__body">{p.body}</p>
          </li>
        ))}
      </ul>

      {/* desktop: the same principles pinned to the constellation's stars */}
      <div ref={layer} className="pins" aria-hidden="true">
        {PRINCIPLES.map((p, i) => (
          <div key={p.title} className={`pin${HANG[i] < 0 ? ' pin--up' : ''}`}>
            <span className="pin__halo" />
            <span className="pin__thread" />
            <div className="pin__card">
              <p className="pin__title">{p.title}</p>
              <p className="pin__body">{p.body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
