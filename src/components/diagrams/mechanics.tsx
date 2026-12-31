import { grasp, deg } from '../../experiments/spatial'
import { fmt } from '../../experiments/signals'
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
  type Point,
} from './frame'

export function Timing() {
  const { values, change } = useLab()
  const [speed, delay, lead, bias] = values
  const target = (speed * delay) / 1000,
    aim = (speed * lead) / 1000 - bias
  const x = (mm: number) => 78 + mm * 0.7
  return (
    <Figure
      title="同一条传送带上的两个落点"
      height={186}
      params={[1, 2, 3]}
      tools={<button onClick={() => change([speed, delay, delay, bias])}>补偿全部延迟</button>}
      caption={
        <>
          以曝光位置为 0，目标移动 {fmt(target)} mm，指令瞄准 {fmt(aim)} mm。这里把静态偏差 b
          的正方向定义为抓点落后。目标减抓点为 <b>{fmt(target - aim)} mm</b>
          。让补偿时长等于延迟，就能单独看到 b。
        </>
      }
    >
      {line([78, 24], [78, 159], muted, true)}
      {label(78, 18, '曝光位置')}
      {[target, aim].map((d, i) => {
        const color = i ? amber : cyan,
          y = 66 + 68 * i
        return (
          <g key={i}>
            {line([24, y], [380, y], muted)}
            {arrow([78, y], [x(d), y], color)}
            {dot([x(d), y], color)}
            {label(375, y - 18, (i ? '抓点 ' : '目标 ') + fmt(d) + ' mm', color, 'end')}
          </g>
        )
      })}
      {line([x(target), 66], [x(target), 168], cyan, true)}
      {line([x(aim), 134], [x(aim), 168], amber, true)}
      {line([x(aim), 168], [x(target), 168], 'white', false, 3)}
    </Figure>
  )
}

export function Support() {
  const { values, change } = useLab()
  const [mass, mu, force, acc] = values
  const load = mass * (9.81 + acc),
    limit = 2 * mu * force
  const width = 300 / Math.max(20, load, limit)
  const sep = limit - load
  return (
    <Figure
      title="两根手指能提供多少向上的力？"
      height={176}
      params={[2, 3]}
      tools={<button onClick={() => change([mass, mu, force, 0])}>匀速提拉</button>}
      caption={
        <>
          左右手指各能提供至多 {fmt(limit / 2)} N
          的向上摩擦力，两者相加，再减去重量和加速所需的力，裕度为 <b>{fmt(sep)} N</b>。
          {sep < 0
            ? '当前支撑不足。'
            : sep === 0
              ? '恰好达到静摩擦极限。'
              : '实际摩擦力只需平衡提拉需求。'}{' '}
          增大夹力还需考虑物体的耐压上限。
        </>
      }
    >
      {label(30, 25, '最大静摩擦力之和  ' + fmt(limit) + ' N', cyan, 'start')}
      <rect x={30} y={39} width={(limit * width) / 2} height={25} rx={3} fill={cyan} />
      <rect
        x={30 + (limit * width) / 2}
        y={39}
        width={(limit * width) / 2}
        height={25}
        rx={3}
        fill="#2796c5"
      />
      {label(30, 104, '提拉需求  ' + fmt(load) + ' N', amber, 'start')}
      <rect x={30} y={118} width={load * width} height={25} rx={3} fill={amber} />
      {line([30 + limit * width, 33], [30 + limit * width, 153], 'white', true)}
      {label(368, 169, sep >= 0 ? '可平衡' : '会滑落', sep >= 0 ? mint : red, 'end')}
    </Figure>
  )
}

export function Cone() {
  const { values } = useLab()
  const [angle, mu] = values,
    { cone, margin, fits } = grasp(values)
  const o: Point = [63, 110]
  const h = 94 * mu
  const end: Point = [63 + 113 * Math.cos(angle * deg), 110 - 113 * Math.sin(angle * deg)]
  return (
    <Figure
      title="沿接触面切一刀 · 摩擦锥截面"
      height={220}
      params={[0, 1]}
      caption={
        <>
          令法向分量为 1，切向分量的绝对值就是 |tan α| = {fmt(Math.abs(Math.tan(angle * deg)), 3)}。与 μ
          = {mu} 比较，方向{margin < 0 ? '落在锥外' : Math.abs(margin) < 1e-7 ? '位于边界' : '落在锥内'}
          。
          {fits
            ? '还要看距离边界和夹持中心有多远。'
            : '当前开口或接触位置不合格，仅满足摩擦条件也无法抓取。'}
        </>
      }
    >
      <rect x={24} y={15} width={39} height={190} fill="#344357" rx={4} />
      <polygon points={'63,110 157,' + (110 - h) + ' 157,' + (110 + h)} fill={mint} fillOpacity={0.15} />
      {line(o, [157, 110 - h], mint)}
      {line(o, [157, 110 + h], mint)}
      {line(o, [221, 110], muted, true)}
      {line([end[0], 110], end, amber, true)}
      {arrow(o, end, margin < 0 ? red : cyan)}
      {dot(o, 'white', 4)}
      {label(214, 99, '法向')}
      {label(309, 66, '半角 φ = ' + fmt(cone, 1) + '°', mint)}
      {label(309, 114, '偏角 α = ' + angle + '°', margin < 0 ? red : cyan)}
      {label(309, 162, '裕度 ' + fmt(margin, 1) + '°')}
    </Figure>
  )
}
