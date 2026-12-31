import { useState } from 'react'
import { Vector3 } from 'three'
import { euler, inverse, planar, pinhole, depth, unproject } from '../../experiments/spatial'
import { fmt } from '../../experiments/signals'
import {
  useLab,
  Figure,
  cyan,
  amber,
  mint,
  muted,
  red,
  label,
  arrow,
  line,
  dot,
  type Point,
} from './frame'

export function Transform() {
  const { id, values, change } = useLab()
  const rp = new Vector3(...(id === 'pose' ? [100, 70, 55] : [80, 50, 40])).applyMatrix4(
    euler(values.slice(3)),
  )
  const [x, y] = values
  const scale = Math.min(1.25, 140 / (Math.abs(x) + Math.abs(rp.x)), 86 / (Math.abs(y) + Math.abs(rp.y)))
  const o: Point = [200, 110],
    a: Point = [200 + scale * rp.x, 110 - scale * rp.y],
    b: Point = [a[0] + scale * x, a[1] - scale * y]
  const c: Point = [200 + scale * x, 110 - scale * y]
  const pair = (x: number, y: number) => '(' + fmt(x, 1) + ', ' + fmt(y, 1) + ')'
  return (
    <Figure
      title="点与方向 · 世界 XY 投影"
      height={220}
      params={[5, 0]}
      tools={<button onClick={() => change([0, 0, 0, ...values.slice(3)])}>平移归零</button>}
      caption={
        <>
          青色向量 Rp 为 {pair(rp.x, rp.y)}，橙色平移 t 为 {pair(x, y)}。沿箭头相加，白点落在{' '}
          <b>{pair(x + rp.x, y + rp.y)} mm</b>
          。平移后青色虚线与原向量同向等长。这里先做三维旋转，再取前两个分量。
        </>
      }
    >
      {line([42, 110], [360, 110], muted, true)}
      {line([200, 13], [200, 210], muted, true)}
      {label(371, 115, 'X')}
      {label(215, 20, 'Y')}
      {line(o, c, amber, true)}
      {line(c, b, cyan, true, 2)}
      {arrow(o, a)}
      {arrow(a, b, amber)}
      {dot(o, muted, 3)}
      {dot(b, 'white')}
      {label(48, 25, 'Rp', cyan)}
      {label(48, 49, 't', amber)}
      {label(355, 213, 'Rp + t')}
    </Figure>
  )
}
export function IK() {
  const { values, change } = useLab()
  const [x, y, k] = values,
    p = inverse(values),
    r = p.r
  const cos = (r * r - 300 ** 2 - 220 ** 2) / (2 * 300 * 220)
  const s = Math.min(0.406, 300 / Math.max(520, r))
  const o: Point = [58, 127],
    t: Point = [58 + s * r, 127]
  const projected: Point = [58 + s * Math.max(80, Math.min(520, r)), 127]
  const ex = 300 * Math.cos((p.q[0] * Math.PI) / 180 - Math.atan2(y, x))
  const ey = Math.sqrt(Math.max(0, 300 ** 2 - ex ** 2))
  return (
    <Figure
      title="把目标方向转到水平轴"
      height={254}
      params={[0, 1]}
      tools={
        <>
          {['肘角为正', '肘角为负'].map((name, i) => (
            <button key={name} aria-pressed={k === i} onClick={() => change([x, y, i])}>
              {name}
            </button>
          ))}
          <button onClick={() => change([520, 0, k])}>刚好伸直</button>
        </>
      }
      caption={
        <>
          基座到目标的距离 r = {fmt(r)} mm，余弦 c₂ = {fmt(cos, 3)}。
          {!p.ok
            ? '红点在可达区域外，青线只画最近的伸直或折叠姿态。'
            : Math.abs(cos) === 1
              ? '两种肘部构型重合。'
              : '两条折线关于基线对称，杆长和目标不变。青色对应当前解，θ₂ = ' + fmt(p.q[1], 1) + '°。'}
        </>
      }
    >
      {line([20, 127], [380, 127], muted, true)}
      {line([58 + 80 * s, 127], [58 + 520 * s, 127], mint, false, 5)}
      {[1 - k, k].map((i) => {
        const e: Point = [58 + s * ex, 127 + (i ? -1 : 1) * s * ey]
        const color = i === k ? cyan : amber
        if (!p.ok && i !== k) return null
        return (
          <g key={i}>
            {line(o, e, color, i !== k, 3)}
            {line(e, projected, color, i !== k, 3)}
            {dot(e, color)}
          </g>
        )
      })}
      {dot(o, 'white')}
      {dot(t, p.ok ? 'white' : red)}
      {label(58, 113, '基座')}
      {label(t[0], 153, '目标', p.ok ? '#fff' : red)}
      {label(333, 28, 'r = ' + fmt(r, 0) + ' mm')}
      {label(325, 237, '可达 80–520 mm', mint)}
    </Figure>
  )
}

export function Jacobian() {
  const { values, change } = useLab()
  const [i, pick] = useState(0)
  const p = planar(values, [210, 170, 120])
  const [vx, vy] = p.jac.map((row) => row[i])
  const o: Point = [200, 108]
  const v: Point = [200 + 0.18 * vx, 108 - 0.18 * vy]
  const r: Point = [200 + 0.18 * vy, 108 + 0.18 * vx]
  return (
    <Figure
      title={'拆开雅可比的第 ' + (i + 1) + ' 列'}
      height={218}
      params={[1, 2]}
      tools={
        <>
          {[0, 1, 2].map((n) => (
            <button key={n} aria-pressed={n === i} onClick={() => pick(n)}>
              J{n + 1}
            </button>
          ))}
          <button onClick={() => change([values[0], 0, 0])}>伸直机械臂</button>
        </>
      }
      caption={
        <>
          以所选关节为原点，橙色是指向末端的半径。将它逆时针转 90°，得到青色速度方向。仅让该关节以 1
          rad/s 转动，速度为{' '}
          <b>
            ({fmt(vx, 1)}, {fmt(vy, 1)}) mm/s
          </b>
          。
          {p.w < 1e-6
            ? '当前各列共线，无法瞬时沿杆运动。'
            : '伸直后切换 J1 至 J3，比较三支速度箭头的方向。'}
        </>
      }
    >
      {line([76, 108], [324, 108], muted, true)}
      {line([200, 6], [200, 210], muted, true)}
      <circle cx="200" cy="108" r={0.18 * Math.hypot(vx, vy)} fill="none" stroke="#39536a" />
      {arrow(o, r, amber)}
      {arrow(o, v, cyan)}
      {dot(o, 'white', 4)}
      {label(51, 35, '半径', amber)}
      {label(51, 58, '速度', cyan)}
      {label(346, 113, 'X')}
      {label(217, 17, 'Y')}
      {label(340, 196, p.w < 1e-6 ? '秩 1' : '秩 2', mint)}
    </Figure>
  )
}

export function Projection() {
  const { id, values, change } = useLab()
  const forward = id === 'camera'
  const p = forward ? pinhole(values) : null
  const u = p ? p.u : values[0],
    cx = forward ? values[2] : 320
  const f = forward ? values[0] : values[3]
  const v = p ? p.v : values[1]
  const point = p ? p.camera : unproject(u, v, depth(values, u, v), f)
  const z = point.z,
    x = point.x
  // Both axes in mm. Pixel scale is applied only after computing the dimensionless ratio.
  const plane = forward ? 360 : 250
  const scale = Math.min(
    302 / Math.max(z, plane),
    83 / Math.max(1, Math.abs(x), Math.abs((x * plane) / z)),
  )
  const o: Point = [45, 112],
    P: Point = [45 + z * scale, 112 - x * scale],
    Q: Point = [45 + plane * scale, 112 - ((x * plane) / z) * scale]
  return (
    <Figure
      title={forward ? '侧视光线 · 两个相似三角形' : '同一像素，沿视线改变深度'}
      height={224}
      params={forward ? [4, 0] : [0, 2]}
      tools={
        forward ? (
          <button onClick={() => change([f, values[1], cx, values[3], 0, 130])}>让点回到光轴</button>
        ) : undefined
      }
      caption={
        <>
          橙线是辅助像面，离光心 {plane} mm。青线的斜率在两处相等，
          <b>X / Z = {fmt(x / z, 3)} = (u − cₓ) / fₓ</b>。
          {forward
            ? '增大焦距只改变像素换算，水平像素 u = ' + fmt(u, 1) + ' px。'
            : '保持像素不变，增大深度会按比例放大 X，当前 X = ' + fmt(x, 1) + ' mm。'}{' '}
          这里画的是 XZ 截面。
        </>
      }
    >
      {line(o, [375, 112])}
      {label(380, 102, 'Z')}
      {line([45, 16], [45, 201], muted, true)}
      {label(25, 28, 'X')}
      {line([Q[0], 16], [Q[0], 206], amber, false, 2)}
      {line([P[0], 112], P, mint, false, 3)}
      {line(o, P, cyan, false, 2.5)}
      {dot(o, 'white', 4)}
      {dot(P, cyan, 6)}
      {dot(Q, amber, 4)}
      {label(25, 118, 'O')}
      {label(372, P[1] + 4, 'P', cyan)}
      {label(205, 219, 'Z = ' + fmt(z, 1) + ' mm · X = ' + fmt(x, 1) + ' mm')}
    </Figure>
  )
}
