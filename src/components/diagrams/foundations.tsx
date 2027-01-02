import { useState } from 'react'
import { deg, forward, origin, planar } from '../../experiments/spatial'
import { fmt } from '../../experiments/signals'
import { physics } from '../../experiments/physics'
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

export function Feedback() {
  const { values } = useLab()
  const [k, step] = useState(20)
  const [gain, limit, bias, drift] = values
  const positions = physics.feedback(values).chart.series[0][1]
  const x = positions[k],
    observed = x + bias,
    e = 100 - observed
  const raw = gain * e,
    u = Math.min(limit, Math.max(-limit, raw)),
    d = k >= 20 ? drift : 0
  const box = (x: number, y: number, title: string, value: string, color: string) => (
    <g>
      <rect
        x={x}
        y={y}
        width={108}
        height={59}
        rx={7}
        stroke={color}
        strokeOpacity={0.55}
        fill="#101d2c"
      />
      {label(x + 54, y + 21, title)}
      {label(x + 54, y + 44, value, color)}
    </g>
  )
  return (
    <Figure
      title="闭环信号 · 拆开一次更新"
      height={223}
      params={[0, 2]}
      tools={[0, 20, 40, 99].map((t) => (
        <button key={t} aria-pressed={k === t} onClick={() => step(t)}>
          {t * 50} ms
        </button>
      ))}
      caption={
        <>
          第 {k} 步从真实位置 <b>{fmt(x)} cm</b> 出发。控制器要求 {fmt(raw)} cm/s，
          {Math.abs(raw) > limit ? '触发限速' : '在限速内'}。加上漂移后运动 0.05 s，下一位置为{' '}
          <b>{fmt(positions[k + 1])} cm</b>。这里用页首即时、无随机噪声的模型。
        </>
      }
    >
      {box(6, 15, '目标 r', '100 cm', muted)}
      {arrow([114, 45], [145, 45])}
      {box(146, 15, '误差 e', fmt(e) + ' cm', cyan)}
      {arrow([254, 45], [285, 45])}
      {box(286, 15, '电机 v', fmt(u) + ' cm/s', raw === u ? cyan : amber)}
      {arrow([340, 74], [340, 146], amber)}
      {label(328, 114, '漂移 ' + fmt(d) + ' cm/s', amber, 'end')}
      {box(286, 147, '新位置', fmt(positions[k + 1]) + ' cm', mint)}
      {box(6, 147, '当前位置', fmt(x) + ' cm', muted)}
      {arrow([114, 177], [145, 177])}
      {box(146, 147, '读数 y', fmt(observed) + ' cm', cyan)}
      {arrow([200, 146], [200, 76])}
      {label(186, 115, '回传读数', cyan, 'end')}
      <path d="M340 206v10H60v-10" stroke={mint} fill="none" strokeDasharray="4 4" />
    </Figure>
  )
}

export function AxisProjection() {
  const {
    values: [roll, pitch, yaw],
    change,
  } = useLab()
  const c = Math.cos(pitch * deg),
    z = -Math.sin(pitch * deg)
  const x = c * Math.cos(yaw * deg),
    y = c * Math.sin(yaw * deg)
  const center: Point = [116, 115],
    p: Point = [116 + x * 83, 115 - y * 83]
  return (
    <Figure
      title="第一列 · 局部 X 轴去了哪里？"
      height={226}
      params={[1, 2, 0]}
      tools={
        <>
          <button onClick={() => change([roll, 0, yaw])}>放平</button>
          <button onClick={() => change([roll, 90, yaw])}>竖直到 +90°</button>
        </>
      }
      caption={
        <>
          从正上方看，青色箭头是 XY 投影，橙色刻度是高度。第一列为{' '}
          <b>
            ({fmt(x, 3)}, {fmt(y, 3)}, {fmt(z, 3)})
          </b>
          。只改变滚转，第一列不动。俯仰为 +90° 时，箭头在俯视图中收缩成一个点。
        </>
      }
    >
      <circle cx="116" cy="115" r="83" stroke={muted} strokeDasharray="3 4" fill="#152538" />
      <circle cx="116" cy="115" r={83 * c} stroke={cyan} strokeOpacity=".45" fill="none" />
      {line([16, 115], [215, 115], muted)}
      {line([116, 21], [116, 208], muted)}
      {label(209, 103, 'X')}
      {label(130, 23, 'Y')}
      {line([p[0], 115], p, cyan, true)}
      {line([116, p[1]], p, cyan, true)}
      {arrow(center, p)}
      {dot(p, cyan)}
      {label(300, 19, 'Z 分量', amber)}
      {line([301, 32], [301, 198], muted)}
      {[1, 0, -1].map((i) => (
        <g key={i}>
          {line([292, 115 - i * 83], [310, 115 - i * 83])}
          {label(337, 120 - i * 83, String(i))}
        </g>
      ))}
      {line([301, 115], [301, 115 - z * 83], amber, false, 6)}
      {dot([301, 115 - z * 83], amber, 6)}
      {label(116, 224, 'XY 投影长度 ' + fmt(c, 3), cyan)}
      {label(302, 224, 'z = ' + fmt(z, 3), amber)}
    </Figure>
  )
}

export function Ring() {
  const { values, change } = useLab()
  const [a, b, l1, l2] = values
  const { tip, points } = planar([a, b], [l1, l2])
  const hi = l1 + l2,
    lo = Math.abs(l1 - l2),
    s = 97 / hi
  const [base, elbow, end] = points.map((p) => [112 + s * p.x, 111 - s * p.y] as Point)
  return (
    <Figure
      title="两杆扫出的圆环"
      height={229}
      params={[1, 2, 3]}
      tools={
        <>
          <button onClick={() => change([a, 0, l1, l2])}>完全伸直</button>
          <button onClick={() => change([a, 180, l1, l2])}>完全折回</button>
          <button onClick={() => change([a, b, 260, 260])}>等长 260 mm</button>
        </>
      }
      caption={
        <>
          青色圆环覆盖未加关节限位时的全部可达位置。当前半径 <b>{fmt(tip.length(), 1)} mm</b>
          。第一关节旋转不会改变半径。要检查工件边缘，继续看「影响因素」。
        </>
      }
    >
      <circle cx="112" cy="111" r="97" fill="#123949" stroke={cyan} />
      <circle cx="112" cy="111" r={lo * s} fill="#0b111b" stroke={amber} strokeDasharray="4 3" />
      {line(base, end, muted, true)}
      {line(base, elbow, '#c5d7ec', false, 6)}
      {line(elbow, end, amber, false, 5)}
      {dot(base, '#fff')}
      {dot(elbow, amber, 6)}
      {dot(end, cyan, 6)}
      {label(245, 40, '最远半径', muted, 'start')}
      {label(245, 63, hi + ' mm', cyan, 'start')}
      {label(245, 102, '最近半径', muted, 'start')}
      {label(245, 125, lo + ' mm', amber, 'start')}
      {label(245, 164, '末杆朝向', muted, 'start')}
      {label(245, 187, a + b + '°', mint, 'start')}
    </Figure>
  )
}

export function Heights() {
  const { values, change } = useLab()
  const { frames } = forward(values)
  const [i, pick] = useState(2)
  const z = frames.map((m) => origin(m).z)
  const min = Math.min(0, ...z),
    max = Math.max(0, ...z),
    y = (n: number) => 28 + (158 * (max - n)) / (max - min)
  const x = (i: number) => 41 + i * 56
  return (
    <Figure
      title="逐段累加 · 工具高度"
      height={227}
      params={[1, 2]}
      tools={values.map((_, j) => (
        <button key={j} aria-pressed={j + 1 === i} onClick={() => pick(j + 1)}>
          J{j + 1}
        </button>
      ))}
      caption={
        <>
          每节杆只贡献其在基座 Z 轴的投影。J{i} 这一级从 {fmt(z[i - 1], 1)} 变为 <b>{fmt(z[i], 1)} mm</b>
          ，增量 {fmt(z[i] - z[i - 1], 1)} mm。青色上升，橙色下降。
          {i === 6 ? '只转动 J6，高度保持不变。' : '切换关节，逐项核对各级高度。'}{' '}
          <button onClick={() => change([0, 0, 0, 0, 0, 0])}>全部归零</button>
        </>
      }
    >
      {label(9, 15, '基座 Z / mm', muted, 'start')}
      {label(390, 15, '末端 ' + fmt(z[6], 1), cyan, 'end')}
      {line([14, y(0)], [389, y(0)], muted, true)}
      {values.map((_, j) => {
        const h = y(z[j]),
          k = y(z[j + 1]),
          color = k <= h ? cyan : amber
        return (
          <g key={j}>
            {j > 0 && line([x(j - 1) + 15, h], [x(j) - 15, h], muted, true)}
            <rect
              x={x(j) - 15}
              y={Math.min(h, k)}
              width="30"
              height={Math.max(1, Math.abs(h - k))}
              rx="2"
              fill={color}
              fillOpacity={i === j + 1 ? 1 : 0.35}
              stroke={color}
            />
            {label(x(j), 211, 'J' + (j + 1), i === j + 1 ? 'white' : muted)}
            {dot([x(j), k], color, i === j + 1 ? 6 : 4)}
          </g>
        )
      })}
    </Figure>
  )
}
