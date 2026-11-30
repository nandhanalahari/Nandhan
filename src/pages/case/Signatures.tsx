import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ProjectSlug } from '../../data'

/**
 * One visual per project: the thing you'd sketch on a whiteboard to explain it.
 * Each is drawn from what the project actually does; nothing here is a result
 * that isn't already stated in the write-up.
 */

/** Adds `is-in` once the element scrolls into view, so drawings play once. */
function useInView<T extends Element>() {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!('IntersectionObserver' in window)) return setInView(true)
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, inView] as const
}

function Frame({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return (
    <section className="cs-sig" aria-labelledby="cs-sig-title">
      <div className="container">
        <h2 id="cs-sig-title" className="cs-h2">
          {title}
        </h2>
        <p className="cs-sig__lede">{lede}</p>
        <div className="cs-sig__stage">{children}</div>
      </div>
    </section>
  )
}

/* ---------- DC Router: the same week, scheduled two ways ---------- */

const PLANS = [
  { name: 'As soon as possible', how: 'What operators do today', cost: 31867.4, overheats: 5 },
  { name: 'DC Router', how: 'Priced and heat-checked', cost: 18222.79, overheats: 0 },
]

function DcRouter() {
  const [ref, inView] = useInView<HTMLDivElement>()
  const max = PLANS[0].cost
  const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
  return (
    <Frame title="Same jobs, two schedules" lede="Six maintenance jobs in one week. Doing them all right away costs more and overheats two zones. DC Router spreads them out.">
      <div ref={ref} className={`dc${inView ? ' is-in' : ''}`}>
        {PLANS.map((p, i) => (
          <div key={p.name} className="dc__row" data-i={i}>
            <div className="dc__who">
              <strong>{p.name}</strong>
              <span>{p.how}</span>
            </div>
            <div className="dc__bar" aria-hidden="true">
              <i style={{ width: `${(p.cost / max) * 100}%` }} />
            </div>
            <div className="dc__nums">
              <strong>{usd(p.cost)}</strong>
              <span className={p.overheats ? 'is-bad' : 'is-good'}>{p.overheats ? `${p.overheats} overheats` : 'No overheats'}</span>
            </div>
          </div>
        ))}
        <p className="dc__sum">
          Same six jobs, <strong>{usd(PLANS[0].cost - PLANS[1].cost)} cheaper</strong>, and no zone ever crosses 32 °C.
        </p>
        <p className="cs-caption">One demo week from the DC Router backend, with H100 prices from GetDeploying.</p>
      </div>
    </Frame>
  )
}

/* ---------- NavRisk: one delay travelling down a crew's day ---------- */

const LEGS = [
  { code: 'DFW', note: 'Weather holds the first departure', mode: 'Weather' },
  { code: 'ORD', note: 'The late arrival pushes every later leg back', mode: 'Delay propagation' },
  { code: 'LGA', note: 'The crew runs past its federal duty limit', mode: 'Duty violation' },
  { code: 'BOS', note: 'The crew can’t make its next departure', mode: 'Missed connection' },
]

function NavRisk() {
  const [ref, inView] = useInView<HTMLDivElement>()
  const x = (i: number) => 125 + i * 250
  return (
    <Frame title="How one delay strands a crew" lede="A single late leg doesn't stay single. NavRisk scores each way a schedule can break, before the first leg leaves.">
      <div ref={ref} className={`nr${inView ? ' is-in' : ''}`}>
        <svg className="nr__svg" viewBox="0 0 1000 170" role="img" aria-label="A crew's day across four airports: a weather hold at DFW makes the connection at ORD late, the crew passes its duty limit at LGA, and the BOS departure is left without a crew.">
          <defs>
            <linearGradient id="nr-risk" gradientUnits="userSpaceOnUse" x1="125" x2="875" y1="0" y2="0">
              <stop offset="0" style={{ stopColor: 'var(--cs-accent)' }} />
              <stop offset="0.5" style={{ stopColor: 'var(--flare)' }} />
              <stop offset="1" style={{ stopColor: 'var(--heat)' }} />
            </linearGradient>
          </defs>
          {LEGS.slice(0, -1).map((_, i) => {
            const a = x(i)
            const b = x(i + 1)
            return (
              <g key={i}>
                <path className="nr__route" d={`M${a} 120 Q${(a + b) / 2} 20 ${b} 120`} />
                <path className="nr__risk" style={{ animationDelay: `${0.25 + i * 0.55}s` }} d={`M${a} 120 Q${(a + b) / 2} 20 ${b} 120`} pathLength={1} />
              </g>
            )
          })}
          {LEGS.map((l, i) => (
            <g key={l.code} className="nr__stop" style={{ animationDelay: `${0.15 + i * 0.55}s` }} data-i={i}>
              <circle cx={x(i)} cy={120} r={9} />
              <text x={x(i)} y={158} textAnchor="middle">
                {l.code}
              </text>
            </g>
          ))}
        </svg>
        <ol className="nr__notes">
          {LEGS.map((l, i) => (
            <li key={l.code} data-i={i} style={{ transitionDelay: `${0.2 + i * 0.55}s` }}>
              <span className="nr__mode">
                <span className="nr__code">{l.code} · </span>
                {l.mode}
              </span>
              <p>{l.note}</p>
            </li>
          ))}
        </ol>
        <p className="cs-caption">Illustration of the four failure modes the model scores. Airports are examples.</p>
      </div>
    </Frame>
  )
}

/* ---------- Kolana: point, say, paid ---------- */

function Kolana() {
  const [ref, inView] = useInView<HTMLDivElement>()
  return (
    <Frame title="Point, say, paid" lede="No wallet address, no form. A face picks who, a sentence says how much, and Solana settles it.">
      <div ref={ref} className={`ko${inView ? ' is-in' : ''}`}>
        <figure className="ko__step">
          <div className="ko__art">
            <svg viewBox="0 0 120 120" aria-hidden="true" className="ko__face">
              <circle cx="60" cy="50" r="19" />
              <path d="M26 104c4-20 18-30 34-30s30 10 34 30" />
              <path className="ko__ret" d="M14 30V14h16M90 14h16v16M106 90v16H90M30 106H14V90" />
              <line className="ko__scan" x1="18" x2="102" y1="20" y2="20" />
            </svg>
          </div>
          <figcaption>
            <span className="ko__n">See</span>
            <p>InsightFace turns the face in frame into a 512-d embedding. Atlas Vector Search finds which contact it is.</p>
          </figcaption>
        </figure>

        <figure className="ko__step">
          <div className="ko__art ko__art--say">
            <p className="ko__quote">
              “Send <mark data-k="who">her</mark> <mark data-k="amount">twenty dollars</mark>.”
            </p>
            <dl className="ko__intent">
              <div>
                <dt>to</dt>
                <dd>the face in frame</dd>
              </div>
              <div>
                <dt>amount</dt>
                <dd>$20</dd>
              </div>
            </dl>
          </div>
          <figcaption>
            <span className="ko__n">Say</span>
            <p>Gemini 2.5 Flash parses the sentence into a payment intent. ElevenLabs reads the confirmation back.</p>
          </figcaption>
        </figure>

        <figure className="ko__step">
          <div className="ko__art ko__art--settle">
            <span className="ko__ms">$20</span>
            <span className="ko__wire" aria-hidden="true">
              <i />
            </span>
            <span className="ko__ends" aria-hidden="true">
              <span>you</span>
              <span>them</span>
            </span>
            <span className="ko__note">in SOL, settled in ~400 ms</span>
          </div>
          <figcaption>
            <span className="ko__n">Paid</span>
            <p>FastAPI ties it together and sends SOL wallet to wallet. It settles on-chain in about 400 ms.</p>
          </figcaption>
        </figure>
      </div>
    </Frame>
  )
}

/* ---------- MemeQA: meaning sits in the overlap ---------- */

function MemeQA() {
  return (
    <Frame title="Where the joke lives" lede="A meme's meaning isn't in the picture or the caption alone. It's in the overlap with what everyone already knows.">
      <div className="mq">
        <svg className="mq__venn" viewBox="0 0 360 330" role="img" aria-label="Three overlapping circles: image, text, and culture. The joke sits where all three meet.">
          <circle cx="130" cy="125" r="92" />
          <circle cx="230" cy="125" r="92" />
          <circle cx="180" cy="210" r="92" />
          <text x="92" y="100" textAnchor="middle">
            image
          </text>
          <text x="268" y="100" textAnchor="middle">
            text
          </text>
          <text x="180" y="268" textAnchor="middle">
            culture
          </text>
          <text className="mq__core" x="180" y="160" textAnchor="middle">
            the joke
          </text>
        </svg>
        <ul className="mq__facts">
          <li>
            <strong>Earlier benchmarks</strong> tested one circle at a time: can the model read the caption, can it see the picture.
          </li>
          <li>
            <strong>MemeQA</strong> asks 9K+ multiple-choice questions across seven kinds of understanding, from visual detail to cultural and commonsense reasoning.
          </li>
          <li>
            <strong>Adversarial filtering</strong> throws out any question a model can guess from statistical artifacts, so a right answer means it got the joke.
          </li>
        </ul>
      </div>
    </Frame>
  )
}

/* ---------- Nestor: scenario in, allocation and reasons out ---------- */

const SCENARIOS = ['Pandemic', 'Tech surge', 'Rate shock']

function Nestor() {
  const [pick, setPick] = useState(0)
  return (
    <Frame title="Predict, then optimize" lede="Pick the future you're worried about. Two models turn it into an allocation, and a third explains the shift.">
      <div className="ns">
        <div className="ns__node ns__node--in">
          <span className="ns__k">Scenario</span>
          <div className="ns__chips" role="radiogroup" aria-label="Example scenario">
            {SCENARIOS.map((s, i) => (
              <button key={s} type="button" role="radio" aria-checked={pick === i} className="ns__chip" onClick={() => setPick(i)}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <span className="ns__arrow" aria-hidden="true" />
        <div className="ns__node">
          <span className="ns__k">Predict</span>
          <strong>XGBoost</strong>
          <p>Per-asset returns, conditioned on how markets behaved in regimes like a {SCENARIOS[pick].toLowerCase()}.</p>
        </div>
        <span className="ns__arrow" aria-hidden="true" />
        <div className="ns__node">
          <span className="ns__k">Optimize</span>
          <strong>Mean-variance</strong>
          <p>The minimum-risk allocation that still hits the target return.</p>
        </div>
        <span className="ns__arrow" aria-hidden="true" />
        <div className="ns__node">
          <span className="ns__k">Explain</span>
          <strong>Gemini</strong>
          <p>The weight changes, in plain language.</p>
        </div>
      </div>
      <p className="ns__feed">
        Fed by <strong>8,049 tickers</strong> with real-time Yahoo Finance prices and FRED macro indicators: Treasury yields, CPI, unemployment, and the VIX.
      </p>
    </Frame>
  )
}

const SIGNATURES: Record<ProjectSlug, () => JSX.Element> = {
  'dc-router': DcRouter,
  navrisk: NavRisk,
  kolana: Kolana,
  memeqa: MemeQA,
  nestor: Nestor,
}

export default function Signature({ slug }: { slug: ProjectSlug }) {
  const S = SIGNATURES[slug]
  return <S />
}
