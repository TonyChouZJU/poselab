import * as T from 'three'
import type { SpatialId as Id } from '../curriculum'
import {
  V,
  amber,
  cyan,
  red,
  green,
  solid,
  flat,
  surface,
  group,
  box,
  cyl,
  line,
  ball,
  tube,
  ring,
  axes,
  cloud,
  type Mark,
} from './geometry'
import {
  euler,
  tr,
  rx,
  rz,
  chain,
  planar,
  inverse,
  pinhole,
  depth,
  unproject,
  handEye,
  grasp,
  constraints,
  deg,
} from '../experiments/spatial'

export function drawLesson(parent: T.Group, id: Id, q: number[], showAxes: boolean, labels: boolean) {
  const marks: Mark[] = []
  const white = solid(0xdce5f1),
    graphite = solid(0x222938),
    turquoise = solid(0x14aecd)
  const world = new T.Matrix4()
  const frame = (m: T.Matrix4, len: number, name = '', letters = true) => {
    if (showAxes) axes(parent, m, len, marks, labels ? name : '', labels && letters)
  }
  const mark = (at: T.Vector3, text: string, color = cyan, dx = 40, dy = -36) => {
    if (labels) marks.push({ at, text, color, dx, dy })
  }
  const camera = (m: T.Matrix4, color: number, s = 1) => {
    const g = group(parent)
    g.applyMatrix4(m)
    g.scale.setScalar(s)
    box(g, solid(color), 74, 48, 42, V(0, 0, -42), 8)
    cyl(g, graphite, 20, 22, -12)
    cyl(g, flat(color), 16, 3, -1)
    cyl(g, graphite, 13, 2, 1)
    cyl(g, turquoise, 9, 1, 3)
    return g
  }
  if (id === 'rotation' || id === 'transform' || id === 'pose') {
    const rot = id === 'rotation'
    const m = rot ? euler(q) : chain(tr(q[0], q[1], q[2]), euler(q.slice(3)))
    const g = group(parent)
    g.applyMatrix4(m)
    if (rot) {
      for (let i = 0; i < 3; i++) {
        line(parent, V(), V().setComponent(i, 230), 0xceddfc, 8, 0.8)
        const disc = group(parent)
        disc.rotation.set(i === 1 ? Math.PI / 2 : 0, i === 2 ? Math.PI / 2 : 0, 0)
        ring(disc, 182, 0, 0x8ea8d8, 1, 0.65)
      }
      surface(parent, new T.SphereGeometry(182, 48, 24), flat(0x6fa1ff, 0.045))
    } else {
      frame(world, 130, 'W', false)
      line(parent, V(), g.position, cyan, 6)
      const p = id === 'pose' ? V(100, 70, 55) : V(80, 50, 40)
      line(g, V(), p, amber, 4)
      ball(g, p, 7, amber)
      mark(p.applyMatrix4(m), 'P', amber)
    }
    const obj = id === 'pose'
    const cube = box(
      g,
      obj ? turquoise : flat(cyan, 0.12),
      obj ? 200 : 110,
      obj ? 140 : 110,
      obj ? 110 : 110,
      V(),
      5,
    )
    const edges = new T.EdgesGeometry(cube.geometry, 10)
    g.add(new T.LineSegments(edges, new T.LineBasicMaterial({ color: cyan })))
    if (obj) {
      box(g, graphite, 160, 92, 6, V(0, 0, 56), 3)
      for (let i = 0; i < 4; i++) box(g, white, 8, 65, 3, V(-54 + 17 * i, 0, 60))
      box(g, flat(amber), 22, 22, 3, V(53, 18, 60))
    }
    frame(m, rot ? 190 : 150, rot ? '' : 'B')
  } else if (id === 'workspace' || id === 'ik' || id === 'jacobian') {
    const ik = id === 'ik',
      jac = id === 'jacobian'
    const lengths = ik ? [300, 220] : jac ? [210, 170, 120] : q.slice(2)
    const { points, tip, jac: J } = ik ? inverse(q) : planar(q.slice(0, lengths.length), lengths)
    const outer = lengths.reduce((a, b) => a + b),
      inner = jac ? 0 : Math.abs(lengths[0] - lengths[1])
    ring(parent, outer, 1, cyan, outer - inner, 0.07)
    ring(parent, outer, 2, cyan, 2, 0.58)
    if (inner) ring(parent, inner, 2, cyan, 2, 0.65)
    const lifted = (v: T.Vector3, z: number) => v.clone().add(V(0, 0, z))
    points.forEach((p, i) => {
      const j = group(parent, p)
      cyl(j, graphite, i ? 32 : 54, 55 + 20 * i, 28 + 10 * i)
      cyl(j, white, i ? 28 : 47, 8, 57 + 20 * i)
      cyl(j, flat(cyan), i ? 22 : 38, 3, 62 + 20 * i)
      cyl(j, graphite, i ? 17 : 32, 4, 65 + 20 * i)
      if (i > 0) {
        const a = points[i - 1]
        const offset = 25 + i * 20
        const part = group(parent, a.clone().lerp(p, 0.5))
        part.rotation.z = Math.atan2(p.y - a.y, p.x - a.x)
        box(part, i === 2 ? turquoise : white, a.distanceTo(p), 49, 22, V(0, 0, offset), 9)
        box(part, graphite, a.distanceTo(p) * 0.55, 13, 3, V(0, 0, offset + 11), 2)
      }
      mark(lifted(p, 66 + i * 20), i === points.length - 1 ? 'TCP' : 'J' + (i + 1), cyan, -45, -40)
    })
    frame(world, 160, '', false)
    if (ik) {
      const target = V(q[0], q[1], 0)
      ball(parent, target, 14, amber)
      const marker = group(parent, target)
      ring(marker, 36, 3, amber, 4)
      line(parent, target, lifted(tip, 103), amber, 6)
      mark(target, '目标', amber, 60, 35)
    }
    if (jac) {
      // Ellipse = image of the joint velocity ball under J, using a PSD square root.
      const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0)
      const a = dot(J[0], J[0]),
        b = dot(J[0], J[1]),
        c = dot(J[1], J[1])
      const h = Math.hypot(a - c, 2 * b)
      const major = Math.sqrt((a + c + h) / 2),
        minor = Math.sqrt(Math.max(0, (a + c - h) / 2))
      const ellipse = group(parent, lifted(tip, 145))
      ellipse.rotation.z = Math.atan2(2 * b, a - c) / 2
      ellipse.scale.set(major * 0.35, Math.max(1, minor * 0.35), 1)
      ring(ellipse, 1, 0, amber, 0.04)
      ring(ellipse, 0.96, 0, amber, 0.96, 0.22)
    }
  } else if (id === 'camera') {
    const { world: pt, extrinsic, camera: pc, inside } = pinhole(q)
    const m = chain(rx(-90), extrinsic.clone().invert())
    const g = camera(m, cyan)
    const point = pt.applyMatrix4(rx(-90))
    ball(parent, point, 12, amber)
    mark(point, 'P', amber)
    const [fx, fy, cx, cy] = q,
      z = 360
    const corners = [
      [0, 0],
      [640, 0],
      [640, 480],
      [0, 480],
    ].map(([u, v]) => V(((u - cx) * z) / fx, ((v - cy) * z) / fy, z))
    surface(
      g,
      new T.PlaneGeometry((640 * z) / fx, (480 * z) / fy),
      flat(cyan, 0.15),
      corners[0].clone().lerp(corners[2], 0.5),
    )
    corners.forEach((p, i) => {
      line(g, V(), p, cyan, 6)
      tube(g, p, corners[(i + 1) % 4], 1.5, flat(cyan))
    })
    frame(m, 120)
    const proj = pc.clone().multiplyScalar(z / pc.z)
    tube(g, V(), pc, 1.6, flat(amber))
    ball(g, proj, 8, inside ? green : red)
    mark(proj.applyMatrix4(m), '(u,v)', inside ? green : red)
  } else if (id === 'depth') {
    const [u, v, , f, step] = q
    const pts: number[] = [],
      colors: number[] = []
    const convert = (u: number, v: number) => unproject(u, v, depth(q, u, v), f).applyMatrix4(rx(-90))
    for (let x = 0; x < 640; x += step)
      for (let y = 0; y < 480; y += step) {
        const p = convert(x, y)
        pts.push(...p.toArray())
        const c = new T.Color(p.y <= q[2] ? cyan : p.y < q[2] + 250 ? amber : 0x40547b)
        c.multiplyScalar(0.65 + (0.4 * y) / 480)
        colors.push(...c.toArray())
      }
    cloud(parent, pts, colors, 4)
    const p = convert(u, v)
    ball(parent, p, 13, red)
    tube(parent, V(), p, 1.2, flat(red))
    mark(p, 'P', red)
    frame(rx(-90), 150)
  } else if (id === 'calibration') {
    const { left, right } = handEye(q)
    for (const [m, color, name] of [
      [left, cyan, 'AX'],
      [right, amber, 'XB'],
    ] as const) {
      const g = camera(m, color, 0.85)
      frame(m, 63, '', false)
      for (let i = 0; i < 4; i++) {
        const a = V(i % 2 ? 34 : -34, i > 1 ? 25 : -25, 60)
        line(g, V(), a, color)
        line(g, a, V(i % 2 ? -34 : 34, a.y, 60), color)
        line(g, a, V(a.x, -a.y, 60), color)
      }
      mark(g.position, name, color, color === cyan ? -68 : 68, color === cyan ? -42 : 42)
      line(parent, V(), g.position, color, 5)
    }
    frame(world, 70)
  } else if (id === 'grasp') {
    const [angle, , width, s] = q
    const { spread, cone, score } = grasp(q)
    box(parent, turquoise, 80, 140, 75, V(0, 0, 37.5), 3)
    const g = group(parent, V(0, s, 0))
    g.rotation.z = angle * deg
    const gap = Math.min(spread, width)
    box(g, graphite, gap + 39, 33, 22, V(0, 0, 119), 5)
    cyl(g, white, 19, 24, 141)
    for (const sign of [-1, 1]) {
      const end = V(40 * sign, s + 40 * sign * Math.tan(angle * deg), 38)
      box(g, white, 13, 20, 81, V(sign * (gap / 2 + 7), 0, 78), 3)
      box(g, graphite, 9, 18, 22, V(sign * (gap / 2 + 4), 0, 42), 2)
      ball(parent, end, 4, score > 0 ? green : red)
      const force = group(parent, end)
      force.rotation.y = (-sign * Math.PI) / 2
      const coneMesh = cyl(force, flat(amber, 0.37), 0, 42, 21, 42 * Math.tan(cone * deg))
      coneMesh.material.depthTest = false
      coneMesh.renderOrder = 3
      mark(end, sign > 0 ? 'B' : 'A', amber, sign * 40, -30)
    }
    frame(rz(angle).setPosition(0, s, 155), 48)
  } else {
    const { obstacle, point, camera: eye, sight, clearance, reach } = constraints(q)
    ring(parent, 520, 1, cyan, 520, 0.055)
    ring(parent, 520, 2, cyan, 2, 0.6)
    const hazard = group(parent, obstacle)
    cyl(hazard, solid(0xe36249), q[4], 150, 75)
    cyl(hazard, graphite, q[4] - 5, 4, 150)
    ring(hazard, q[4] + 36, 3, red, 2, 0.8)
    const a = V(0, 0, 55),
      b = point.clone().add(a),
      c = eye.clone().add(a)
    camera(
      chain(
        tr(c.x, c.y, c.z),
        rz(Math.atan2(b.y - c.y, b.x - c.x) / deg),
        new T.Matrix4().makeRotationY(Math.PI / 2),
      ),
      cyan,
    )
    tube(parent, a, b, 4, flat(clearance > 0 ? green : red))
    line(parent, c, b, sight > 0 ? cyan : red, 15)
    cyl(parent, graphite, 47, 50, 25)
    cyl(parent, white, 37, 10, 55)
    const target = group(parent, point)
    cyl(target, solid(reach >= 0 ? cyan : red), 36, 56, 28)
    mark(a, '基座')
    mark(c, '相机')
    mark(b, '目标')
    mark(obstacle.clone().add(V(0, 0, 150)), '障碍', red)
    frame(world, 140, '', false)
  }
  return marks
}
