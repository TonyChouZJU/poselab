import { Matrix, SingularValueDecomposition as SVD, determinant } from 'ml-matrix'
import { Matrix4, Quaternion, Vector3 } from 'three'
import { chain, deg, origin, rows } from '../spatial'
import data from './observations.json'

export const profileNames = {
  wide: '多轴大角度',
  narrow: '小幅倾斜',
  single: '单轴旋转',
  slide: '纯平移',
}
export type Profile = keyof typeof profileNames
export type Mode = 'wrist' | 'fixed'
export type Settings = {
  mode: Mode
  profile: Profile
  n: number
  pixel: number
  robot: number
  corners: number
}
export const defaults: Settings = {
  mode: 'wrist',
  profile: 'wide',
  n: 12,
  pixel: 2,
  robot: 1,
  corners: 0,
}
export const { robot, pixels, version, trials, K } = data
export const stats = (mode: Mode) => data[mode]
export const inv = (a: Matrix4) => a.clone().invert()
const vec = (v: number[]) => new Vector3().fromArray(v)
const rotation = (v: Vector3) => new Matrix4().makeRotationAxis(v.clone().normalize(), v.length())
export function pose(v: number[]) {
  return rotation(vec(v)).setPosition(vec(v.slice(3)))
}
function log(m: Matrix4) {
  const q = new Quaternion().setFromRotationMatrix(m).normalize()
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w)
  const v = new Vector3(q.x, q.y, q.z)
  return v.setLength(2 * Math.atan2(v.length(), q.w))
}
export function errors(estimated: Matrix4, truth: Matrix4) {
  const delta = chain(inv(truth), estimated)
  return { mm: origin(delta).length(), deg: log(delta).length() / deg }
}

export function project(H: Matrix4) {
  const xy: number[] = []
  for (let y = -2; y <= 2; y++)
    for (let x = -3; x <= 3; x++) {
      const v = new Vector3(28 * x, 28 * y, 0).applyMatrix4(H)
      xy.push((K[0][0] * v.x) / v.z + K[0][2], (K[1][1] * v.y) / v.z + K[1][2])
    }
  return xy
}

function sample(G: Matrix4, H: Matrix4, mode: Mode) {
  return { F: mode === 'wrist' ? G : inv(G), H }
}
type Pair = ReturnType<typeof sample>
export function frames(s: Settings) {
  const { mode, n, profile, pixel, robot: level, corners } = s
  const X = pose(data[mode].X),
    Y = pose(data[mode].Y)
  function wrist(board: Matrix4) {
    return mode === 'wrist' ? chain(Y, inv(board), inv(X)) : chain(X, board, inv(Y))
  }
  const measured = data.profiles[profile].slice(0, n).map((row, i) => {
    const H0 = pose(row.H),
      G0 = wrist(H0)
    const z = data.noise[i],
      [pos, angle] = robot[level]
    const G = chain(G0, rotation(vec(z.slice(73)).multiplyScalar(angle * deg)))
    G.setPosition(origin(G0).addScaledVector(vec(z.slice(70)), pos))
    const result = row.estimates[corners * pixels.length + pixel],
      H = pose(result)
    const ideal = project(H0),
      detected = [row.sub, row.coarse, ideal][corners]
    const uv = detected.map((x, j) => x + pixels[pixel] * z[j])
    const reprojected = project(H)
    const camera = mode === 'wrist' ? chain(G0, X) : X
    const board = mode === 'wrist' ? Y : chain(G0, Y)
    return {
      G,
      G0,
      board,
      camera,
      nominal: sample(G0, H0, mode),
      ...sample(G, H, mode),
      uv,
      ideal,
      reprojected,
      coarse: row.coarse,
      sub: row.sub,
      rms: result[6],
      pnpError: errors(H, H0),
    }
  })
  const held = data.held.map((v) => {
    const H = pose(v)
    return sample(wrist(H), H, mode)
  })
  return { X, Y, measured, held }
}
export type Capture = ReturnType<typeof frames>['measured'][number]

// All i<j pairs. The first three columns of D are R_A - I, in the same
// convention as OpenCV's calibrateHandEyePark.
function relative(pairs: Pair[]) {
  const D: number[][] = [],
    moves: { A: Matrix4; B: Matrix4 }[] = []
  for (let j = 1; j < pairs.length; j++) {
    const back = inv(pairs[j].F)
    for (let i = 0; i < j; i++) {
      const A = chain(back, pairs[i].F),
        B = chain(pairs[j].H, inv(pairs[i].H))
      const r = rows(A, 3)
      for (let k = 0; k < 3; k++) r[k][k] -= 1
      D.push(...r)
      moves.push({ A, B })
    }
  }
  return { D: new Matrix(D), moves }
}

export function park(samples: Pair[]) {
  const { moves, D } = relative(samples)
  const C = Matrix.zeros(3, 3)
  for (const { A, B } of moves) {
    const a = log(A),
      b = log(B)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) C.set(i, j, C.get(i, j) + a.getComponent(i) * b.getComponent(j))
  }
  const svd = new SVD(C)
  const U = svd.leftSingularVectors,
    Vt = svd.rightSingularVectors.transpose()
  // Kabsch correction keeps the estimate in SO(3) even for noisy inputs.
  const correction = Matrix.diag([1, 1, Math.sign(determinant(U.mmul(Vt)))])
  const R = U.mmul(correction).mmul(Vt)
  const X = new Matrix4()
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) X.elements[4 * j + i] = R.get(i, j)
  const b = moves.flatMap(({ A, B }) => origin(B).applyMatrix4(X).sub(origin(A)).toArray())
  const t = new SVD(D).solve(Matrix.columnVector(b))
  return X.setPosition(vec(t.to1DArray()))
}

function spread(pairs: Pair[], X: Matrix4) {
  const positions = pairs.map(({ F, H }) => origin(chain(F, X, H)))
  const mean = positions.reduce((a, b) => a.add(b), new Vector3()).multiplyScalar(1 / positions.length)
  return Math.sqrt(positions.reduce((s, v) => s + v.distanceToSquared(mean), 0) / positions.length)
}

export function solve(s: Settings) {
  const batch = frames(s)
  const { measured, held, X } = batch
  // Test the intended motions, not the spurious directions added by encoder jitter.
  const singular = new SVD(relative(measured.map((f) => f.nominal)).D).diagonal
  const rank = singular.filter((d) => d > 1e-7).length
  const estimate = rank === 3 ? park(measured) : null
  const rms = Math.sqrt(measured.reduce((acc, v) => acc + v.rms ** 2, 0) / s.n)
  return {
    ...batch,
    rank,
    singular,
    rms,
    estimate,
    quality: estimate && {
      ...errors(estimate, X),
      train: spread(measured, estimate),
      held: spread(held, estimate),
    },
  }
}
export type Result = ReturnType<typeof solve>
