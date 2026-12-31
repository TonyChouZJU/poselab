import { useState, useRef, useEffect } from 'react'
import { ChartSpline, ScanLine, Grid2X2 } from 'lucide-react'
import { experiments, type ExperimentId } from '../experiments'
import { steps, fmt, type Terrain } from '../experiments/signals'

const colors = ['#51dcfa', '#ffb569', '#a697ff', '#63dbac']
function MapView({ map, shift }: { map: Terrain; shift: (n: number) => void }) {
  const { cols, rows, blocked, margin, path, closed } = map
  const px = (i: number) => (i % cols) * 24 + 12,
    py = (i: number) => Math.floor(i / cols) * 24 + 12
  return (
    <>
      <div className="plotKeys">
        {['最短路径', '墙体', '膨胀区', '已展开'].map((s, i) => (
          <span key={s}>
            <i style={{ background: colors[i] }} />
            {s}
          </span>
        ))}
      </div>
      <svg
        viewBox="0 0 600 360"
        aria-label="障碍膨胀与 A* 最短路径"
        className="routeGrid"
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          shift(Math.max(8, Math.min(16, Math.floor(((e.clientX - r.left) * cols) / r.width))))
        }}
      >
        {steps(cols * rows, (i) => (
          <rect
            key={i}
            x={px(i) - 11}
            y={py(i) - 11}
            width={22}
            height={22}
            rx={3}
            fill={
              blocked.includes(i)
                ? colors[1]
                : margin.includes(i)
                  ? '#3c365e'
                  : closed.includes(i)
                    ? '#195350'
                    : '#1b2939'
            }
          />
        ))}
        <polyline
          points={path.map((i) => px(i) + ',' + py(i)).join(' ')}
          stroke={colors[0]}
          strokeWidth={4}
          fill="none"
          strokeLinejoin="round"
        />
        {[3, 21].map((x, i) => (
          <g key={i} transform={'translate(' + (x * 24 + 12) + ',180)'}>
            <circle r="11" fill={i ? colors[1] : colors[0]} />
            <text textAnchor="middle" y="5" fontWeight="700">
              {i ? 'G' : 'S'}
            </text>
          </g>
        ))}
      </svg>
      <div className="plotFoot">
        点击移动墙体　·　S 起点　G 终点　·　
        {path.length ? '路径长度 ' + (path.length - 1) + ' 步' : '无法通过'}
      </div>
    </>
  )
}
export function Experiment({
  id,
  values,
  change,
}: {
  id: ExperimentId
  values: number[]
  change: (p: number[]) => void
}) {
  const { chart, map } = experiments[id](values)
  const [sample, setSample] = useState<number | null>(null)
  const [width, setWidth] = useState(600)
  const [hidden, hide] = useState<number[]>([])
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const obs = new ResizeObserver(([r]) => setWidth(Math.max(290, r.contentRect.width)))
    obs.observe(ref.current!)
    return () => obs.disconnect()
  }, [])
  const { series, heading, spacing } = chart
  const label = (i: number) => i * spacing + (id === 'evaluation' ? 1 : 0)
  const n = series[0]?.[1].length ?? 2
  const all = series.flatMap(([, ys], i) => (hidden.includes(i) ? [] : ys))
  const lo = Math.min(...all, 0),
    top = Math.max(...all, 0),
    hi = top === lo ? 1 : top,
    span = hi - lo
  const h = width < 450 ? 230 : 268,
    left = width < 450 ? 46 : 64,
    right = width - 18
  const x = (i: number) => left + (i / (n - 1)) * (right - left),
    y = (v: number) => 16 + ((hi - v) / span) * (h - 56)
  const indices: Partial<Record<ExperimentId, number>> = {
    timing: values[1] / 2,
    contact: values[2],
    attention: values[0],
    skills: values[0],
    threshold: values[0],
    gradient: 20,
    shift: n - 1,
    identify: 20,
    placement: values[2],
    evaluation: values[0] - 1,
  }
  const active = Math.min(n - 1, sample ?? indices[id] ?? Math.floor((n - 1) * 0.64))
  const showIndex = (v: number) => setSample(Math.max(0, Math.min(n - 1, Math.round(v))))
  return (
    <section className="panel plot">
      <h2>
        {map ? <Grid2X2 /> : <ChartSpline />}
        {heading}
      </h2>
      <div className="plotArea" ref={ref}>
        {map ? (
          <MapView map={map} shift={(n) => change([values[0], values[1], n])} />
        ) : (
          <>
            <div className="plotKeys">
              {series.map(([name, ys], i) => (
                <button
                  key={name}
                  aria-pressed={!hidden.includes(i)}
                  onClick={() =>
                    hide(
                      hidden.includes(i)
                        ? hidden.filter((j) => i !== j)
                        : hidden.length === series.length - 1
                          ? []
                          : [...hidden, i],
                    )
                  }
                >
                  <i style={{ background: colors[i] }} />
                  {name}
                  <b style={{ color: colors[i] }}>{fmt(ys[active], 3)}</b>
                </button>
              ))}
            </div>
            <div className="chartUnits">
              <span>{chart.y}</span>
              <span>
                {chart.x}　<strong>{fmt(label(active), 3)}</strong>
              </span>
            </div>
            <svg
              className="curve"
              viewBox={'0 0 ' + width + ' ' + h}
              role="slider"
              aria-label={chart.x}
              tabIndex={0}
              aria-valuemin={0}
              aria-valuenow={active}
              aria-valuemax={n - 1}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.stopPropagation()
                  e.preventDefault()
                  showIndex(active + (e.key === 'ArrowLeft' ? -1 : 1))
                }
              }}
              onPointerMove={(e) =>
                showIndex(
                  ((e.clientX - e.currentTarget.getBoundingClientRect().left - left) / (right - left)) *
                    (n - 1),
                )
              }
              onPointerDown={(e) =>
                showIndex(
                  ((e.clientX - e.currentTarget.getBoundingClientRect().left - left) / (right - left)) *
                    (n - 1),
                )
              }
              onPointerLeave={() => setSample(null)}
            >
              {steps(6, (i) => {
                const v = hi - (span * i) / 5
                return (
                  <g key={i}>
                    <path d={'M' + left + ' ' + y(v) + 'H' + right} />
                    <text x={left - 9} y={y(v) + 4} textAnchor="end">
                      {fmt(v, Math.abs(v) < 1 ? 3 : 2)}
                    </text>
                  </g>
                )
              })}
              {steps(Math.min(width < 450 ? 4 : 6, n), (i) => {
                const idx = Math.round((i * (n - 1)) / (Math.min(width < 450 ? 4 : 6, n) - 1))
                return (
                  <g key={i}>
                    <path d={'M' + x(idx) + ' 16V' + (h - 40)} />
                    <text x={x(idx)} y={h - 16} textAnchor="middle">
                      {fmt(label(idx), 2)}
                    </text>
                  </g>
                )
              })}
              {series.map(
                ([, ys], i) =>
                  !hidden.includes(i) && (
                    <polyline
                      key={i}
                      points={ys.map((v, j) => x(j) + ',' + y(v)).join(' ')}
                      fill="none"
                      stroke={colors[i]}
                      strokeWidth={i ? 1.8 : 2.6}
                      strokeDasharray={i >= 2 ? '6 5' : undefined}
                      strokeLinejoin="round"
                    />
                  ),
              )}
              <line
                x1={x(active)}
                x2={x(active)}
                y1={16}
                y2={h - 40}
                stroke="#8babc5"
                strokeDasharray="4 3"
              />
              {series.map(
                ([, ys], i) =>
                  !hidden.includes(i) && (
                    <circle
                      key={i}
                      cx={x(active)}
                      cy={y(ys[active])}
                      r="4.5"
                      fill={colors[i]}
                      stroke="#112032"
                      strokeWidth={2}
                    />
                  ),
              )}
            </svg>
            <div className="plotFoot">
              <ScanLine size={15} />
              移动光标查看数值　·　点击图例切换曲线
            </div>
          </>
        )}
      </div>
    </section>
  )
}
