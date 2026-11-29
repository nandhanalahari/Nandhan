import { useEffect, useRef } from 'react'

/**
 * A still field of stars with the occasional shooting star, in a random
 * direction. Fixed behind the page content (over the dimmed 3D layer).
 * Stars are drawn once into an offscreen canvas; each frame only blits it and
 * draws any live meteors. Reduced motion: stars only, no meteors.
 */

interface Meteor {
  x: number
  y: number
  dx: number
  dy: number
  speed: number
  len: number
  life: number
  age: number
}

const rand = (a: number, b: number) => a + Math.random() * (b - a)

export default function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const sky = document.createElement('canvas')
    const sctx = sky.getContext('2d')!
    let W = 0
    let H = 0
    let dpr = 1

    const paintStars = () => {
      sky.width = canvas.width
      sky.height = canvas.height
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round((W * H) / 2600)
      for (let i = 0; i < n; i++) {
        const big = Math.random() < 0.06
        const r = big ? rand(0.9, 1.5) : rand(0.3, 0.9)
        const a = big ? rand(0.6, 0.95) : rand(0.18, 0.6)
        const tint = Math.random()
        const col = tint < 0.18 ? `rgba(122, 170, 255, ${a})` : tint < 0.24 ? `rgba(255, 214, 170, ${a})` : `rgba(235, 240, 255, ${a})`
        const x = Math.random() * W
        const y = Math.random() * H
        if (big) {
          const g = sctx.createRadialGradient(x, y, 0, x, y, r * 5)
          g.addColorStop(0, `rgba(180, 205, 255, ${a * 0.35})`)
          g.addColorStop(1, 'rgba(180, 205, 255, 0)')
          sctx.fillStyle = g
          sctx.beginPath()
          sctx.arc(x, y, r * 5, 0, Math.PI * 2)
          sctx.fill()
        }
        sctx.fillStyle = col
        sctx.beginPath()
        sctx.arc(x, y, r, 0, Math.PI * 2)
        sctx.fill()
      }
    }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = window.innerWidth
      H = window.innerHeight
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      paintStars()
      draw()
    }

    const meteors: Meteor[] = []
    let nextAt = performance.now() + rand(1200, 3500)

    const spawn = () => {
      const ang = rand(0, Math.PI * 2)
      meteors.push({
        x: rand(0.1, 0.9) * W,
        y: rand(0.1, 0.9) * H,
        dx: Math.cos(ang),
        dy: Math.sin(ang),
        speed: rand(700, 1300),
        len: rand(160, 300),
        life: rand(0.7, 1.2),
        age: 0,
      })
    }

    const drawMeteor = (m: Meteor) => {
      const t = m.age / m.life
      const fade = Math.min(1, t * 6) * (1 - Math.pow(Math.min(1, t), 3)) // quick in, long fade out
      const tail = m.len * (0.55 + 0.45 * Math.min(1, t * 3))
      const tx = m.x - m.dx * tail
      const ty = m.y - m.dy * tail
      const g = ctx.createLinearGradient(m.x, m.y, tx, ty)
      g.addColorStop(0, `rgba(235, 243, 255, ${0.95 * fade})`)
      g.addColorStop(0.25, `rgba(150, 195, 255, ${0.45 * fade})`)
      g.addColorStop(1, 'rgba(120, 170, 255, 0)')
      ctx.strokeStyle = g
      ctx.lineWidth = 2
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(m.x, m.y)
      ctx.lineTo(tx, ty)
      ctx.stroke()
      const h = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, 6)
      h.addColorStop(0, `rgba(255, 255, 255, ${fade})`)
      h.addColorStop(1, 'rgba(160, 200, 255, 0)')
      ctx.fillStyle = h
      ctx.beginPath()
      ctx.arc(m.x, m.y, 6, 0, Math.PI * 2)
      ctx.fill()
    }

    function draw() {
      ctx!.setTransform(1, 0, 0, 1, 0, 0)
      ctx!.clearRect(0, 0, canvas!.width, canvas!.height)
      ctx!.drawImage(sky, 0, 0)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      for (const m of meteors) drawMeteor(m)
    }

    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (now >= nextAt) {
        spawn()
        nextAt = now + rand(2500, 6500)
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i]
        m.age += dt
        m.x += m.dx * m.speed * dt
        m.y += m.dy * m.speed * dt
        if (m.age >= m.life) meteors.splice(i, 1)
      }
      draw()
      raf = requestAnimationFrame(tick)
    }

    const onVis = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden && !reduced) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    resize()
    window.addEventListener('resize', resize, { passive: true })
    document.addEventListener('visibilitychange', onVis)
    if (!reduced) raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return <canvas ref={ref} className="starfield" aria-hidden="true" />
}
