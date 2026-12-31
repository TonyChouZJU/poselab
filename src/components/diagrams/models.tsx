import { useState } from 'react'
import { confusion, observations, redWeight } from '../../experiments/bridges'
import { heldInput, encodeAction, decodeAction } from '../../experiments/learning'
import { fmt, steps } from '../../experiments/signals'
import {
  Figure,
  useLab,
  label,
  line,
  arrow,
  dot,
  cyan,
  amber,
  mint,
  muted,
  red,
  blue,
  type Point,
} from './frame'

export function Gradient() {
  const { values, change } = useLab()
  const [lr, k, error] = values
  const grad = k - 0.5,
    next = k - lr * grad
  const loss = (x: number) => 0.5 * (x - 0.5) ** 2
  const x = (v: number) => 43 + 316 * v,
    y = (l: number) => 163 - 940 * l
  const tangent = (v: number): Point => [x(v), y(loss(k) + grad * (v - k))]
  const lo = Math.max(0, k - 0.12),
    hi = Math.min(1, k + 0.12)
  return (
    <Figure
      title="沿损失曲线走一步"
      height={215}
      params={[0, 1]}
      tools={
        <>
          <button onClick={() => change([1, k, error])}>一步到最低点</button>
          <button onClick={() => change([2, k, error])}>等幅振荡</button>
        </>
      }
      caption={
        <>
          橙线是初始点的切线，斜率 k₀ − 0.5 = {fmt(grad)}。将初值 <b>{k}</b> 减去学习率与斜率的乘积，得到{' '}
          <b>{fmt(next, 4)}</b>。损失从 {fmt(loss(k), 5)} 变到 {fmt(loss(next), 5)}。
          {!grad
            ? '当前已到最低点，改变初值再试。'
            : lr === 2
              ? '越过最低点，损失保持不变。'
              : '下方箭头标出参数更新方向。'}
        </>
      }
    >
      {line([43, 20], [43, 163])}
      {line([43, 163], [374, 163])}
      {label(20, 28, 'L')}
      {label(382, 168, 'k')}
      <polyline
        points={steps(101, (i) => x(i / 100) + ',' + y(loss(i / 100))).join(' ')}
        stroke="#90abc6"
        fill="none"
        strokeWidth={2}
      />
      {line(tangent(lo), tangent(hi), amber, false, 2)}
      {line([x(k), y(loss(k))], [x(k), 183], amber, true)}
      {line([x(next), y(loss(next))], [x(next), 183], cyan, true)}
      {arrow([x(k), 183], [x(next), 183])}
      {dot([x(k), y(loss(k))], amber, 7)}
      {dot([x(next), y(loss(next))], cyan)}
      {label(154, 26, '起点', amber)}
      {label(241, 26, '下一步', cyan)}
      {[0, 0.5, 1].map((v) => (
        <g key={v}>{label(x(v), 207, String(v))}</g>
      ))}
    </Figure>
  )
}

export function World() {
  const { values } = useLab()
  const [, model, H, limit] = values
  const u = heldInput(model, H, limit, 0)
  const contributions = steps(H, (i) => u * model ** (H - 1 - i))
  const sum = contributions.reduce((a, b) => a + b, 0)
  const w = 322 / H
  return (
    <Figure
      title="把终点拆成每一步的贡献"
      height={204}
      params={[1, 2, 3]}
      caption={
        <>
          从 0 出发，假设连续 H 步都施加 u = {fmt(u, 2)}。最早的动作要衰减 {H - 1} 次，剩下{' '}
          {fmt(contributions[0])}，最后一步完整保留。柱高之和为 <b>{fmt(sum)}</b>。
          {sum < 99.999 ? '动作已到上限，预测无法抵达 100。' : '预测刚好到达 100。'}{' '}
          实际只执行第一步，下一次用观测重新计算。
        </>
      }
    >
      {line([40, 151], [372, 151])}
      {contributions.map((c, i) => (
        <rect
          key={i}
          x={40 + (i + 0.12) * w}
          y={151 - (110 * c) / u}
          height={(110 * c) / u}
          width={0.76 * w}
          rx={2}
          fill={i === H - 1 ? amber : cyan}
          opacity={0.45 + (0.55 * (i + 1)) / H}
        />
      ))}
      {label(200, 24, '每步输入 ' + fmt(u) + ' · 预测终点 ' + fmt(sum))}
      {label(42, 177, '最早', cyan, 'start')}
      {label(362, 177, '最近', amber, 'end')}
      {label(200, 194, '动作施加顺序 →')}
    </Figure>
  )
}

export function Attention() {
  const { values, change } = useLab()
  const [q, tau, gap] = values
  const w = redWeight(q / 100, tau),
    x = gap * (0.5 - w)
  return (
    <Figure
      title="把注意力权重变成一个位置"
      height={168}
      params={[0, 1]}
      tools={<button onClick={() => change([50, tau, gap])}>两者等权</button>}
      caption={
        <>
          红、蓝目标间距为 {gap} mm。两种颜色的宽度表示权重。将目标位置分别乘权重再相加，读出{' '}
          <b>{fmt(x)} mm</b>。当权重接近一半，读出位置落在两个目标之间，那里可能没有任何物体。
        </>
      }
    >
      {label(90, 23, '红 ' + fmt(100 * w, 1) + '%', red)}
      {label(310, 23, '蓝 ' + fmt(100 * (1 - w), 1) + '%', blue)}
      <rect x="42" y="34" width={316 * w} height={15} fill={red} />
      <rect x={42 + 316 * w} y="34" width={316 * (1 - w)} height={15} fill={blue} />
      {line([42, 115], [358, 115])}
      {dot([42, 115], red, 10)}
      {dot([358, 115], blue, 10)}
      {arrow([358 - 316 * w, 70], [358 - 316 * w, 108])}
      {dot([358 - 316 * w, 115])}
      {label(42, 147, String(-gap / 2))}
      {label(358, 147, String(gap / 2))}
      {label(200, 147, '0 mm')}
      {label(w > 0.5 ? 285 : 115, 86, '读出 ' + fmt(x) + ' mm', cyan)}
    </Figure>
  )
}

export function Actions() {
  const { values, change } = useLab()
  const [a, s, l, r] = values
  const z = encodeAction(a, s, l)
  const decoded = decodeAction(z, s, l),
    applied = decodeAction(z, r, l)
  const x = (v: number) => 200 + v * 1.32
  return (
    <Figure
      title="同一个编码，两把刻度尺"
      height={200}
      params={[0, 2, 3]}
      tools={<button onClick={() => change([a, s, l, s])}>统一动作量程</button>}
      caption={
        <>
          取正弦示教的峰值 {a} mm。{a > s ? '先裁剪到 ' + s + ' mm，再编码。' : '幅值在训练范围内。'}{' '}
          编码 <b>z = {z}</b> 在训练端代表 {fmt(decoded)} mm，部署后代表 <b>{fmt(applied)} mm</b>
          。白线是原始动作。加密刻度只减小量化误差。
        </>
      }
    >
      {line([x(a), 33], [x(a), 166], '#fff', true)}
      {[s, r].map((range, i) => {
        const y = 64 + i * 87,
          color = i ? amber : cyan
        return (
          <g key={i}>
            {label(200, y - 31, (i ? '部署' : '训练') + ' ±' + range + ' mm', color)}
            {line([x(-range), y], [x(range), y], muted)}
            {steps(l, (j) => (
              <path
                key={j}
                d={'M' + x(decodeAction(j, range, l)) + ' ' + (y - 6) + 'v12'}
                stroke={color}
                strokeOpacity={Math.min(1, 32 / l)}
              />
            ))}
            {dot([x(i ? applied : decoded), y], color, 7)}
            {label(200, y + 27, fmt(i ? applied : decoded) + ' mm')}
          </g>
        )
      })}
    </Figure>
  )
}

export function Confusion() {
  const [metric, select] = useState(0)
  const { values } = useLab()
  const { tp, fp, fn, precision, recall } = confusion(values[0])
  const tn = observations.length - tp - fp - fn
  const d = metric ? fn : fp
  return (
    <Figure
      title="切换分母，看清两种比率"
      height={184}
      params={[0]}
      tools={
        <>
          {['精确率', '召回率'].map((s, i) => (
            <button key={i} aria-pressed={metric === i} onClick={() => select(i)}>
              {s}
            </button>
          ))}
        </>
      }
      caption={
        <>
          高亮区域是分母。
          {metric
            ? '在所有实际抓稳的样本里，有多少被放行？'
            : '在所有被放行的样本里，有多少真的抓稳？'}{' '}
          <b>
            {tp} / ({tp} + {d}) = {fmt(100 * (metric ? recall : precision), 1)}%
          </b>
          。移动门槛时，实际抓稳的总数保持不变。
        </>
      }
    >
      {label(174, 24, '实际抓稳')}
      {label(316, 24, '实际抓空')}
      {label(54, 73, '放行')}
      {label(54, 143, '拒绝')}
      {[tp, fp, fn, tn].map((n, i) => {
        const x = 109 + (i % 2) * 142,
          y = 37 + Math.floor(i / 2) * 70
        const active = i === 0 || i === metric + 1
        const c = i === 0 ? mint : i === 3 ? muted : amber
        return (
          <g key={i} opacity={active ? 1 : 0.45}>
            <rect
              x={x}
              y={y}
              width="130"
              height="60"
              fill={c}
              fillOpacity={0.11}
              stroke={active ? c : muted}
              rx={6}
            />
            {label(x + 65, y + 36, ['TP', 'FP', 'FN', 'TN'][i] + '  ' + n, c)}
          </g>
        )
      })}
    </Figure>
  )
}
