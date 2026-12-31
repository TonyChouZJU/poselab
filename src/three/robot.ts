import * as T from 'three'
import { V, cyan, solid, flat, group, box, cyl, ring, surface, axes, type Mark } from './geometry'
import { forward, origin, rx, ry, rz, chain, tr } from '../experiments/spatial'

const pi = Math.PI

export function buildArm(parent: T.Group) {
  const ivory = solid(0xdce4ef, 0.31, 0.29),
    dull = solid(0x868fa0, 0.54, 0.38)
  const alloy = solid(0x9fabc4, 0.78, 0.26),
    graphite = solid(0x202736, 0.53, 0.32)
  const black = solid(0x0d121a, 0.28, 0.42),
    enamel = solid(0x048bba, 0.4, 0.26)
  const light = flat(0x30e3ff)
  const joints = Array.from({ length: 6 }, () => group(parent))
  const [base, upper, lower, wrist, hand, tool] = joints

  // Turned housings are specified as radius/height cross sections.
  function lathe(p: T.Group, mat: T.Material, profile: number[][]) {
    const shape = new T.LatheGeometry(
      profile.map(([r, z]) => new T.Vector2(r, z)),
      72,
    )
    const m = surface(p, shape, mat)
    m.rotation.x = pi / 2
  }
  function bolts(p: T.Group, r: number, z: number, n: number, size: number) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * pi) / n + pi / n
      const pad = group(p, V(Math.cos(a) * r, Math.sin(a) * r, z))
      cyl(pad, black, size, 1, 0, size, 16)
      cyl(pad, alloy, size * 0.74, 1.8, 0.6, size * 0.74, 6)
      cyl(pad, graphite, size * 0.38, 0.3, 1.6, size * 0.38, 6)
    }
  }
  function motor(p: T.Group, r: number, half: number) {
    const axis = group(p)
    axis.rotation.x = pi / 2
    cyl(axis, graphite, r, 2 * half, 0)
    for (const facing of [0, pi]) {
      const g = group(axis)
      g.rotation.x = facing
      cyl(g, alloy, r * 0.985, 3, half)
      cyl(g, black, r * 0.92, 4, half + 3)
      cyl(g, graphite, r * 0.86, 6, half + 6, r * 0.8)
      cyl(g, enamel, r * 0.72, 2, half + 9)
      cyl(g, light, r * 0.666, 2.5, half + 10)
      cyl(g, black, r * 0.595, 3, half + 11)
      cyl(g, alloy, r * 0.525, 2, half + 12, r * 0.49)
      cyl(g, graphite, r * 0.465, 2, half + 13)
      cyl(g, black, r * 0.31, 1, half + 14)
      cyl(g, dull, r * 0.265, 1, half + 14.6)
      bolts(g, r * 0.8, half + 8, 8, r * 0.052)
    }
  }
  // Revolving mounting flange and bolted pedestal.
  lathe(parent, graphite, [
    [0, 0],
    [106, 0],
    [109, 3],
    [109, 13],
    [106, 17],
    [0, 17],
  ])
  cyl(parent, alloy, 105, 6, 20, 102)
  cyl(parent, black, 88, 9, 26)
  bolts(parent, 95, 23, 12, 5)
  lathe(parent, ivory, [
    [0, 28],
    [87, 28],
    [89, 31],
    [88, 39],
    [78, 69],
    [75, 72],
    [0, 72],
  ])
  cyl(parent, black, 76, 12, 77)
  cyl(parent, enamel, 77, 7, 76)
  cyl(parent, light, 77.5, 3, 78)
  cyl(base, alloy, 75, 5, 85)
  lathe(base, ivory, [
    [0, 87],
    [74, 87],
    [76, 91],
    [76, 104],
    [72, 124],
    [64, 145],
    [62, 174],
    [0, 175],
  ])
  cyl(base, graphite, 76.3, 2, 103)
  box(base, ivory, 125, 134, 142, V(0, 0, 160), 41)
  // Shoulder and tapered upper arm.
  motor(upper, 58, 66)
  lathe(upper, ivory, [
    [0, 8],
    [56, 8],
    [59, 32],
    [56, 63],
    [49, 90],
    [45, 119],
    [40, 261],
    [43, 287],
    [50, 313],
    [52, 330],
    [52, 350],
    [0, 350],
  ])
  cyl(upper, dull, 48, 6, 101, 47)
  cyl(upper, black, 47.1, 2, 105)
  box(upper, graphite, 24, 7, 116, V(0, -42, 179), 3).rotation.x = -0.036
  box(upper, alloy, 19, 3, 107, V(0, -46, 179), 1.3).rotation.x = -0.036
  for (let i = 0; i < 5; i++) box(upper, black, 12, 2, 3, V(0, -49 + i * 0.24, 145 + i * 7), 1)
  // Elbow casing and forearm with a recessed service rail.
  box(upper, ivory, 108, 122, 112, V(0, 0, 350), 38)
  motor(lower, 52, 60)
  lathe(lower, ivory, [
    [0, 12],
    [43, 12],
    [49, 35],
    [49, 54],
    [44, 73],
    [40, 108],
    [37, 225],
    [38, 238],
    [0, 238],
  ])
  cyl(lower, alloy, 41.7, 3, 100)
  cyl(lower, graphite, 38.7, 12, 238)
  cyl(lower, light, 39, 3, 238)
  cyl(lower, alloy, 39, 5, 244)
  for (const i of [0, 1, 2, 3]) box(lower, graphite, 15, 3, 3.5, V(0, -39, 178 + i * 8), 1)
  lathe(wrist, ivory, [
    [0, 2],
    [38, 2],
    [40, 5],
    [39, 21],
    [36, 52],
    [39, 83],
    [41, 97],
    [0, 103],
  ])
  box(wrist, ivory, 87, 98, 89, V(0, 0, 115), 30)
  motor(hand, 41, 49)
  cyl(hand, ivory, 34, 36, 47)
  cyl(hand, graphite, 35, 9, 66)
  cyl(hand, light, 35.3, 2.5, 69)
  cyl(hand, alloy, 33, 5, 74)
  cyl(tool, black, 32, 9, 5)
  cyl(tool, alloy, 34, 6, 12)
  cyl(tool, graphite, 30, 15, 21)
  box(tool, graphite, 101, 52, 33, V(0, 0, 43), 8)
  box(tool, alloy, 94, 54, 12, V(0, 0, 49), 4)
  box(tool, black, 83, 43, 10, V(0, 0, 63), 3)
  for (const dir of [-1, 1]) {
    const finger = group(tool)
    finger.rotation.z = dir === 1 ? 0 : pi
    box(finger, alloy, 26, 36, 25, V(34, 0, 73), 3)
    box(finger, graphite, 16, 28, 47, V(41, 0, 101), 3).rotation.y = -0.14
    box(finger, black, 17, 24, 29, V(36, 0, 132), 2)
    box(finger, dull, 6, 23, 29, V(27, 0, 132), 1)
    for (let i = 0; i < 6; i++) box(finger, black, 3, 21, 1.8, V(24, 0, 120 + i * 4.5), 0.6)
  }

  // Ground contact and the base rotation scale.
  for (let i = 0; i < 20; i++) ring(parent, 116 + i * 5, 0.2, 0x01040a, 116 + i * 5, 0.065)
  ring(parent, 153, 1, cyan, 1.5, 0.46)
  ring(parent, 161, 1, cyan, 1, 0.2)
  for (let i = 0; i < 60; i++) {
    const tick = group(parent)
    tick.rotation.z = (i * pi) / 30
    box(tick, flat(cyan, i % 5 ? 0.38 : 0.8), i % 5 ? 1.3 : 2.4, i % 5 ? 5 : 12, 0.5, V(0, 148, 1), 0)
  }
  const tcp = group(parent)
  const active = group(parent)
  ring(active, 94, 0, cyan, 2.5)
  ring(active, 94, 0, cyan, 94, 0.08)
  cyl(active, flat(cyan), 1.8, 225, 0)
  cyl(active, flat(cyan), 6, 16, 120, 0)
  const xyz: Mark[] = []
  axes(tcp, new T.Matrix4(), 124, xyz)
  return (q: number[], showAxes: boolean, labels: boolean, focus: number) => {
    const { frames, tool: tcpFrame } = forward(q)
    const poses = joints.map((_, i) => chain(frames[i], (i === 0 || i === 3 || i === 5 ? rz : ry)(q[i])))
    joints.forEach((joint, i) => {
      poses[i].decompose(joint.position, joint.quaternion, joint.scale)
    })
    tcpFrame.decompose(tcp.position, tcp.quaternion, tcp.scale)
    tcp.visible = showAxes
    active.visible = focus >= 0 && showAxes
    if (active.visible) {
      const local = [1, 2, 4].includes(focus) ? rx(-90) : new T.Matrix4()
      if (focus === 0) local.setPosition(0, 0, 77)
      chain(poses[focus], local).decompose(active.position, active.quaternion, active.scale)
    }
    const marks: Mark[] = showAxes
      ? xyz.map((m) => ({ ...m, at: m.at.clone().applyMatrix4(tcpFrame) }))
      : []
    if (labels) {
      const attach = [
        tr(-31, -73, 77),
        tr(0, -80, 0),
        tr(0, -75, 0),
        tr(0, -38, 0),
        tr(0, -64, 0),
        tr(0, -35, 0),
      ]
      const offset = [
        [-107, 27],
        [-96, -28],
        [-75, -37],
        [26, -63],
        [85, -18],
        [101, 4],
      ]
      poses.forEach((pose, i) =>
        marks.push({
          at: origin(chain(pose, attach[i])),
          text: 'J' + (i + 1),
          dx: offset[i][0],
          dy: offset[i][1],
        }),
      )
    }
    return marks
  }
}
