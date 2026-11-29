import { Color, PerspectiveCamera, Vector3, WebGLRenderer } from 'three'
import { cosmos, publishPins, type CosmosFrame } from './journey'
import {
  FOV,
  LINEUP,
  LINEUP_IDS,
  LINEUP_LENS,
  blendPose,
  copyPose,
  dollyPose,
  isLineupId,
  lineupFocusPose,
  lineupPose,
  makePose,
  pathPose,
  placeLineupBody,
  type LineupId,
  type LineupSlotRect,
  type Pose,
  type View,
} from './layout'
import { buildUniverse, type Env } from './universe'
import { CONSTELLATION } from './layout'

/**
 * The render loop. Reads the camera target from `cosmos.frame()` every frame,
 * glides toward it (critically damped, in pose space), and hands the universe
 * an environment to animate against. Everything else lives in universe.ts.
 */

const NEAR_BOX = 2400 // near-field star cube edge, must match starsVert mode 2
const ARRIVE_S = 1.8
// No lens zoom on arrival: the galaxy sits off-centre, so any zoom slides it
// sideways, and on a busy first load that slide stutters (reads as shaking).
const ARRIVE_KICK = 0
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
const HOP_S = 0.7
const GLANCE_S = 0.45
/** Lineup: worlds leaving their orbits for the row (matches the hop), and the glide in to one world. */
const LINEUP_MIX_S = HOP_S
const LINEUP_GLIDE_S = 1.15

const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

export interface CosmosOptions {
  /** Treat arrival as already done (QA pins, reduced motion). */
  instant?: boolean
}

export function startCosmos(container: HTMLElement, opts: CosmosOptions = {}): () => void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const lowPower = window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 4

  let renderer: WebGLRenderer
  try {
    // Opaque canvas on purpose. The scene is additive light written with alpha 0;
    // on a transparent canvas the macOS compositor treats those pixels as fully
    // transparent and the galaxy disappears in real Chrome windows.
    // No MSAA: at Retina sizes it is the single most expensive thing on the GPU, and the
    // bodies are anti-aliased analytically in their shaders anyway.
    renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' })
  } catch {
    return () => {}
  }
  const gl = renderer.getContext()
  const maxPoint = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array)[1] || 64
  // the page background (--void, #06060e), so the canvas edge matches the CSS around it
  renderer.setClearColor(new Color(0x06060e), 1)
  renderer.autoClear = true
  const canvas = renderer.domElement
  canvas.className = 'cosmos__canvas'
  container.appendChild(canvas)

  const camera = new PerspectiveCamera(FOV, 1, 0.05, 1e6)
  // Rendering into half-float targets needs an extension that some Safari/iOS builds lack.
  const floatRT = renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float')
  const universe = buildUniverse(lowPower, maxPoint, floatRT)

  /* ---------------- sizing ---------------- */
  const view: View = { aspect: 1, narrow: false }
  let W = 1
  let H = 1
  let dpr = 1
  // Render below the screen's density: the scene is soft light, and pixel count is
  // what costs. `quality` drops further on machines that can't hold the frame rate.
  const DPR_CAP = 1.25
  let quality = 1
  const resize = () => {
    W = Math.max(1, container.clientWidth)
    H = Math.max(1, container.clientHeight)
    view.aspect = W / H
    view.narrow = W < 900
    dpr = Math.max(0.6, Math.min(window.devicePixelRatio || 1, DPR_CAP) * quality)
    renderer.setPixelRatio(dpr)
    renderer.setSize(W, H, false)
    camera.aspect = view.aspect
    dirty = true
  }

  /* ---------------- camera state ---------------- */
  const target = makePose()
  const shown = makePose()
  const hopFrom = makePose()
  const tmp = makePose()
  let hasShown = false
  let hop = { t: 1, dur: HOP_S, warp: 0 }
  let lastKey = ''
  let arriveT = cosmos.hasArrived() || opts.instant || reduced ? 1 : -1 // -1 = still in hyperspace
  let dim = cosmos.frame().dim
  let dirty = true

  /* ---------------- lineup (/work) ---------------- */
  let mixT = 0 // linear 0..1; LINEUP.mix is its eased value
  const glideFrom = makePose()
  let glide = { t: 1, anchor: null as LineupId | null, zoomFrom: 0, zoomTo: 0 }
  const lineupFocus = (f: CosmosFrame): LineupId | null => (f.lineup && isLineupId(f.lineup.focus) ? f.lineup.focus : null)
  // Each world is drawn inside the element the page laid out for it; an open world inside the stage.
  let stage: LineupSlotRect | null = null
  const stageRect = { nx: 0, ny: 0, ry: 0 }
  const toNdc = (r: DOMRect, out: LineupSlotRect) => {
    out.nx = ((r.left + r.width / 2) / W) * 2 - 1
    out.ny = 1 - ((r.top + r.height / 2) / H) * 2
    out.ry = Math.min(r.width, r.height) / H
    return out
  }
  const slotRect = { nx: 0, ny: 0, ry: 0 }
  const readSlots = () => {
    const st = cosmos.lineupStageEl()
    const sr = st?.getBoundingClientRect()
    stage = sr && sr.width >= 1 ? toNdc(sr, stageRect) : null
    const slots = cosmos.lineupSlots()
    for (const id of LINEUP_IDS) {
      const el = slots.get(id)
      if (!el) continue
      const r = el.getBoundingClientRect()
      if (r.width < 1) continue
      placeLineupBody(id, toNdc(r, slotRect), view)
    }
  }

  const frameTarget = (f: CosmosFrame, out: Pose) => {
    if (!f.lineup) return pathPose(out, f.from, f.fromSide, f.to, f.toSide, f.t, view)
    const id = lineupFocus(f)
    return id ? lineupFocusPose(out, id, view, stage) : lineupPose(out)
  }

  const offArrive = cosmos.onArrive(() => {
    if (arriveT < 0) arriveT = 0
  })

  // Discontinuous target change (route change or glance): hop instead of flying the whole path.
  const onFrame = () => {
    dirty = true
    const f = cosmos.frame()
    const key = f.lineup ? `lineup:${f.lineup.focus ?? ''}` : f.journey ? 'journey' : `${f.from}:${f.fromSide}`
    if (key !== lastKey) {
      const id = lineupFocus(f)
      if (f.lineup && lastKey.startsWith('lineup:')) {
        // in the row: one deliberate glide, in to a world or back out to the row
        const was = lastKey.slice(7)
        copyPose(glideFrom, hop.t < 1 ? tmp : shown)
        glide = { t: reduced || !hasShown ? 1 : 0, anchor: id ?? (isLineupId(was) ? was : null), zoomFrom: LINEUP.zoom, zoomTo: id ? 1 : 0 }
        if (!glide.anchor) glide.t = 1
        lastKey = key
        return
      }
      if (f.lineup) glide = { t: 1, anchor: id, zoomFrom: id ? 1 : 0, zoomTo: id ? 1 : 0 }
      if (lastKey && hasShown && !reduced) {
        copyPose(hopFrom, shown)
        const glancing = !f.journey && !f.lineup && lastKey !== 'journey' && !lastKey.startsWith('galaxy') && !lastKey.startsWith('lineup')
        hop = { t: 0, dur: glancing ? GLANCE_S : HOP_S, warp: glancing ? 0 : 1 }
      }
      lastKey = key
    }
  }
  const offFrame = cosmos.subscribe(onFrame)
  onFrame()

  /* ---------------- adaptive resolution ---------------- */
  // One cautious step down, only for a genuinely struggling GPU. A steady ~30 fps is
  // usually the browser capping frames (Energy Saver, background tabs), which fewer
  // pixels can't fix; resizing anyway made the whole scene visibly jump each time.
  let frameEma = 1 / 60
  let slowFor = 0
  let adapted = false
  const adapt = (dt: number) => {
    if (adapted || dt <= 0 || dt > 0.25) return
    frameEma += (dt - frameEma) * 0.05
    slowFor = frameEma > 1 / 24 ? slowFor + dt : 0
    if (slowFor > 4) {
      adapted = true
      quality = 0.75
      resize()
    }
  }

  /* ---------------- env ---------------- */
  const env: Env = {
    time: 0,
    dt: 0,
    camera,
    px: 1,
    dpr: 1,
    halfW: 1,
    halfH: 1,
    vel: new Vector3(),
    velN: new Vector3(),
    odo: new Vector3(),
    warp: 0,
    crisp: false,
  }
  const prevPos = new Vector3()
  let havePrev = false

  const applyPose = (p: Pose, fovKick: number) => {
    camera.position.copy(p.pos)
    camera.quaternion.copy(p.quat)
    // the lineup is shot on a longer lens, eased in with the worlds
    camera.fov = FOV * (1 + (LINEUP_LENS - 1) * LINEUP.mix) * (1 + fovKick)
    camera.updateProjectionMatrix()
    // principal-point shift: where the optical axis lands on screen (keeps bodies undistorted)
    const m = camera.projectionMatrix.elements
    m[8] = -p.sx
    m[9] = -p.sy
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
  }

  const pinV = new Vector3()
  const pinPts: { x: number; y: number; visible: boolean }[] = []
  let pinsWasOn = false

  /* ---------------- ?debug=1: live readout for diagnosing jitter on real machines ---------------- */
  const dbg = new URLSearchParams(location.search).has('debug')
    ? (() => {
        const box = document.createElement('pre')
        box.style.cssText =
          'position:fixed;left:8px;bottom:8px;z-index:9999;margin:0;padding:8px 10px;background:rgba(0,0,0,.82);color:#9fd;font:11px/1.35 ui-monospace,monospace;pointer-events:none;white-space:pre'
        document.body.appendChild(box)
        const hist: Record<string, number[]> = {}
        let n = 0
        return (dt: number, p: Pose) => {
          const v: Record<string, number> = {
            'dt ms': dt * 1000,
            fov: camera.fov,
            'cam x': p.pos.x,
            'cam y': p.pos.y,
            'cam z': p.pos.z,
            sx: p.sx,
            sy: p.sy,
            'canvas w': canvas.width,
            'canvas h': canvas.height,
            'css W': W,
            'css H': H,
            dpr,
            quality,
            'lineup mix': LINEUP.mix,
            'lineup zoom': LINEUP.zoom,
          }
          for (const k in v) {
            const h = (hist[k] ??= [])
            h.push(v[k])
            if (h.length > 120) h.shift()
          }
          if (n++ % 6) return
          box.textContent = Object.keys(v)
            .map((k) => {
              const h = hist[k]
              const lo = Math.min(...h)
              const hi = Math.max(...h)
              const f = (x: number) => (Math.abs(x) >= 100 ? x.toFixed(1) : x.toFixed(4))
              return `${k.padEnd(12)} ${f(v[k]).padStart(11)}   range ${f(hi - lo).padStart(10)}${hi - lo > 1e-3 && k !== 'dt ms' ? '  <--' : ''}`
            })
            .join('\n')
        }
      })()
    : null

  /* ---------------- loop ---------------- */
  let ticking = false
  let dtSmooth = 1 / 60
  let raf = 0
  let last = performance.now()
  let clock = 0
  let ready = false

  const tick = (now: number) => {
    raf = 0
    const rawDt = Math.min(0.05, Math.max(0, (now - last) / 1000))
    // a second tick in the same display frame (near-zero dt) would only re-render and make
    // time-based easing snap; skip it and wait for the next frame
    if (hasShown && rawDt < 0.004) {
      if (!document.hidden) raf = requestAnimationFrame(tick)
      return
    }
    last = now
    ticking = true
    // even steps: at a capped ~30 fps the gaps between frames wobble; a smoothed dt keeps
    // every animation advancing by the same amount each frame, so motion glides, not lurches
    dtSmooth += (rawDt - dtSmooth) * (Math.abs(rawDt - dtSmooth) > 0.03 ? 1 : 0.25)
    const dt = dtSmooth
    if (!reduced) clock += dt

    const f = cosmos.frame()

    // lineup: carry the worlds from their orbits into the row (or back), then lay them out
    const mixTo = f.lineup ? 1 : 0
    // step toward the target and stop there (comparing with > alone sent a settled value back down
    // every other frame, so the lined-up worlds flickered a few pixels toward their orbits)
    if (!hasShown || reduced) mixT = mixTo
    else if (mixT < mixTo) mixT = Math.min(mixTo, mixT + dt / LINEUP_MIX_S)
    else if (mixT > mixTo) mixT = Math.max(mixTo, mixT - dt / LINEUP_MIX_S)
    LINEUP.mix = easeIO(mixT)
    if (f.lineup) readSlots()
    LINEUP.hover = f.lineup && isLineupId(f.lineup.hover) ? f.lineup.hover : null

    frameTarget(f, target)

    // glide: exponential approach in pose space (blendPose handles huge zoom ranges geometrically)
    if (!hasShown || reduced) {
      copyPose(shown, target)
      hasShown = true
      LINEUP.zoom = glide.zoomTo
      LINEUP.focus = glide.anchor
    } else if (f.lineup && glide.t < 1 && glide.anchor) {
      glide.t = Math.min(1, glide.t + dt / LINEUP_GLIDE_S)
      const e = easeIO(glide.t)
      dollyPose(shown, glideFrom, target, LINEUP.bodies[glide.anchor].pos, e, view)
      LINEUP.zoom = glide.zoomFrom + (glide.zoomTo - glide.zoomFrom) * e
      LINEUP.focus = glide.anchor
    } else {
      if (f.lineup) {
        LINEUP.zoom = glide.zoomTo
        LINEUP.focus = glide.anchor
      }
      const k = 1 - Math.exp(-dt * (f.journey ? 7 : 9))
      blendPose(tmp, shown, target, k)
      copyPose(shown, tmp)
    }

    let pose: Pose = shown
    let fovKick = 0
    let warp = 0

    if (hop.t < 1) {
      hop.t = Math.min(1, hop.t + dt / hop.dur)
      blendPose(tmp, hopFrom, shown, easeIO(hop.t))
      pose = tmp
      fovKick = hop.warp * 0.35 * Math.sin(Math.PI * hop.t)
    }

    // arrival: drop out of hyperspace, a wide streaking FOV settling with a slight overshoot
    if (arriveT < 0) {
      fovKick += ARRIVE_KICK
      warp = 1
    } else if (arriveT < 1) {
      arriveT = Math.min(1, arriveT + dt / ARRIVE_S)
      // one clean ease, no overshoot: an overshoot reads as the galaxy wobbling
      fovKick += ARRIVE_KICK * (1 - easeOutCubic(arriveT))
      // streaks collapse into points within the first ~0.6 s; the exposure bloom settles with the lens
      warp = Math.pow(1 - clamp01(arriveT * 1.6), 2.2)
    }

    if (!reduced && arriveT >= 1) adapt(dt)
    applyPose(pose, fovKick)
    if (dbg) dbg(dt, pose)

    // constellation pins: where its stars land on screen, and how arrived we are at the principles stop
    {
      const atPrinciples =
        f.from === 'principles' && f.to === 'principles' ? 1 : f.to === 'principles' ? f.t : f.from === 'principles' ? 1 - f.t : 0
      if (atPrinciples > 0.001 || pinsWasOn) {
        for (let i = 0; i < CONSTELLATION.stars.length; i++) {
          pinV.copy(CONSTELLATION.stars[i]).project(camera)
          const pt = pinPts[i] ?? (pinPts[i] = { x: 0, y: 0, visible: false })
          pt.x = ((pinV.x + 1) / 2) * W
          pt.y = ((1 - pinV.y) / 2) * H
          pt.visible = pinV.z < 1 && pinV.z > -1
        }
        publishPins(pinPts, atPrinciples)
        pinsWasOn = atPrinciples > 0.001
      }
    }

    // dim: CSS opacity on the canvas, eased
    dim += (f.dim - dim) * (reduced ? 1 : 1 - Math.exp(-dt * 4))
    canvas.style.opacity = ready ? String(1 - 0.8 * dim) : ''

    // environment for the universe
    if (havePrev && dt > 0) env.vel.copy(camera.position).sub(prevPos)
    else env.vel.set(0, 0, 0)
    if (arriveT < 0) env.vel.set(0, 0, -NEAR_BOX * 0.04).applyQuaternion(camera.quaternion)
    prevPos.copy(camera.position)
    havePrev = true
    env.velN.copy(env.vel).multiplyScalar(1 / NEAR_BOX)
    env.odo.set(
      ((camera.position.x / NEAR_BOX) % 1 + 1) % 1,
      ((camera.position.y / NEAR_BOX) % 1 + 1) % 1,
      ((camera.position.z / NEAR_BOX) % 1 + 1) % 1,
    )
    env.warp = warp
    env.crisp = arriveT >= 0 && arriveT < 1
    env.time = clock
    env.dt = reduced ? 0 : dt
    env.dpr = dpr
    env.halfW = (W * dpr) / 2
    env.halfH = (H * dpr) / 2
    env.px = env.halfH / Math.tan((camera.fov * Math.PI) / 360)

    universe.update(env)
    universe.prepass(renderer)
    renderer.render(universe.scene, camera)
    dirty = false

    if (!ready) {
      ready = true
      canvas.classList.add('is-ready')
    }

    const settling = hop.t < 1 || (arriveT >= 0 && arriveT < 1) || glide.t < 1 || (mixT > 0 && mixT < 1)
    ticking = false
    if (!raf && !document.hidden && (!reduced || dirty || settling)) raf = requestAnimationFrame(tick)
  }

  // exactly one animation loop: never start a second while one is pending or running
  const kick = () => {
    if (!raf && !ticking && !document.hidden) {
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
  }
  const offKick = cosmos.subscribe(kick)
  const onVis = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf)
      raf = 0
    } else kick()
  }
  document.addEventListener('visibilitychange', onVis)
  // lined-up worlds ride on their slots: when the page scrolls, draw them where the slots went
  const onScroll = () => {
    if (!cosmos.frame().lineup) return
    dirty = true
    kick()
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  const ro = new ResizeObserver(() => {
    resize()
    kick()
  })
  ro.observe(container)

  const onLost = (e: Event) => {
    e.preventDefault()
    cancelAnimationFrame(raf)
    raf = 0
    canvas.style.display = 'none'
  }
  canvas.addEventListener('webglcontextlost', onLost)

  resize()
  kick()

  return () => {
    cancelAnimationFrame(raf)
    raf = 0
    offArrive()
    offFrame()
    offKick()
    ro.disconnect()
    document.removeEventListener('visibilitychange', onVis)
    window.removeEventListener('scroll', onScroll)
    canvas.removeEventListener('webglcontextlost', onLost)
    universe.dispose()
    renderer.dispose()
    canvas.remove()
  }
}
