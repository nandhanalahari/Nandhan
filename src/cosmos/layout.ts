import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Side, StopId } from './journey'

/**
 * Where everything is, and where the camera stands to look at it.
 *
 * World space: the planetary system sits at the origin (its star is the pulsar),
 * ecliptic = XZ plane. The galaxy is real geometry around it: the system lives
 * half way out along one spiral arm, so the galactic core is ~1500 units away.
 * Pure math, no rendering; nothing here allocates per frame.
 */

export const FOV = 45
export const TAN_HALF = Math.tan((FOV * Math.PI) / 360)
const DEG = Math.PI / 180
const UP = new Vector3(0, 1, 0)

/* ------------------------------------------------------------------ worlds */

export type WorldId = 'dc-router' | 'navrisk' | 'kolana' | 'memeqa' | 'nestor' | 'now'

export interface WorldDef {
  id: WorldId
  center: Vector3
  orbit: number
  /** Body radius. */
  radius: number
  /** Radius the camera frames to the contracted on-screen diameter (larger when rings/moons need room). */
  frame: number
  /** Unit vector from the body to its camera. */
  camDir: Vector3
  /** Camera roll (rad) so the galactic band and ring axes sit on a diagonal. */
  roll: number
}

function world(
  id: WorldId,
  orbit: number,
  theta: number,
  radius: number,
  frameK: number,
  phase: number,
  sign: number,
  elev: number,
  roll = 0,
): WorldDef {
  const center = new Vector3(Math.cos(theta * DEG) * orbit, 0, Math.sin(theta * DEG) * orbit)
  // light comes from the origin; phase = angle between "toward the light" and "toward the camera"
  const L = center.clone().multiplyScalar(-1).normalize()
  const R = new Vector3(L.z, 0, -L.x)
  const h = L.multiplyScalar(Math.cos(phase * DEG)).addScaledVector(R, Math.sin(phase * DEG) * sign)
  const camDir = h
    .multiplyScalar(Math.cos(elev * DEG))
    .addScaledVector(UP, Math.sin(elev * DEG))
    .normalize()
  return { id, center, orbit, radius, frame: radius * frameK, camDir, roll: roll * DEG }
}

/** Outermost to innermost: the journey spirals in toward the pulsar. */
export const WORLDS: Record<WorldId, WorldDef> = {
  'dc-router': world('dc-router', 25, 0, 1.2, 1, 112, -1, 7, -8),
  navrisk: world('navrisk', 20.5, 118, 1.3, 1, 52, 1, 12, 10),
  kolana: world('kolana', 16, 232, 1.75, 1, 48, -1, 10, -12),
  memeqa: world('memeqa', 11.5, 338, 0.86, 1.62, 58, 1, 20, 16),
  now: world('now', 7, 75, 0.9, 1.5, 66, -1, 16, -10),
  nestor: world('nestor', 29, 160, 0.55, 1, 62, 1, 8, 6),
}

export const WORLD_IDS = Object.keys(WORLDS) as WorldId[]
export const SYSTEM_R = 29

/* ------------------------------------------------------------------ galaxy */

export const R_G = 3000
/**
 * Grand-design spiral: arm k sits at azimuth k * 2π/ARMS + ln(r / 0.1) * WIND
 * (a logarithmic spiral, pitch ≈ 23°), r normalized to R_G. Must match the
 * constants in galaxyShaders.ts (WIND, BAR).
 */
export const ARMS = 2
export const WIND = 2.3
/** Where the planetary system sits in the disc (normalized radius, azimuth): on arm 0. */
export const SYS_R = 0.5
export const SYS_AZ = Math.log(SYS_R / 0.1) * WIND

export const GALAXY = (() => {
  const inc = 24 * DEG
  const chi = 205 * DEG
  const n = new Vector3(Math.sin(inc) * Math.cos(chi), Math.cos(inc), Math.sin(inc) * Math.sin(chi))
  const bx = new Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize()
  const bz = new Vector3().crossVectors(bx, n)
  // hero camera direction in galactic coordinates: 44° above the disc, system on the near-left side
  const gamma = SYS_AZ - 50 * DEG
  const el = 44 * DEG
  const eLocal = new Vector3(Math.cos(el) * Math.cos(gamma), Math.sin(el), Math.cos(el) * Math.sin(gamma))
  // spin the galactic frame about its normal so the hero camera sits "above and outside" dc-router's own camera
  const want = WORLDS['dc-router'].camDir.clone().setY(0.95).normalize()
  let best = -2
  const gx = new Vector3()
  const gz = new Vector3()
  const tx = new Vector3()
  const tz = new Vector3()
  const e = new Vector3()
  for (let i = 0; i < 720; i++) {
    const psi = (i / 720) * Math.PI * 2
    tx.copy(bx).multiplyScalar(Math.cos(psi)).addScaledVector(bz, Math.sin(psi))
    tz.crossVectors(tx, n)
    e.set(0, 0, 0).addScaledVector(tx, eLocal.x).addScaledVector(n, eLocal.y).addScaledVector(tz, eLocal.z)
    const d = e.dot(want)
    if (d > best) {
      best = d
      gx.copy(tx)
      gz.copy(tz)
    }
  }
  const basis = new Matrix4().makeBasis(gx, n, gz)
  const quat = new Quaternion().setFromRotationMatrix(basis)
  const sysLocal = new Vector3(Math.cos(SYS_AZ), 0, Math.sin(SYS_AZ)).multiplyScalar(SYS_R * R_G)
  const core = sysLocal.clone().applyQuaternion(quat).multiplyScalar(-1)
  const camDir = eLocal.clone().applyQuaternion(quat)
  // on-screen up: galactic north, rolled so the disc's long axis runs on a diagonal
  const fwd = camDir.clone().multiplyScalar(-1)
  const up = n.clone().addScaledVector(fwd, -n.dot(fwd)).normalize().applyAxisAngle(fwd, -16 * DEG)
  /** Unit direction from the system toward the core, in galactic-local coordinates. */
  const coreLocal = sysLocal.clone().multiplyScalar(-1).normalize()
  return { normal: n, quat, basis, core, camDir, up, coreLocal }
})()

/* ------------------------------------------------------------------ constellation, pulsar */

export const CONSTELLATION = (() => {
  const az = 300 * DEG
  const el = 50 * DEG
  const dir = new Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az))
  const right = new Vector3().crossVectors(dir, UP).normalize()
  const up = new Vector3().crossVectors(right, dir).normalize()
  const dist = 900
  // compact enough that the camera framing it stands well outside the planetary system (which stays behind the lens)
  const k = 0.58
  const flat: [number, number][] = [
    [-168, -52],
    [-54, 74],
    [48, -30],
    [164, 62],
  ]
  const stars = flat.map(([x, y]) => dir.clone().multiplyScalar(dist).addScaledVector(right, x * k).addScaledVector(up, y * k))
  const center = dir.clone().multiplyScalar(dist).addScaledVector(up, 10 * k)
  return { dir, right, up, stars, center, radius: 190 * k, scale: k }
})()

export const PULSAR = {
  /** Spin axis: slightly off the ecliptic normal. */
  axis: new Vector3(0.16, 0.975, -0.12).normalize(),
  rippleR: 5.2,
  camDir: new Vector3(Math.cos(24 * DEG) * Math.cos(250 * DEG), Math.sin(24 * DEG), Math.cos(24 * DEG) * Math.sin(250 * DEG)),
}

const SYSTEM_CAM = new Vector3(Math.cos(34 * DEG) * Math.cos(292 * DEG), Math.sin(34 * DEG), Math.cos(34 * DEG) * Math.sin(292 * DEG))

/* ------------------------------------------------------------------ poses */

export interface View {
  aspect: number
  /** Viewport narrower than 900px: every side behaves as center, higher up. */
  narrow: boolean
}

export interface Pose {
  pos: Vector3
  quat: Quaternion
  /** Principal-point shift in NDC: where the optical axis lands on screen. */
  sx: number
  sy: number
  /** Distance along the optical axis to what the pose looks at. */
  focus: number
}

export const makePose = (): Pose => ({ pos: new Vector3(), quat: new Quaternion(), sx: 0, sy: 0, focus: 1 })

export function copyPose(out: Pose, p: Pose) {
  out.pos.copy(p.pos)
  out.quat.copy(p.quat)
  out.sx = p.sx
  out.sy = p.sy
  out.focus = p.focus
}

const m4 = new Matrix4()
const v1 = new Vector3()
const v2 = new Vector3()
const v3 = new Vector3()
const v4 = new Vector3()
const q1 = new Quaternion()

/** Camera distance at which a sphere of radius r spans `frac` of the viewport height. */
function fit(r: number, frac: number) {
  const tan = frac * TAN_HALF
  return (r * Math.sqrt(1 + tan * tan)) / tan
}

const bodyFrac = (v: View) => (v.narrow ? Math.min(0.56 * v.aspect, 0.34) : Math.min(0.58, 0.4 * v.aspect))

function place(out: Pose, side: Side, v: View) {
  if (v.narrow) {
    out.sx = 0
    out.sy = 0.46 // 27% from the top
  } else if (side === 'center') {
    out.sx = 0
    out.sy = 0.2 // 40% from the top
  } else {
    out.sx = side === 'right' ? 0.42 : -0.42 // 71% / 29%
    out.sy = 0
  }
}

function aim(out: Pose, target: Vector3, dir: Vector3, dist: number, up: Vector3, roll: number) {
  out.pos.copy(target).addScaledVector(dir, dist)
  m4.lookAt(out.pos, target, up)
  out.quat.setFromRotationMatrix(m4)
  if (roll) out.quat.multiply(q1.setFromAxisAngle(v1.set(0, 0, 1), roll))
  out.focus = dist
}

const ORIGIN = new Vector3(0, 0, 0)
const SYSTEM_TARGET = new Vector3(0, -1.2, 0)

export function stopPose(out: Pose, stop: StopId, side: Side, v: View): Pose {
  place(out, side, v)
  switch (stop) {
    case 'galaxy': {
      // the disc's long axis spans ~38vw on desktop (core at 71%, arms end near 52%), ~90vw on phones
      const frac = v.narrow ? Math.min(0.9 * v.aspect, 0.52) : Math.min(0.385 * v.aspect, 0.96)
      aim(out, GALAXY.core, GALAXY.camDir, fit(R_G, frac), GALAXY.up, 0)
      break
    }
    case 'system': {
      const wide = v.narrow || side === 'center'
      const frac = Math.min((wide ? 0.94 : 0.54) * v.aspect, v.narrow ? 0.62 : 1.45)
      aim(out, SYSTEM_TARGET, SYSTEM_CAM, fit(SYSTEM_R + 2.5, frac), UP, 0)
      break
    }
    case 'principles': {
      // desktop: wide enough that a principle can hang from each star without crowding
      const frac = v.narrow ? Math.min(0.86 * v.aspect, 0.36) : Math.min(0.95, 0.56 * v.aspect)
      aim(out, CONSTELLATION.center, v1.copy(CONSTELLATION.dir).multiplyScalar(-1), fit(CONSTELLATION.radius, frac), CONSTELLATION.up, 0)
      // desktop: sit the figure below the section heading, leaving room for cards above its high stars
      if (!v.narrow) out.sy = -0.14
      break
    }
    case 'contact': {
      const frac = v.narrow ? Math.min(0.8 * v.aspect, 0.4) : Math.min(0.6, 0.46 * v.aspect)
      aim(out, ORIGIN, PULSAR.camDir, fit(PULSAR.rippleR, frac), UP, -6 * DEG)
      break
    }
    default: {
      const w = WORLDS[stop]
      aim(out, w.center, w.camDir, fit(w.frame, bodyFrac(v)), UP, w.roll)
    }
  }
  return out
}

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return k * k * (3 - 2 * k)
}

function slerpDir(out: Vector3, a: Vector3, b: Vector3, t: number) {
  const dot = Math.min(1, Math.max(-1, a.dot(b)))
  const om = Math.acos(dot)
  if (om < 1e-4) return out.copy(a).lerp(b, t).normalize()
  const so = Math.sin(om)
  const ka = Math.sin((1 - t) * om) / so
  const kb = Math.sin(t * om) / so
  return out.set(a.x * ka + b.x * kb, a.y * ka + b.y * kb, a.z * ka + b.z * kb)
}

/**
 * Fly from pose A to pose B. The distance to what B looks at shrinks (or grows)
 * geometrically, a constant-rate zoom, so the same code handles a 12,000-unit
 * dive into the galaxy and a 20-unit hop between planets; the camera position
 * swings around B's target while the view turns from A's heading to face it.
 */
export function blendPose(out: Pose, A: Pose, B: Pose, t: number): Pose {
  if (t <= 0) {
    copyPose(out, A)
    return out
  }
  if (t >= 1) {
    copyPose(out, B)
    return out
  }
  const target = v2.set(0, 0, -B.focus).applyQuaternion(B.quat).add(B.pos)
  const u0 = v3.copy(A.pos).sub(target)
  const d0 = Math.max(1e-3, u0.length())
  u0.multiplyScalar(1 / d0)
  const u1 = v4.copy(B.pos).sub(target)
  const d1 = Math.max(1e-3, u1.length())
  u1.multiplyScalar(1 / d1)
  const d = Math.exp(Math.log(d0) + (Math.log(d1) - Math.log(d0)) * t)
  slerpDir(out.pos, u0, u1, t).multiplyScalar(d).add(target)
  // face B's target, keeping B's roll, then blend from A's heading and lock on for the final approach
  const upB = v1.set(0, 1, 0).applyQuaternion(B.quat)
  m4.lookAt(out.pos, target, upB)
  q1.setFromRotationMatrix(m4)
  out.quat.copy(A.quat).slerp(q1, smooth(0, 0.82, t))
  out.sx = A.sx + (B.sx - A.sx) * t
  out.sy = A.sy + (B.sy - A.sy) * t
  out.focus = Math.exp(Math.log(A.focus) + (Math.log(d) - Math.log(A.focus)) * smooth(0, 0.82, t))
  return out
}

const pa = makePose()
const pb = makePose()

/**
 * What the camera is currently framing (written by pathPose, read by the universe):
 * the universe keeps every other body out of the half of the screen the page text uses.
 */
export const FOCUS = { a: 'galaxy' as StopId, b: 'galaxy' as StopId, t: 0, sideA: 'center' as Side, sideB: 'center' as Side, narrow: false }

/* ---------------- planet-to-planet flight ---------------- */

/** Spheres the camera must never cross, with a margin: every world, and the pulsar. */
const OBSTACLES = [...Object.values(WORLDS).map((w) => ({ c: w.center, r: w.frame * 1.6 })), { c: new Vector3(), r: 1.6 }]
const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10)
const f1 = new Vector3()
const f2 = new Vector3()
const f3 = new Vector3()
const f4 = new Vector3()
const fq = new Quaternion()
const fm = new Matrix4()

/**
 * An orbital move between two framed bodies: the camera eases back off A along its
 * line of sight, swings through a gentle arc (a little lift), and comes in to B down
 * B's own optical axis, so B grows from a disc into its half of the screen. The
 * heading turns from A's to "facing B" early, then locks on. The path is pushed out
 * of every body's safety sphere so it never passes through a world or the pulsar.
 */
function flyPose(out: Pose, A: Pose, B: Pose, t: number): Pose {
  const tA = f1.set(0, 0, -A.focus).applyQuaternion(A.quat).add(A.pos)
  const tB = f2.set(0, 0, -B.focus).applyQuaternion(B.quat).add(B.pos)
  const D = A.pos.distanceTo(B.pos)
  // Hermite tangents: leave backwards-and-toward-B, arrive along B's line of sight
  const chord = f3.copy(B.pos).sub(A.pos).normalize()
  const back = f4.copy(A.pos).sub(tA).normalize()
  const m0x = (chord.x * 0.55 + back.x * 0.75) * D
  const m0y = (chord.y * 0.55 + back.y * 0.75) * D
  const m0z = (chord.z * 0.55 + back.z * 0.75) * D
  const fwdB = f4.copy(tB).sub(B.pos).normalize()
  const m1x = (chord.x * 0.35 + fwdB.x * 0.9) * D
  const m1y = (chord.y * 0.35 + fwdB.y * 0.9) * D
  const m1z = (chord.z * 0.35 + fwdB.z * 0.9) * D
  const s = t
  const s2 = s * s
  const s3 = s2 * s
  const h00 = 2 * s3 - 3 * s2 + 1
  const h10 = s3 - 2 * s2 + s
  const h01 = -2 * s3 + 3 * s2
  const h11 = s3 - s2
  const lift = Math.sin(Math.PI * s) * D * 0.07
  out.pos.set(
    h00 * A.pos.x + h10 * m0x + h01 * B.pos.x + h11 * m1x,
    h00 * A.pos.y + h10 * m0y + h01 * B.pos.y + h11 * m1y + lift,
    h00 * A.pos.z + h10 * m0z + h01 * B.pos.z + h11 * m1z,
  )
  // never through a body: soft push out of each safety sphere (inactive at the endpoints, which are already outside)
  for (const o of OBSTACLES) {
    const d = f3.copy(out.pos).sub(o.c)
    const len = d.length()
    const safe = o.r * 1.25
    if (len < safe && len > 1e-6) {
      // f(len) = len + (safe - len)^2 / safe: continuous with slope 1 at the sphere, never below 0.75 * safe
      const f = len + ((safe - len) * (safe - len)) / safe
      out.pos.addScaledVector(d, f / len - 1)
    }
  }
  // heading: keep A in the lens while backing off it (it shrinks to a disc), pan across mid-flight,
  // then ride in on B; both aims are taken from where the camera actually is
  const e = ease(smooth(0.12, 0.72, t))
  const upA = f3.set(0, 1, 0).applyQuaternion(A.quat)
  fm.lookAt(out.pos, tA, upA)
  out.quat.setFromRotationMatrix(fm)
  const upB = f3.set(0, 1, 0).applyQuaternion(B.quat)
  fm.lookAt(out.pos, tB, upB)
  fq.setFromRotationMatrix(fm)
  out.quat.slerp(fq, e)
  out.sx = A.sx + (B.sx - A.sx) * e
  out.sy = A.sy + (B.sy - A.sy) * e
  out.focus = Math.max(1e-3, out.pos.distanceTo(tB))
  return out
}

const isGalactic = (s: StopId) => s === 'galaxy' || s === 'system'

export function pathPose(out: Pose, a: StopId, sideA: Side, b: StopId, sideB: Side, t: number, v: View): Pose {
  FOCUS.a = a
  FOCUS.b = b
  FOCUS.t = a === b ? 0 : Math.min(1, Math.max(0, t))
  FOCUS.sideA = sideA
  FOCUS.sideB = sideB
  FOCUS.narrow = v.narrow
  if (a === b || t <= 0) return stopPose(out, a, sideA, v)
  if (t >= 1) return stopPose(out, b, sideB, v)
  stopPose(pa, a, sideA, v)
  stopPose(pb, b, sideB, v)
  if (isGalactic(a) || isGalactic(b)) return blendPose(out, pa, pb, t)
  return flyPose(out, pa, pb, t)
}

/* ---------------- the lineup: project worlds in a row (/work) ---------------- */

/**
 * On /work the project worlds leave their orbits and stand in one row, each drawn inside
 * an element the page lays out. The row is shot with a longer lens (narrower FOV) so the
 * worlds at the ends of the row stay round. Light comes from the pulsar, placed far behind
 * the camera to its upper left, so every world shows the same half-lit face.
 */
export const LINEUP_IDS = ['dc-router', 'navrisk', 'kolana', 'memeqa', 'nestor'] as const satisfies readonly WorldId[]
export type LineupId = (typeof LINEUP_IDS)[number]
export const LINEUP_LENS = 0.5
const TAN_L = Math.tan((FOV * LINEUP_LENS * Math.PI) / 360)
/** Camera-to-row distance and pulsar-to-row distance. */
const ROW_D = 30
const LIGHT_D = 140
/** Toward the light, in the row camera's frame: phase ~68°, from the upper left. */
const LIGHT_CAM = new Vector3(-0.9, 0.32, 0.27).normalize()

/** Row camera orientation, up = galactic north. */
const ROW = (() => {
  const coreDir = GALAXY.core.clone().normalize()
  const n = GALAXY.normal.clone()
  const tng = new Vector3().crossVectors(n, coreDir).normalize()
  // looking up out of the disc: a dark, quiet sky, the faintest glow at one edge
  const az = 270
  const el = 50
  const fwd = coreDir.clone().multiplyScalar(Math.cos(az * DEG)).addScaledVector(tng, Math.sin(az * DEG)).multiplyScalar(Math.cos(el * DEG)).addScaledVector(n, Math.sin(el * DEG)).normalize()
  const up = n.clone().addScaledVector(fwd, -n.dot(fwd)).normalize()
  const quat = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(), fwd, up))
  // the row centre sits LIGHT_D from the pulsar, opposite the light
  const center = LIGHT_CAM.clone().applyQuaternion(quat).multiplyScalar(-LIGHT_D)
  const cam = new Vector3(0, 0, ROW_D).applyQuaternion(quat).add(center)
  return { quat, center, cam }
})()

/** Radius that must fit the slot: the body, or for MemeQA its ring (RING.outer in particles.ts, seen a little foreshortened). */
const FIT: Record<LineupId, number> = {
  'dc-router': WORLDS['dc-router'].radius,
  navrisk: WORLDS.navrisk.radius,
  kolana: WORLDS.kolana.radius,
  memeqa: WORLDS.memeqa.radius * 2.34 * 0.92,
  nestor: WORLDS.nestor.radius,
}

/** A little of each world's real size survives: the giant stays the largest, the moon the smallest. */
const CHARACTER = (() => {
  const k = LINEUP_IDS.map((id) => Math.pow(FIT[id], 0.25))
  const max = Math.max(...k)
  return Object.fromEntries(LINEUP_IDS.map((id, i) => [id, k[i] / max])) as Record<LineupId, number>
})()

export interface LineupBody {
  /** False until the page has laid out a slot for this world. */
  on: boolean
  pos: Vector3
  /** Rotation applied to the world's group so it shows the side it shows on its home stop. */
  quat: Quaternion
  scale: number
}

export interface LineupSlotRect {
  /** Slot centre in NDC and radius as a fraction of the viewport half-height. */
  nx: number
  ny: number
  ry: number
}

/**
 * Lineup state shared by engine (writes) and universe (reads), like FOCUS.
 * `mix` 0..1 carries the worlds from their orbits into the row; `zoom` 0..1 is how far the
 * camera has glided in to `focus`; `glow` brightens the hovered world.
 */
export const LINEUP = {
  mix: 0,
  zoom: 0,
  focus: null as LineupId | null,
  hover: null as LineupId | null,
  bodies: Object.fromEntries(LINEUP_IDS.map((id) => [id, { on: false, pos: new Vector3(), quat: new Quaternion(), scale: 1 }])) as Record<LineupId, LineupBody>,
}

export const isLineupId = (s: string | null | undefined): s is LineupId => !!s && (LINEUP_IDS as readonly string[]).includes(s)

const lb1 = new Vector3()
const lb2 = new Vector3()
const lb3 = new Vector3()
const lm0 = new Matrix4()
const lm1 = new Matrix4()

/** e1 = toward the camera, e2 = toward the light (perpendicular to e1), e3 = e1 x e2. */
function viewLightBasis(out: Matrix4, V: Vector3, L: Vector3) {
  lb1.copy(V).normalize()
  lb2.copy(L).addScaledVector(lb1, -L.dot(lb1)).normalize()
  lb3.crossVectors(lb1, lb2)
  return out.makeBasis(lb1, lb2, lb3)
}

/** Place one world inside its slot (slot given in the row camera's NDC). */
export function placeLineupBody(id: LineupId, s: LineupSlotRect, v: View) {
  const b = LINEUP.bodies[id]
  const w = WORLDS[id]
  b.on = true
  b.pos.set(s.nx * ROW_D * TAN_L * v.aspect, s.ny * ROW_D * TAN_L, -ROW_D).applyQuaternion(ROW.quat).add(ROW.cam)
  b.scale = (s.ry * ROW_D * TAN_L * CHARACTER[id]) / FIT[id]
  // map the home shot's (view, light) frame onto the row's, so each world keeps its face
  viewLightBasis(lm0, w.camDir, v1.copy(w.center).multiplyScalar(-1))
  viewLightBasis(lm1, v2.copy(ROW.cam).sub(b.pos), v3.copy(b.pos).multiplyScalar(-1))
  lm1.multiply(lm0.transpose())
  b.quat.setFromRotationMatrix(lm1)
}

/** The whole row. */
export function lineupPose(out: Pose): Pose {
  out.pos.copy(ROW.cam)
  out.quat.copy(ROW.quat)
  out.sx = 0
  out.sy = 0
  out.focus = ROW_D
  return out
}

/**
 * In close on one world: straight down the row camera's axis, the world framed inside `stage`
 * (an element the page laid out) or, without one, on the left (top on phones).
 */
export function lineupFocusPose(out: Pose, id: LineupId, v: View, stage: LineupSlotRect | null = null): Pose {
  const b = LINEUP.bodies[id]
  if (!b.on) return lineupPose(out)
  if (stage) {
    out.sx = stage.nx
    out.sy = stage.ny
  } else if (v.narrow) {
    out.sx = 0
    out.sy = 0.36 // 32% from the top
  } else {
    out.sx = -0.44
    out.sy = -0.04
  }
  const frac = stage ? stage.ry : v.narrow ? Math.min(0.52 * v.aspect, 0.26) : Math.min(0.46, 0.34 * v.aspect)
  const r = FIT[id] * b.scale
  const tan = frac * TAN_L
  const dist = (r * Math.sqrt(1 + tan * tan)) / tan
  out.quat.copy(ROW.quat)
  out.pos.set(0, 0, dist).applyQuaternion(ROW.quat).add(b.pos)
  out.focus = dist
  return out
}

const dq = new Quaternion()
/**
 * Glide between two lineup poses keeping `anchor` (a world) composed: its screen position
 * moves in a straight line and its distance changes geometrically, so it grows (or settles)
 * at an even rate while the camera trucks and dollies without turning.
 */
export function dollyPose(out: Pose, A: Pose, B: Pose, anchor: Vector3, t: number, v: View): Pose {
  const ta = TAN_L * v.aspect
  dq.copy(A.quat).invert()
  const a = v1.copy(anchor).sub(A.pos).applyQuaternion(dq)
  dq.copy(B.quat).invert()
  const b = v2.copy(anchor).sub(B.pos).applyQuaternion(dq)
  const da = Math.max(1e-3, -a.z)
  const db = Math.max(1e-3, -b.z)
  const nxA = a.x / (da * ta) + A.sx
  const nyA = a.y / (da * TAN_L) + A.sy
  const nxB = b.x / (db * ta) + B.sx
  const nyB = b.y / (db * TAN_L) + B.sy
  const d = Math.exp(Math.log(da) + (Math.log(db) - Math.log(da)) * t)
  out.sx = A.sx + (B.sx - A.sx) * t
  out.sy = A.sy + (B.sy - A.sy) * t
  const nx = nxA + (nxB - nxA) * t
  const ny = nyA + (nyB - nyA) * t
  out.quat.copy(A.quat).slerp(B.quat, t)
  out.pos.set((nx - out.sx) * d * ta, (ny - out.sy) * d * TAN_L, -d).applyQuaternion(out.quat).multiplyScalar(-1).add(anchor)
  out.focus = Math.exp(Math.log(A.focus) + (Math.log(B.focus) - Math.log(A.focus)) * t)
  return out
}
