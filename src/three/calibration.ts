import type { Capture, Mode } from '../experiments/handeye/solve'
export type Sequence = { mode: Mode; frame: Capture; samples: Capture[] }
import * as T from 'three'
import { chain, checker, corner, handEye, origin } from '../experiments/spatial'
import {
  V,
  amber,
  cyan,
  axes,
  group,
  flat,
  solid,
  surface,
  box,
  cyl,
  line,
  ball,
  tube,
  type Mark,
} from './geometry'

export const captureModes = ['采集 i', '采集 j', '双帧重建', 'AX 与 XB']
export function calibrationScene(
  parent: T.Group,
  q: number[],
  mode: number,
  showAxes: boolean,
  labels: boolean,
  sequence?: Sequence,
) {
  const p = handEye(q)
  const marks: Mark[] = []
  const bounds: T.Vector3[] = []
  const white = solid(0xd9e1ec),
    dark = solid(0x233043),
    steel = solid(0x577089)
  const boardColor = 0xcbd6ed
  const mark = (at: T.Vector3, text: string, color: number, dx: number, dy: number) => {
    if (labels) marks.push({ at, text, color, dx, dy })
  }
  function frame(m: T.Matrix4, length: number) {
    if (showAxes) axes(parent, m, length, marks, '', false)
  }
  // Decorative links terminate at the specified flange. They do not define G.
  function arm(G: T.Matrix4, color: number) {
    cyl(parent, dark, 73, 14, 7)
    cyl(parent, white, 63, 73, 50, 47)
    cyl(parent, flat(color), 51, 5, 76)
    const shoulder = V(0, 0, 98)
    const wrist = V(0, 0, -47).applyMatrix4(G)
    const d = wrist.clone().sub(shoulder)
    const up = V(0, 0, 1)
      .addScaledVector(d, -d.z / d.lengthSq())
      .normalize()
    const side = V(-d.y, d.x, 0).normalize()
    const external = sequence?.mode === 'fixed'
    const reach = sequence ? (external ? 275 : 365) : 290
    const elbow = shoulder
      .clone()
      .lerp(wrist, 0.5)
      .addScaledVector(external ? side : up, Math.sqrt(Math.max(0, reach ** 2 - d.lengthSq() / 4)))
    bounds.push(elbow.clone().add(V(0, 0, 44)), wrist)
    for (const [a, b, r] of [
      [shoulder, elbow, 36],
      [elbow, wrist, 28],
    ] as const) {
      tube(parent, a, b, r, white)
      tube(
        parent,
        a.clone().addScaledVector(side, -r * 0.91),
        b.clone().addScaledVector(side, -r * 0.91),
        5,
        steel,
      )
    }
    for (const [pt, r] of [
      [shoulder, 48],
      [elbow, 43],
      [wrist, 31],
    ] as const) {
      const hub = group(parent, pt)
      hub.quaternion.setFromUnitVectors(V(0, 0, 1), side.clone().negate())
      cyl(hub, white, r, r * 1.7, 0)
      cyl(hub, dark, r * 0.82, 10, r * 0.89)
      cyl(hub, steel, r * 0.59, 6, r * 1.04)
      cyl(hub, flat(color), r * 0.42, 3, r * 1.13)
    }
    const flange = group(parent)
    flange.applyMatrix4(G)
    cyl(flange, steel, 24, 22, -20)
    cyl(flange, dark, 30, 10, -5)
    frame(new T.Matrix4(), 88)
    mark(V(), '基座', boardColor, -70, 22)
  }
  const { cols, rows, size } = checker
  const corners = [corner(0, 0), corner(cols, 0), corner(cols, rows), corner(0, rows)]
  function board() {
    const target = sequence?.frame.board ?? p.target
    const g = group(parent)
    g.applyMatrix4(target)
    // The printed face is z=0 in board coordinates. Recess the backing to avoid z-fighting.
    box(g, steel, cols * size + 16, rows * size + 16, 15.5, V(0, 0, sequence ? 8.25 : -8.25))
    const tile = new T.PlaneGeometry(size, size)
    const chalk = flat(0xe1e8f2),
      ink = flat(0x273243)
    for (let u = 0; u < cols; u++)
      for (let v = 0; v < rows; v++)
        surface(g, tile, (u + v + (sequence ? 1 : 0)) % 2 ? ink : chalk, corner(u + 0.5, v + 0.5))
    frame(target, 52)
    mark(
      corner(cols, sequence ? rows : 0).applyMatrix4(target),
      sequence?.mode === 'fixed' ? '随动板' : '固定板',
      sequence ? amber : boardColor,
      62,
      27,
    )
  }
  if (sequence) {
    const fixed = sequence.mode === 'fixed'
    const { G0: G, board: D, camera: C } = sequence.frame
    arm(G, fixed ? amber : cyan)
    board()
    const wrist = origin(G),
      eye = origin(C)
    frame(C, 65)
    frame(G, 52)
    mark(eye, fixed ? '固定相机' : '腕部相机', cyan, -78, fixed ? -10 : 54)
    mark(wrist, '手腕', 0xecf1ff, -74, fixed ? 20 : -42)
    const camera = group(parent)
    camera.applyMatrix4(C)
    box(camera, solid(0x159bbb), 82, 54, 44, V(0, 0, -46), 6)
    cyl(camera, dark, 23, 26, -13)
    cyl(camera, flat(cyan), 17, 2, 0)
    cyl(camera, steel, 12, 2, 1)
    const body = V(0, 0, -48).applyMatrix4(C)
    if (fixed) {
      const pole = V(235, 225, body.z)
      tube(parent, V(235, 225, 0), pole, 12, steel)
      tube(parent, pole, body, 10, steel)
      box(parent, dark, 70, 70, 14, V(235, 225, 7))
      tube(parent, wrist, origin(D), 15, steel)
      bounds.push(pole)
    } else tube(parent, wrist, body, 9, steel)
    bounds.push(V(-50, 0, 0), body.add(V(0, 0, 34)), eye)
    const pts = corners.map((c) => c.clone().applyMatrix4(D))
    pts.forEach((v, k) => {
      line(parent, eye, v, cyan, 0, 0.75)
      surface(parent, new T.BufferGeometry().setFromPoints([eye, v, pts[(k + 1) % 4]]), flat(cyan, 0.07))
    })
    bounds.push(...pts)
    for (const shot of sequence.samples) {
      const m = fixed ? shot.board : shot.camera
      const col = fixed ? amber : cyan
      const pos = origin(m)
      bounds.push(pos)
      if (shot === sequence.frame) continue
      ball(parent, pos, 5, col)
      line(parent, pos, V(0, 0, fixed ? -32 : 32).applyMatrix4(m), col, 0, 0.75)
    }
    return { marks, bounds }
  }
  function capture(i: boolean) {
    const [G, C, color, k] = i ? ([p.Gi, p.Ci, cyan, 'i'] as const) : ([p.Gj, p.Cj, amber, 'j'] as const)
    const mount = group(parent)
    mount.applyMatrix4(G)
    if (!i && mode === 2) {
      cyl(mount, flat(amber, 0.36), 25, 30, -15)
      line(parent, origin(p.Gi), origin(p.Gj), 0x95b3c8, 5, 0.55)
    }
    box(mount, steel, 90, 18, 10, V(35, 0, 4), 2)
    const g = group(parent)
    g.applyMatrix4(C)
    box(g, solid(color), 65, 44, 26, V(0, 0, -26), 6)
    cyl(g, dark, 17, 14, -7)
    cyl(g, flat(color), 13, 2, 0)
    cyl(g, steel, 10, 2, 1)
    frame(C, 56)
    if (mode < 2) {
      frame(G, 50)
      mark(origin(G), '手腕 ' + k, color, -37, -75)
    }
    mark(origin(C), '相机 ' + k, color, i ? -86 : 82, mode < 2 ? 47 : -34)
    const observed = mode < 2 ? p.target : i ? p.boardI : p.boardJ
    const center = mode < 2 ? origin(C) : origin(chain(G, p.X))
    // Estimated board corners and rays share the same *estimated* camera center.
    if (mode === 2) {
      line(parent, origin(C), center, color, 4)
      ball(parent, center, 4, color)
    }
    const pts = corners.map((c) => c.clone().applyMatrix4(observed))
    bounds.push(...pts, center)
    pts.forEach((pt, n) => {
      line(parent, center, pt, color, mode < 2 ? 0 : 6, 0.68)
      const geo = new T.BufferGeometry().setFromPoints([center, pt, pts[(n + 1) % 4]])
      surface(parent, geo, flat(color, mode < 2 ? 0.085 : 0.028))
      if (mode === 2) {
        const mat = flat(color, 0.9)
        mat.depthTest = false
        tube(parent, pt, pts[(n + 1) % 4], 2, mat).renderOrder = 3
      }
    })
    if (mode === 2) {
      const c = origin(observed)
      frame(observed, 38)
      mark(c, '板 ' + k, color, i ? -94 : 94, i ? 42 : -62)
      ball(parent, c, 5, color)
    }
  }
  if (mode !== 3) {
    board()
    bounds.push(V(-55, 0, 0), V(0, 0, 470))
    arm(mode === 1 ? p.Gj : p.Gi, mode === 1 ? amber : cyan)
    if (mode !== 1) capture(true)
    if (mode !== 0) capture(false)
    if (mode === 2) line(parent, origin(p.boardI), origin(p.boardJ), 0xffffff, 3)
  } else {
    // Display both predictions of C_i *in wrist j*, with no world transform.
    frame(new T.Matrix4(), 80)
    bounds.push(V())
    mark(V(), '手腕 j', boardColor, 66, 36)
    for (const [m, color, name, sign] of [
      [p.left, cyan, 'AX', -1],
      [p.right, amber, 'XB', 1],
    ] as const) {
      const g = group(parent)
      g.applyMatrix4(m)
      const body = new T.BoxGeometry(62, 42, 36)
      surface(g, body, flat(color, 0.2), V(0, 0, -18))
      const edges = new T.LineSegments(new T.EdgesGeometry(body), new T.LineBasicMaterial({ color }))
      edges.position.z = -18
      g.add(edges)
      const pts = [V(-47, -35, 62), V(47, -35, 62), V(47, 35, 62), V(-47, 35, 62)]
      bounds.push(...[...pts, ...pts.map((v) => V(v.x, v.y, -36))].map((v) => v.clone().applyMatrix4(m)))
      pts.forEach((pt, i) => {
        line(g, V(), pt, color)
        line(g, pt, pts[(i + 1) % 4], color)
      })
      ball(g, V(), 4, color)
      frame(m, 60)
      mark(origin(m), name, color, sign * 86, sign * 60)
      line(parent, V(), origin(m), color, 5)
    }
    line(parent, origin(p.left), origin(p.right), 0xffffff, 3)
  }
  return { marks, bounds }
}
