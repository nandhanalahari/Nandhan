import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { LINKS, PROFILE } from '../data'
import './shell.css'

const timeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  hour: 'numeric',
  minute: '2-digit',
})

const isoFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Chicago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Current time, re-rendered on each minute boundary. */
function useMinuteClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer = 0
    const tick = () => {
      const d = new Date()
      setNow(d)
      timer = window.setTimeout(tick, 60_000 - (d.getTime() % 60_000) + 50)
    }
    timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50)
    return () => window.clearTimeout(timer)
  }, [])
  return now
}

function dallasIso(d: Date) {
  const parts = Object.fromEntries(isoFormat.formatToParts(d).map((p) => [p.type, p.value]))
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

const FOOTER_LINKS = [
  { href: LINKS.email, label: 'email', external: false },
  { href: LINKS.linkedin, label: 'linkedin', external: true },
  { href: LINKS.github, label: 'github', external: true },
  { href: LINKS.devpost, label: 'devpost', external: true },
]

/** These pages end on their own contact block, so the footer doesn't repeat the links. */
const ENDS_WITH_CONTACT = ['/', '/about']

/** One line: copyright, links, the time in Dallas. */
export default function Footer() {
  const { pathname } = useLocation()
  const showLinks = !ENDS_WITH_CONTACT.includes(pathname)
  const now = useMinuteClock()

  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <p>
          © {now.getFullYear()} {PROFILE.name.toLowerCase()}
        </p>
        {showLinks && (
          <ul className="site-footer__links">
            {FOOTER_LINKS.map((l) => (
              <li key={l.label}>
                <a href={l.href} {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                  {l.label}
                  {l.external && <span className="sr-only"> (opens in a new tab)</span>}
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="site-footer__clock">
          dallas{' '}
          <time dateTime={dallasIso(now)}>{timeFormat.format(now).toLowerCase()}</time>
        </p>
      </div>
    </footer>
  )
}
