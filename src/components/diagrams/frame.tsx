import { createContext, useContext, type ReactNode } from 'react'
import { course, type Id } from '../../curriculum'
export const DiagramContext = createContext<{
  id: Id
  values: number[]
  change: (next: number[]) => void
} | null>(null)
export const useLab = () => useContext(DiagramContext)!
export const cyan = '#53dafa',
  amber = '#ffb362',
  muted = '#8396ac',
  mint = '#58deb1',
  red = '#ff748b',
  blue = '#6f9eff'
export type Point = [number, number]
export const line = (a: Point, b: Point, color = muted, dashed = false, width = 1.5) => (
  <line
    x1={a[0]}
    x2={b[0]}
    y1={a[1]}
    y2={b[1]}
    stroke={color}
    strokeWidth={width}
    strokeDasharray={dashed ? '5 5' : undefined}
  />
)
export const dot = ([x, y]: Point, color = cyan, r = 5) => (
  <circle cx={x} cy={y} r={r} fill={color} stroke="#0b1823" strokeWidth={1.5} />
)
export function label(
  x: number,
  y: number,
  text: string,
  color = '#cedced',
  align: 'start' | 'end' | 'middle' = 'middle',
) {
  return (
    <text x={x} y={y} fill={color} textAnchor={align}>
      {text}
    </text>
  )
}
export function arrow(a: Point, b: Point, color = cyan) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const length = Math.hypot(dx, dy)
  if (length < 1) return null
  return (
    <g transform={'translate(' + a.join(' ') + ') rotate(' + (Math.atan2(dy, dx) * 180) / Math.PI + ')'}>
      <path d={'M0 0H' + length} strokeWidth={2.5} stroke={color} />
      <path
        transform={'translate(' + length + ' 0) scale(' + Math.min(length / 12, 1) + ')'}
        d="M1 0L-9 -5V5Z"
        fill={color}
      />
    </g>
  )
}

export function Figure({
  title,
  height = 204,
  params = [],
  caption,
  tools,
  children,
}: {
  title: string
  height?: number
  params?: number[]
  caption: ReactNode
  tools?: ReactNode
  children: ReactNode
}) {
  const { id, values, change } = useLab()
  return (
    <figure className="diagram">
      <div className="diagramTitle">
        <b>{title}</b>
        <small>实验联动</small>
      </div>
      <svg role="img" viewBox={'0 0 400 ' + height} aria-label={title}>
        {children}
      </svg>
      {tools && <div className="diagramTools">{tools}</div>}
      {params.map((i) => {
        const [name, min, max, , unit = '', step = 1] = course[id].params[i]
        return (
          <label className="diagramRange" key={i}>
            {name}
            <input
              type="range"
              aria-label={'图解 · ' + name}
              min={min}
              max={max}
              step={step}
              value={values[i]}
              style={{
                background:
                  'linear-gradient(to right,var(--cyan) ' +
                  (100 * (values[i] - min)) / (max - min) +
                  '%,#354659 0)',
              }}
              onChange={(e) => change(values.map((v, j) => (j === i ? +e.target.value : v)))}
            />
            <output>
              {values[i]} {unit}
            </output>
          </label>
        )
      })}
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
