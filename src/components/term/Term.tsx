import type { ReactNode } from 'react'

/** `• 01 — work`: the small mono label above a section heading. */
export function Kicker({ index, children, id }: { index?: string; children: ReactNode; id?: string }) {
  return (
    <p className="kicker" id={id}>
      <span className="kicker__dot" aria-hidden="true" />
      {index && <span className="kicker__index">{index} — </span>}
      {children}
    </p>
  )
}

/**
 * A terminal window. The title is a shell path (`~/work/navrisk`). When
 * `onClose` is given, the red light is a real close button, as on macOS:
 * it's where people instinctively click.
 */
export function Console({
  title,
  children,
  className = '',
  footer,
  onClose,
  closeLabel = 'Close',
  closeTabIndex,
}: {
  title: string
  children: ReactNode
  className?: string
  footer?: ReactNode
  onClose?: () => void
  closeLabel?: string
  closeTabIndex?: number
}) {
  return (
    <div className={`console ${className}`}>
      <div className="console__bar">
        <span className="console__lights">
          {onClose ? (
            <button type="button" className="console__light console__light--close" onClick={onClose} aria-label={closeLabel} title="Close" tabIndex={closeTabIndex}>
              <svg viewBox="0 0 10 10" aria-hidden="true">
                <path d="M3 3l4 4M7 3l-4 4" />
              </svg>
            </button>
          ) : (
            <i className="console__light console__light--close" aria-hidden="true" />
          )}
          <i className="console__light console__light--min" aria-hidden="true" />
          <i className="console__light console__light--max" aria-hidden="true" />
        </span>
        <span className="console__title">
          <span className="console__host">nandhan@space</span>:<span className="console__path">{title.startsWith('~') ? title : `~/${title}`}</span>
        </span>
      </div>
      <div className="console__body">{children}</div>
      {footer && <div className="console__foot">{footer}</div>}
    </div>
  )
}

/** One aligned `key  value` line inside a console. */
export function Row({ mark = '◆', label, children }: { mark?: string; label: string; children: ReactNode }) {
  return (
    <div className="crow">
      <span className="crow__mark" aria-hidden="true">
        {mark}
      </span>
      <span className="crow__label">{label}</span>
      <span className="crow__value">{children}</span>
    </div>
  )
}

/** A small mono section header inside a console: `// results`. */
export function Section({ children }: { children: ReactNode }) {
  return <p className="csec">// {children}</p>
}
