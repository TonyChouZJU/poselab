import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Quaternion, Vector3 } from 'three'
import katex from 'katex'
import { course, ids, initial } from '../src/curriculum'
import {
  deg,
  chain,
  forward,
  origin,
  euler,
  quaternion,
  planar,
  inverse,
  pinhole,
  unproject,
  depth,
  handEye,
  corner,
  boardPixel,
  grasp,
  constraints,
} from '../src/experiments/spatial'

function near(a: number, b: number, tol = 1e-8) {
  assert(Math.abs(a - b) < tol, String(a) + ' ≠ ' + b)
}

test('Every lesson has valid control ranges, answer and KaTeX expressions', () => {
  for (const id of ids) {
    const { params, theory, quiz } = course[id]
    assert(quiz[1][quiz[2]])
    for (const [, min, max, start] of params) assert(min <= start && start <= max)
    for (const [, , s] of theory) katex.renderToString(s, { throwOnError: true, strict: 'error' })
  }
})
test('ZYX convention, gimbal lock, quaternion conversion and SO(3) invariants', () => {
  const p = new Vector3(1, 0, 0).applyMatrix4(euler([0, 0, 90]))
  near(p.y, 1)
  const A = euler([15, 90, 80]),
    B = euler([25, 90, 90])
  A.elements.forEach((v, i) => near(v, B.elements[i]))
  for (let t = -180; t <= 180; t += 10) {
    const R = euler([t, t / 2, 20 - t])
    const [w, x, y, z] = quaternion(R)
    const fromQ = new Matrix4().makeRotationFromQuaternion(new Quaternion(x, y, z, w))
    R.elements.forEach((v, i) => near(v, fromQ.elements[i]))
    near(R.determinant(), 1)
    chain(R.clone().transpose(), R).elements.forEach((v, i) => near(v, i % 5 === 0 ? 1 : 0))
  }
})
test('FK tool center, link composition and wrist roll invariance', () => {
  near(origin(forward(Array(6).fill(0)).tool).z, 1112)
  const q = initial('fk'),
    { tool, local } = forward(q)
  near(origin(tool).distanceTo(origin(chain(...local))), 0)
  q[5] += 45
  near(origin(tool).distanceTo(origin(forward(q).tool)), 0)
  assert(!tool.equals(forward(q).tool))
  const turn = origin(forward([90, 90, 0, 0, 0, 0]).tool)
  near(turn.x, 0)
  near(turn.y, 922)
  near(turn.z, 190)
})
test('IK branches recover reachable targets in all quadrants and project infeasible targets', () => {
  for (const branch of [0, 1])
    for (const x of [-510, -200, 0, 80, 520, 610])
      for (const y of [-240, 0, 180]) {
        const r = inverse([x, y, branch])
        if (r.ok) near(r.tip.distanceTo(new Vector3(x, y, 0)), 0)
        else near(r.tip.length(), Math.hypot(x, y) < 80 ? 80 : 520)
      }
})
test('3R Jacobian matches centered differences in radians', () => {
  const q = initial('jacobian'),
    links = [210, 170, 120],
    eps = 1e-5
  const { jac, w } = planar(q, links)
  assert(w > 0)
  near(planar([60, 180, 0], links).w, 0)
  for (let i = 0; i < 3; i++) {
    const perturbed = (sign: number) =>
      planar(
        q.map((v, j) => (i === j ? v + (sign * eps) / deg : v)),
        links,
      ).tip
    const dp = perturbed(1)
      .sub(perturbed(-1))
      .multiplyScalar(1 / (2 * eps))
    near(dp.x, jac[0][i], 1e-6)
    near(dp.y, jac[1][i], 1e-6)
  }
})
test('Camera extrinsics use t = -RC, projection and unprojection round-trip', () => {
  for (const angle of [-35, 0, 30]) {
    const { u, v, extrinsic, world, camera } = pinhole([500, 500, 320, 240, angle, 100])
    near(new Vector3(100, 0, 0).applyMatrix4(extrinsic).length(), 0)
    near(unproject(u, v, camera.z, 500).applyMatrix4(extrinsic.invert()).distanceTo(world), 0)
  }
  assert.equal(depth(initial('depth'), 230, 210), 600)
  assert.equal(depth(initial('depth'), 0, 0), 960)
})
test('Hand-eye solution closes AX=XB for different motions', () => {
  for (const angle of [10, 45, 70, 120]) {
    const result = handEye([75, 20, angle])
    near(result.error, 0)
    near(result.angle, 0, 1e-5)
    assert(handEye([100, 10, angle]).error > 0)
  }
})
test('Calibrated captures keep the same target in view and estimates cannot edit a measurement', () => {
  function same(m: Matrix4, n: Matrix4) {
    m.elements.forEach((v, k) => near(v, n.elements[k]))
  }
  for (let m = 10; m <= 120; m++) {
    const p = handEye([75, 20, m]),
      wrong = handEye([115, -10, m])
    for (const k of ['Gi', 'Gj', 'Ci', 'Cj', 'Hi', 'Hj', 'A', 'B'] as const) same(p[k], wrong[k])
    for (const H of [p.Hi, p.Hj])
      for (const u of [0, 8])
        for (const v of [0, 6]) {
          const [x, y] = boardPixel(H, u, v)
          assert(corner(u, v).applyMatrix4(H).z > 0 && x >= 0 && x < 640 && y >= 0 && y < 480)
        }
    same(p.boardI, p.target)
    same(p.boardJ, p.target)
    same(chain(p.Gj, p.left), p.Ci)
    same(chain(p.Gj, p.right), p.Ci)
    same(chain(p.Cj, p.B), p.Ci)
    same(p.residual, new Matrix4())
    for (const r of [p, wrong]) {
      same(chain(r.Gj, r.left, r.Hi), r.boardI)
      same(chain(r.Gj, r.right, r.Hi), r.boardJ)
      near(origin(r.left).distanceTo(origin(r.right)), r.error)
    }
    const biased = handEye([85, 20, m])
    near(biased.error, 20 * Math.sin((m * deg) / 2))
    near(biased.boardError, biased.error)
    near(biased.angle, 0, 1e-5)
  }
  const mixed = handEye(initial('calibration'))
  assert(Math.abs(mixed.error - mixed.boardError) > 1)
  assert(mixed.angle > 0)
})

test('Antipodal score rejects friction, surface and aperture failures', () => {
  near(grasp([0, 0.5, 80, 0]).score, 1)
  for (const q of [
    [15, 0.5, 90, 65],
    [40, 0.2, 110, 0],
    [0, 0.5, 79, 0],
  ])
    near(grasp(q).score, 0)
})
test('Visibility, swept clearance and reach are independent constraints', () => {
  const a = constraints(initial('constraints'))
  assert(a.sight < 0 && a.clearance > 0 && a.reach > 0 && !a.ok)
  const b = constraints([420, -60, 185, -30, 60])
  assert(b.sight > 0 && b.clearance < 0)
  assert(constraints([420, -60, 0, -260, 60]).ok)
  assert(!constraints([530, -60, 0, -260, 60]).ok)
  near(constraints([100, 0, 50, 56, 20]).clearance, 0)
})
