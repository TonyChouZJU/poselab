import { useState } from 'react'
import { handEye, origin, boardPixel, checker } from '../../experiments/spatial'
import { fmt } from '../../experiments/signals'
import { useLab, Figure, cyan, amber, muted, label, arrow } from './frame'

export function Observations() {
  const { values } = useLab()
  const p = handEye(values)
  return (
    <Figure
      title="固定的板，变化的图像"
      height={193}
      params={[2]}
      caption={
        <>
          移动相对偏航，观察同一板心在两幅图中的像素。白色十字是主点。相机分辨率 640 × 480，焦距 300
          px。这里直接从真值合成 H 和像素，省略角点检测与 PnP 求解。改变候选 X 不会改变这两张图。
        </>
      }
    >
      {[p.Hi, p.Hj].map((H, k) => {
        const [u, v] = boardPixel(H, 4, 3)
        const color = k ? amber : cyan
        return (
          <g key={k} transform={'translate(' + (k ? 211 : 9) + ' 0)'}>
            {label(90, 19, k ? '观测 Hⱼ' : '观测 Hᵢ', color)}
            <svg x="0" y="28" width="180" height="135" viewBox="0 0 640 480">
              <rect width="640" height="480" rx="16" fill="#162638" stroke="#425368" strokeWidth={4} />
              <Checker H={H} color={color} />
            </svg>
            {label(90, 184, '(' + fmt(u, 0) + ', ' + fmt(v, 0) + ') px')}
          </g>
        )
      })}
    </Figure>
  )
}

export function Checker({ H, color }: { H: ReturnType<typeof handEye>['Hi']; color: string }) {
  const [u, v] = boardPixel(H, checker.cols / 2, checker.rows / 2)
  return (
    <>
      {Array.from({ length: checker.cols * checker.rows }, (_, i) => {
        const x = i % checker.cols,
          y = Math.floor(i / checker.cols)
        return (
          <polygon
            key={i}
            fill={(x + y) % 2 ? '#2d4053' : '#e4eaf2'}
            points={[
              [x, y],
              [x + 1, y],
              [x + 1, y + 1],
              [x, y + 1],
            ]
              .map(([a, b]) => boardPixel(H, a, b).join(','))
              .join(' ')}
          />
        )
      })}
      <path d="M290 240h60 M320 210v60" stroke="#fff" strokeWidth={5} />
      <circle cx={u} cy={v} r="13" fill={color} stroke="#0d1420" strokeWidth={4} />
    </>
  )
}

export function Routes() {
  const [route, pick] = useState(0)
  const { values, change } = useLab()
  const p = handEye(values)
  const a = route === 2 ? muted : cyan,
    b = route === 1 ? muted : amber
  const node = (x: number, y: number, text: string, color: string) => (
    <g>
      <rect
        x={x - 52}
        y={y - 18}
        width="104"
        height="36"
        rx="7"
        fill="#142536"
        stroke={color}
        strokeOpacity=".8"
      />
      {label(x, y + 5, text, color)}
    </g>
  )
  const tip = (k: number) => {
    const v = origin(k === 0 ? p.left : p.right)
    return (
      (k === 0 ? 'AX' : 'XB') +
      '  (' +
      v
        .toArray()
        .map((n) => fmt(n, 1))
        .join(', ') +
      ')'
    )
  }
  return (
    <Figure
      title="同一个点，走两条路径"
      height={224}
      params={[0, 1]}
      tools={
        <>
          {['比较路径', '只看 AX', '只看 XB'].map((t, i) => (
            <button key={t} onClick={() => pick(i)} aria-pressed={route === i}>
              {t}
            </button>
          ))}
          <button onClick={() => change([75, 20, values[2]])}>代入真值</button>
        </>
      }
      caption={
        <>
          {
            [
              '从左上走到右下。代入相机 i 的原点，两条路径在手腕 j 系给出的坐标显示在图中。',
              '先用 X 从相机 i 到手腕 i，再用 A 到手腕 j，合起来写作 AX。',
              '先用 B 从相机 i 到相机 j，再用 X 到手腕 j，合起来写作 XB。',
            ][route]
          }{' '}
          两点相距 <b>{fmt(p.error)} mm</b>，两系相差 <b>{fmt(p.angle)}°</b>。位置重合还要核对转角。
        </>
      }
    >
      {node(80, 33, '相机 i', '#dceafa')}
      {node(320, 33, '手腕 i', a)}
      {node(80, 139, '相机 j', b)}
      {node(320, 139, '手腕 j', '#dceafa')}
      {arrow([140, 33], [259, 33], a)}
      {label(200, 23, 'X', a)}
      {arrow([320, 59], [320, 113], a)}
      {label(339, 91, 'A', a)}
      {arrow([80, 59], [80, 113], b)}
      {label(61, 91, 'B', b)}
      {arrow([140, 139], [259, 139], b)}
      {label(200, 129, 'X', b)}
      {label(200, 91, '从右向左读乘积', muted)}
      {label(200, 187, tip(0) + ' mm', a)}
      {label(200, 213, tip(1) + ' mm', b)}
    </Figure>
  )
}

export function Chord() {
  const { values, change } = useLab()
  const [offset, yaw, m] = values
  const delta = Math.abs(offset - 75),
    half = (m * Math.PI) / 360
  const length = 2 * delta * Math.sin(half)
  const r = Math.min(95, delta * 7),
    x = 114 + r * Math.cos(half),
    y = r * Math.sin(half)
  return (
    <Figure
      title="为什么偏移 10 mm，残差却能超过 10 mm？"
      height={205}
      params={[2, 0]}
      tools={<button onClick={() => change([85, 20, 68])}>复现实验 B</button>}
      caption={
        <>
          单独看沿手腕 X 轴的偏移误差 δ。圆半径表示 |δ|，图形按需缩放。绕 X 的附加转动保持它不变，绕 Z
          的偏航让两个等长向量夹角变成 {m}
          °。从圆心向弦作垂线，每半条弦长 |δ| sin({m / 2}°)。
          {yaw === 20
            ? '当前偏航正确，弦长等于平移残差。'
            : '当前偏航也有误差，弦长只表示平移误差的单独贡献。点「复现实验 B」隔离变量。'}
        </>
      }
    >
      <circle cx="114" cy="102" r={r} fill="none" stroke="#354b60" strokeDasharray="4 4" />
      <path
        d={'M114 102 L' + x + ' ' + (102 - y) + 'V' + (102 + y) + 'Z'}
        stroke={amber}
        strokeWidth="2"
        fill={amber}
        fillOpacity=".09"
      />
      <path d={'M114 102H' + x} stroke="#d8e9fa" strokeDasharray="4 3" />
      <path d={'M' + x + ' ' + (102 - y) + 'V' + (102 + y)} stroke={cyan} strokeWidth={3} />
      {r > 0 && (
        <path
          d={
            'M' +
            (114 + 0.42 * r * Math.cos(half)) +
            ' ' +
            (102 - 0.42 * y) +
            ' A' +
            0.42 * r +
            ' ' +
            0.42 * r +
            ' 0 0 1 ' +
            (114 + 0.42 * r * Math.cos(half)) +
            ' ' +
            (102 + 0.42 * y)
          }
          stroke={amber}
          fill="none"
        />
      )}
      {label(54, 108, m + '°', amber)}
      {label(305, 58, '半径 |δ| = ' + delta + ' mm', amber)}
      {label(305, 101, '弦长 ' + fmt(length) + ' mm', cyan)}
      {label(305, 144, '实际 ' + fmt(handEye(values).error) + ' mm')}
    </Figure>
  )
}
