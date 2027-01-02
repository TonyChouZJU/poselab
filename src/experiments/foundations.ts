import { Quaternion, Vector3 } from 'three'
import { chain, deg, euler, forward, inverse, lengths, origin, planar, rx, ry, rz } from './spatial'

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z)
const fmt = (x: number) => (Math.abs(x) < 0.005 ? '0' : String(+x.toFixed(2)))
const pt = (p: Vector3) => '(' + p.toArray().map(fmt).join(', ') + ')'
const result = (metrics: number[], note: string) => ({
  metrics: metrics.map((x) => (Math.abs(x) < 1e-10 ? 0 : x)),
  note,
})

// Identical random numbers for each setting, including the paired Python runs.
function noiseBank() {
  let state = 42
  const u = () => (state = (state * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 32 }, () =>
    Array.from({ length: 100 }, () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u())),
  )
}
const noise = noiseBank()
export function feedbackStudy([K, limit, bias, wind, delay, sigma]: number[]) {
  let squared = 0,
    peak = 0,
    final = 0,
    clipped = 0
  for (const z of noise) {
    const x = [0]
    let over = 0
    for (let k = 0; k < 100; k++) {
      const i = Math.max(0, k - delay)
      const raw = K * (100 - x[i] - bias - sigma * z[i])
      if (Math.abs(raw) > limit) clipped++
      const u = Math.max(-limit, Math.min(limit, raw))
      x.push(x[k] + 0.05 * (u + (k >= 20 ? wind : 0)))
      const err = x[k + 1] - 100
      if (k >= 80) squared += err * err
      over = Math.max(over, err)
    }
    peak += over
    final += Math.abs(x[100] - 100)
  }
  const critical = (2 * Math.sin(Math.PI / (4 * delay + 2))) / 0.05
  return result(
    [Math.sqrt(squared / 640), final / 32, peak / 32, clipped / 32],
    '延迟 ' +
      delay * 50 +
      ' ms。' +
      (Math.abs(wind) >= limit
        ? '电机没有足够的速度余量抵消漂移并修正偏差。'
        : K >= critical
          ? '增益达到或超过线性稳定边界 ' + fmt(critical) + ' s⁻¹。限速可能把发散变成持续振荡。'
          : '无噪声时，线性稳定边界为 ' +
            fmt(critical) +
            ' s⁻¹，平衡位置为 ' +
            fmt(100 - bias + wind / K) +
            ' cm。5 秒内可能还未收敛。'),
  )
}

export function rotationStudy([roll, pitch, yaw, offset, reach, order]: number[]) {
  const R = euler([roll, pitch, yaw])
  const S = order
    ? chain(rx(roll + offset), ry(pitch), rz(yaw + offset))
    : euler([roll + offset, pitch, yaw + offset])
  const a = new Quaternion()
    .setFromRotationMatrix(R)
    .invert()
    .multiply(new Quaternion().setFromRotationMatrix(S))
  const angle = (2 * Math.atan2(Math.hypot(a.x, a.y, a.z), Math.abs(a.w))) / deg
  const p = v(0, reach).applyMatrix4(R),
    q = v(0, reach).applyMatrix4(S)
  return result(
    [
      angle,
      p.distanceTo(q),
      Math.sqrt(Math.max(0, 1 - Math.abs(Math.sin(pitch * deg)))),
      Math.SQRT2 * Math.abs(offset),
    ],
    '局部 Y 轴上的点从 ' +
      pt(p) +
      ' 到 ' +
      pt(q) +
      ' mm。' +
      (Math.abs(pitch) === 90
        ? '此处欧拉角速率映射降秩，姿态矩阵仍然有效。'
        : '转角只由相对姿态决定，点的位移还取决于它到相对转轴的距离。'),
  )
}

export function transformStudy([x, y, z, r, p, w, angle, dx, scale]: number[]) {
  const R = euler([r, p, w]),
    t = v(x, y, z)
  const local = v(80, 50, 40).multiplyScalar(scale)
  const goal = local.clone().applyMatrix4(R).add(t)
  const estimate = local
    .clone()
    .applyMatrix4(chain(R, rz(angle)))
    .add(t)
    .add(v(dx, 0))
  const delta = estimate.clone().sub(goal)
  return result(
    [
      delta.length(),
      Math.hypot(delta.x, delta.y),
      local.clone().add(t).distanceTo(goal),
      t.clone().applyMatrix4(R.clone().transpose()).distanceTo(t),
    ],
    '真实落点 ' +
      pt(goal) +
      ' mm，估计落点 ' +
      pt(estimate) +
      ' mm。误差向量为 ' +
      pt(delta) +
      ' mm。局部偏航绕 Z 轴，平移偏差沿世界 X 轴，两项可能相互抵消。',
  )
}

export function workspaceStudy([q1, q2, a, b, limit, r, width]: number[]) {
  const outer = a + b,
    inner = Math.abs(a - b)
  const low = Math.hypot(a + b * Math.cos(limit * deg), b * Math.sin(limit * deg))
  const lo = low < 1e-9 ? 0 : low
  const gap = Math.max(0, lo - r, r - outer)
  const margin = Math.min(outer - r, lo ? r - lo : Infinity) - width
  const here = planar([q1, q2], [a, b]).tip.length()
  return result(
    [(100 * (outer ** 2 - lo ** 2)) / (4 * a * b), lo, gap, margin],
    '限位后的可达半径为 ' +
      fmt(lo) +
      ' 至 ' +
      outer +
      ' mm。当前末端半径 ' +
      fmt(here) +
      ' mm，' +
      (Math.abs(q2) > limit ? '当前肘角超出新限位。' : '当前构型满足限位。') +
      (margin >= -1e-9
        ? '工件圆盘完全可覆盖。'
        : gap > 1e-9
          ? '工件中心不可达。'
          : '工件中心可达，仍有部分区域无法覆盖。'),
  )
}

export function fkStudy(values: number[]) {
  const q = values.slice(0, 6),
    [j, angle, offset, dl] = values.slice(6),
    i = j - 1
  const { frames, tool } = forward(q)
  const tip = v(offset, 0).applyMatrix4(tool)
  const axis = v(0, [1, 2, 4].includes(i) ? 1 : 0, [1, 2, 4].includes(i) ? 0 : 1).transformDirection(
    frames[i],
  )
  const velocity = axis.cross(tip.clone().sub(origin(frames[i])))
  const arm = velocity.length()
  const linear = velocity
    .multiplyScalar(angle * deg)
    .addScaledVector(v(0, 0, 1).transformDirection(frames[j]), dl)
  q[i] += angle
  const distances = [...lengths]
  distances[i] += dl
  const actual = v(offset, 0).applyMatrix4(forward(q, distances).tool)
  const diff = actual.clone().sub(tip)
  return result(
    [diff.length(), arm, diff.distanceTo(linear), Math.abs(angle)],
    'J' +
      j +
      ' 的垂直力臂为 ' +
      fmt(arm) +
      ' mm。名义工具点 ' +
      pt(tip) +
      ' mm，扰动后 ' +
      pt(actual) +
      ' mm。' +
      (arm < 1e-7
        ? '工具点落在该转轴上，单独的角偏差不会移动这个点。'
        : '一阶预测位移为 ' + pt(linear) + ' mm。'),
  )
}
const roundStep = (x: number, h: number) =>
  h ? Math.sign(x) * Math.floor(Math.abs(x) / h + 0.5 + 1e-10) * h : x
export function ikStudy([x, y, branch, dx, h, dl]: number[]) {
  const base = inverse([x, y, branch]),
    read = inverse([x + dx, y, branch])
  const q = read.q.map((a) => roundStep(a, h))
  const tip = planar(q, [300, 220 + dl]).tip
  const change = Math.hypot(...read.q.map((a, i) => Math.abs(((a - base.q[i] + 540) % 360) - 180)))
  return result(
    [
      tip.distanceTo(v(x, y)),
      read.tip.distanceTo(v(x + dx, y)),
      change,
      planar(q, [300, 220]).tip.distanceTo(read.tip),
    ],
    '真值目标' +
      (base.ok ? '可达' : '不可达') +
      '，测量目标' +
      (read.ok ? '可达。' : '无精确解，已投影到最近边界。') +
      '连续解 (' +
      read.q.map(fmt).join(', ') +
      ')°，执行角 (' +
      q.map(fmt).join(', ') +
      ')°。实际落点 (' +
      fmt(tip.x) +
      ', ' +
      fmt(tip.y) +
      ') mm。' +
      (read.r === 0 ? '原点方向不唯一，这里约定沿正 X 投影。' : ''),
  )
}

export function velocityStudy([a, b, c, angle, speed, lambda, budget, eta]: number[]) {
  const {
    jac: [x, y],
    w,
  } = planar([a, b, c], [210, 170, 120])
  const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0)
  const xx = dot(x, x),
    yy = dot(y, y),
    xy = dot(x, y),
    sum = xx + yy
  const [vx, vy] = [Math.cos(angle * deg) * speed, Math.sin(angle * deg) * speed]
  const l = lambda ** 2
  const high = Math.sqrt((sum + Math.hypot(xx - yy, 2 * xy)) / 2)
  const singular = w < 1e-6,
    low = singular ? 0 : w / high
  // For rank one, J+ = Jᵀ / tr(JJᵀ). Use Cauchy–Binet for a stable determinant.
  const det = w * w + l * (sum + l)
  const u = singular ? vx / (sum + l) : ((yy + l) * vx - xy * vy) / det
  const v = singular ? vy / (sum + l) : ((xx + l) * vy - xy * vx) / det
  const nullAxis = singular
    ? [
        1 - (x[0] ** 2 + y[0] ** 2) / sum,
        -(x[1] * x[0] + y[1] * y[0]) / sum,
        -(x[2] * x[0] + y[2] * y[0]) / sum,
      ]
    : x.map((_, i) => x[(i + 1) % 3] * y[(i + 2) % 3] - x[(i + 2) % 3] * y[(i + 1) % 3])
  const n = Math.hypot(...nullAxis)
  const requested = x.map((s, i) => s * u + y[i] * v + (eta * nullAxis[i]) / n)
  const norm = Math.hypot(...requested)
  const q = requested.map((a) => a * (norm > budget ? budget / norm : 1))
  const actual = [dot(x, q), dot(y, q)]
  return {
    q,
    actual,
    ...result(
      [Math.hypot(actual[0] - vx, actual[1] - vy), norm, low, Math.hypot(...actual)],
      '秩 ' +
        (singular ? 1 : 2) +
        '，零空间维数 ' +
        (singular ? 2 : 1) +
        '。' +
        (norm > budget ? '速度预算不足，全部关节等比例减速。' : '关节速度未超预算。') +
        '目标 (' +
        [vx, vy].map(fmt).join(', ') +
        ') mm/s，实际 (' +
        actual.map(fmt).join(', ') +
        ') mm/s，关节速度 (' +
        q.map(fmt).join(', ') +
        ') rad/s。',
    ),
  }
}

export const models = {
  feedback: feedbackStudy,
  rotation: rotationStudy,
  transform: transformStudy,
  workspace: workspaceStudy,
  fk: fkStudy,
  ik: ikStudy,
  jacobian: velocityStudy,
}
export type FoundationId = keyof typeof models
export const isFoundation = (id: string): id is FoundationId => Object.hasOwn(models, id)
