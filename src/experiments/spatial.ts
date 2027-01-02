import { Matrix4, Quaternion, Vector3 } from 'three'

export const deg = Math.PI / 180
export const rx = (angle: number) => new Matrix4().makeRotationX(angle * deg)
export const ry = (angle: number) => new Matrix4().makeRotationY(angle * deg)
export const rz = (angle: number) => new Matrix4().makeRotationZ(angle * deg)
export const tr = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z)
export const origin = (m: Matrix4) => new Vector3().setFromMatrixPosition(m)
export const chain = (...ms: Matrix4[]) => ms.reduce((a, m) => a.multiply(m), new Matrix4())
export const euler = ([roll, pitch, yaw]: number[]) => chain(rz(yaw), ry(pitch), rx(roll))
export const quaternion = (r: Matrix4) => {
  const q = new Quaternion().setFromRotationMatrix(r).normalize()
  return [q.w, q.x, q.y, q.z]
}
export const rows = (m: Matrix4, n = 4) =>
  Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => m.elements[i + 4 * j]))

// Local Z is the link direction for this ideal 6R chain, in mm.
export const lengths = [190, 350, 245, 115, 76, 136]
export function forward(q: number[], distances = lengths) {
  const local = distances.map((d, i) =>
    chain((i === 0 || i === 3 || i === 5 ? rz : ry)(q[i]), tr(0, 0, d)),
  )
  const frames = [new Matrix4()]
  local.forEach((m) => frames.push(chain(frames.at(-1)!, m)))
  return { local, frames, tool: frames[6] }
}

export function planar(angles: number[], links: number[]) {
  let angle = 0
  const points = [new Vector3()]
  angles.forEach((q, i) => {
    angle += q * deg
    points.push(
      points[i].clone().add(new Vector3(links[i] * Math.cos(angle), links[i] * Math.sin(angle), 0)),
    )
  })
  const tip = points.at(-1)!
  const jac = [points.slice(0, -1).map((p) => p.y - tip.y), points.slice(0, -1).map((p) => tip.x - p.x)]
  // Cauchy-Binet: det(J Jᵀ) = sum of squared 2x2 minors, avoids cancellation.
  let det = 0
  for (let i = 0; i < angles.length; i++)
    for (let j = 0; j < i; j++) det += (jac[0][i] * jac[1][j] - jac[1][i] * jac[0][j]) ** 2
  return { points, tip, jac, w: Math.sqrt(det) }
}
export function inverse([x, y, branch]: number[]) {
  const a = 300,
    b = 220,
    r = Math.hypot(x, y)
  const ok = r >= a - b && r <= a + b
  // Infeasible targets are projected to the nearest radius for display.
  const q2 =
    (branch === 0 ? 1 : -1) * Math.acos(Math.max(-1, Math.min(1, (r * r - a * a - b * b) / (2 * a * b))))
  const q1 = Math.atan2(y, x) - Math.atan2(b * Math.sin(q2), a + b * Math.cos(q2))
  const q = [Math.atan2(Math.sin(q1), Math.cos(q1)) / deg, q2 / deg]
  return { ...planar(q, [a, b]), ok, q, r }
}

export function pinhole([fx, fy, cx, cy, angle, b]: number[]) {
  // P_w and camera center C_w in a right/down/forward world frame.
  const world = new Vector3(130, -80, 780)
  const extrinsic = chain(ry(-angle), tr(-b, 0, 0))
  const camera = world.clone().applyMatrix4(extrinsic)
  const u = cx + (fx * camera.x) / camera.z,
    v = cy + (fy * camera.y) / camera.z
  return {
    world,
    extrinsic,
    camera,
    u,
    v,
    inside: camera.z > 0 && u >= 0 && u < 640 && v >= 0 && v < 480,
    K: [
      [fx, 0, cx],
      [0, fy, cy],
      [0, 0, 1],
    ],
  }
}
export function unproject(u: number, v: number, z: number, f: number) {
  return new Vector3(((u - 320) * z) / f, ((v - 240) * z) / f, z)
}
export function depth([, , z]: number[], u: number, v: number) {
  if ((u - 230) ** 2 + (v - 210) ** 2 < 100 ** 2)
    return z - Math.sqrt(100 ** 2 - (u - 230) ** 2 - (v - 210) ** 2)
  return u > 350 && u < 540 && v > 110 && v < 370 ? z + 50 + 0.4 * (u - 350) : z + 260
}
// The target origin is at the center of its front face. Units are millimeters.
export const checker = { cols: 8, rows: 6, size: 28 }
export function corner(u: number, v: number) {
  return new Vector3((u - checker.cols / 2) * checker.size, (v - checker.rows / 2) * checker.size, 0)
}
export function boardPixel(H: Matrix4, u: number, v: number) {
  const p = corner(u, v).applyMatrix4(H)
  return [320 + (300 * p.x) / p.z, 240 + (300 * p.y) / p.z]
}

export function handEye([offset, yaw, motion]: number[]) {
  // Synthesize two absolute observations *before* choosing a candidate X.
  // Camera axes are right, down, forward. Both cameras look toward the table.
  const truth = chain(tr(75, 0, 35), rz(20))
  const target = tr(355, 0, 16)
  const Gi = chain(tr(235, -50, 392), rx(180), rz(motion / 2), rx(0.18 * motion))
  const Gj = chain(tr(322, 47, 415), rx(180), rz(-motion / 2))
  const Ci = chain(Gi, truth),
    Cj = chain(Gj, truth)
  const Hi = chain(Ci.clone().invert(), target),
    Hj = chain(Cj.clone().invert(), target)
  const A = chain(Gj.clone().invert(), Gi)
  const B = chain(Hj, Hi.clone().invert())
  const X = chain(tr(offset, 0, 35), rz(yaw))
  // Board estimates live in the base frame, AX and XB live in wrist frame j.
  const boardI = chain(Gi, X, Hi),
    boardJ = chain(Gj, X, Hj)
  const boardError = origin(boardI).distanceTo(origin(boardJ))
  const left = chain(A, X),
    right = chain(X, B)
  const residual = chain(left.clone().invert(), right)
  const angle =
    new Quaternion().setFromRotationMatrix(residual).normalize().angleTo(new Quaternion()) / deg
  return {
    Gi,
    Gj,
    Ci,
    Cj,
    Hi,
    Hj,
    target,
    boardI,
    boardJ,
    boardError,
    A,
    B,
    X,
    left,
    right,
    residual,
    angle,
    error: origin(residual).length(),
  }
}

export function grasp([angle, mu, width, offset]: number[]) {
  const spread = 80 / Math.cos(angle * deg)
  const halfShift = 40 * Math.abs(Math.tan(angle * deg))
  const inside = Math.abs(offset) + halfShift <= 70
  const cone = Math.atan(mu) / deg
  const fits = spread <= width + 1e-9 && inside
  const margin = cone - Math.abs(angle)
  const score = fits ? Math.max(0, margin / cone) * (1 - Math.abs(offset) / 70) : 0
  return { spread, inside, cone, fits, margin, score }
}

// Target-center visibility and collision of a circular end-effector envelope
// along a horizontal segment. All heights are fixed in this top view.
export function constraints([x, y, ox, oy, r]: number[]) {
  const point = new Vector3(x, y, 0),
    obstacle = new Vector3(ox, oy, 0)
  function distance(start: Vector3) {
    const v = point.clone().sub(start)
    const t = obstacle.clone().sub(start).dot(v) / (v.lengthSq() || 1)
    return start.addScaledVector(v, Math.max(0, Math.min(1, t))).distanceTo(obstacle)
  }
  const camera = new Vector3(-250, 280, 0)
  const sight = distance(camera.clone()) - r
  const clearance = distance(new Vector3()) - r - 36
  const reach = 520 - point.length()
  return {
    point,
    obstacle,
    camera,
    sight,
    clearance,
    reach,
    ok: sight > 0 && clearance > 0 && reach >= 0,
  }
}
