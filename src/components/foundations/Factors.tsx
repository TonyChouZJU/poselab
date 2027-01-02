import { useMemo, useState, type PointerEvent } from 'react'
import {
  ArrowUpRight,
  ArrowDownRight,
  ChartNoAxesCombined,
  RotateCcw,
  Pin,
  SlidersHorizontal,
} from 'lucide-react'
import { setting } from '../../curriculum/studies'
import { models } from '../../experiments/foundations'
import { display, useStudy } from './Session'
import { cyan, amber, muted, label, line, dot } from '../diagrams/frame'
import '../../styles/foundations.css'

type Jump = { jump: (i: number) => void }
export function StudyLink({ jump }: Jump) {
  const { meta, result } = useStudy()
  return (
    <button className="studyLink" onClick={() => jump(4)}>
      <ChartNoAxesCombined size={18} />
      <b>{meta.title}</b>
      <span>
        {meta.metrics[0][0]}{' '}
        <strong>
          {display(result.metrics[0])} {meta.metrics[0][1]}
        </strong>
      </span>
      <em>
        影响因素 <ArrowDownRight size={16} />
      </em>
    </button>
  )
}

function Sweep({ axis, metric }: { axis: number; metric: number }) {
  const { params, meta, inputs, set, id, result } = useStudy()
  const param = params[axis]
  const [name, min, max, , , step = 1] = param
  const [target, unit, meaning] = meta.metrics[metric]
  const n = Math.round((max - min) / step)
  const at = (i: number) => +(min + i * step).toFixed(6)
  // Changing the inspected point leaves all other sweep inputs unchanged.
  const fixed = inputs.map((v, i) => (i === axis ? 0 : v)).join(',')
  const grid = useMemo(() => {
    const base = fixed.split(',').map(Number)
    return Array.from({ length: n + 1 }, (_, i) => {
      base[axis] = at(i)
      return models[id](base).metrics
    })
  }, [fixed, id, axis, n])
  const data = grid.map((row) => row[metric])
  const current = result.metrics[metric]
  const low = Math.min(...data),
    high = Math.max(...data)
  const span = high - low
  const pad = span > 1e-9 ? span * 0.09 : Math.max(0.01, Math.abs(high) * 0.1)
  // Bar lengths encode magnitude, so their baseline must be zero.
  const bars = n <= 20
  const lo = low < 0 ? low - pad : bars ? 0 : Math.max(0, low - pad),
    hi = bars ? Math.max(0, high + pad) : high + pad
  const x = (i: number) => 76 + (i * 396) / n
  const y = (v: number) => 195 - (167 * (v - lo)) / (hi - lo)
  const index = Math.round((inputs[axis] - min) / step)
  const tick = (v: number) =>
    Math.abs(v) > 9999 || (Math.abs(v) < 0.001 && Math.abs(v) > 0)
      ? v.toExponential(1)
      : String(+v.toFixed(span > 20 ? 1 : 3))
  function inspect(e: PointerEvent<SVGSVGElement>) {
    const svg = e.currentTarget
    const screen = svg.getScreenCTM()
    if (!screen) return
    const pixel = new DOMPoint(e.clientX, e.clientY).matrixTransform(screen.inverse()).x
    const k = Math.max(0, Math.min(n, Math.round(((pixel - 76) / 396) * n)))
    set(axis, at(k))
  }
  const caption = target + (unit ? ' / ' + unit : '')
  const ticks =
    n <= 6 ? data.map((_, i) => i) : Array.from({ length: 5 }, (_, i) => Math.round((n * i) / 4))
  return (
    <div className="studyPlot">
      <div className="studyPlotHead">
        <span>{caption}</span>
        <b>
          {name}　{setting(param, inputs[axis])}
        </b>
      </div>
      <svg
        viewBox="-10 0 512 239"
        role="img"
        aria-label={name + '对' + target + '的影响'}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          inspect(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) inspect(e)
        }}
      >
        {Array.from({ length: 5 }, (_, i) => {
          const v = lo + ((hi - lo) * i) / 4
          return (
            <g key={i}>
              {line([76, y(v)], [472, y(v)], '#26394d', true, 1)}
              {label(65, y(v) + 5, tick(v), muted, 'end')}
            </g>
          )
        })}
        {ticks.map((i) => (
          <g key={i}>
            {line([x(i), 28], [x(i), 195], '#203043', false, 1)}
            {label(x(i), 219, param[4] === 'joint' ? setting(param, at(i)) : String(at(i)), muted)}
          </g>
        ))}
        {lo < 0 && hi > 0 && line([76, y(0)], [472, y(0)], muted)}
        {bars ? (
          data.map((v, i) => (
            <g key={i}>
              {line([x(i), y(0)], [x(i), y(v)], '#236779', false, Math.min(13, 200 / n))}
              {dot([x(i), y(v)], cyan, 4)}
            </g>
          ))
        ) : (
          <polyline
            fill="none"
            stroke={cyan}
            strokeWidth="2.4"
            points={data.map((v, i) => x(i) + ',' + y(v)).join(' ')}
          />
        )}
        {line([x(index), 21], [x(index), 195], amber, true)}
        <circle cx={x(index)} cy={y(current)} r="11" fill={amber} fillOpacity=".18" />
        {dot([x(index), y(current)], amber, 6)}
      </svg>
      <div className="studyScale">
        <span>
          区间最小{' '}
          <b>
            {display(low)} {unit}
          </b>
        </span>
        <span>
          最大{' '}
          <b>
            {display(high)} {unit}
          </b>
        </span>
      </div>
      <p>
        {meaning}{' '}
        {span < 1e-9
          ? '只改变当前横轴时，这项读数保持不变。可切换指标或横轴比较。'
          : '拖动图中橙点或参数滑杆可逐点核对。'}
      </p>
    </div>
  )
}

export function Factors({ jump }: Jump) {
  const { inputs, params, result, set, load, id, meta } = useStudy()
  const [axis, pick] = useState(meta.factors[0])
  const [metric, select] = useState(0)
  const [saved, pin] = useState<number[] | null>(null)
  const prev = saved && models[id](saved)
  const changed = saved
    ? params.flatMap((p, i) =>
        saved[i] === inputs[i]
          ? []
          : [p[0] + ' ' + setting(p, saved[i]) + ' → ' + setting(p, inputs[i])],
      )
    : []
  const extraStart = params.length - meta.extras.length
  function controls(indices: number[]) {
    return indices.map((i) => {
      const p = params[i],
        [name, min, max, , unit, step = 1] = p
      const x = inputs[i]
      return (
        <div key={i} className={'studyControl' + (i === axis ? ' focusFactor' : '')}>
          <div>
            {meta.factors.includes(i) ? (
              <button onClick={() => pick(i)} aria-pressed={i === axis} title="选为横轴">
                {name}
              </button>
            ) : (
              <span>{name}</span>
            )}
            <strong>{setting(p, x)}</strong>
          </div>
          {unit === 'branch' || unit === 'order' ? (
            <div className="studyButtons">
              {[0, 1].map((k) => (
                <button aria-pressed={x === k} key={k} onClick={() => set(i, k)}>
                  {setting(p, k)}
                </button>
              ))}
            </div>
          ) : (
            <input
              type="range"
              aria-label={'分析 · ' + name}
              aria-valuetext={setting(p, x)}
              min={min}
              max={max}
              step={step}
              value={x}
              onChange={(e) => set(i, +e.target.value)}
              style={{
                background:
                  'linear-gradient(to right,var(--cyan) ' +
                  (100 * (x - min)) / (max - min) +
                  '%,#343e4b 0)',
              }}
            />
          )}
        </div>
      )
    })
  }
  return (
    <section data-chapter="4" id={id + '/factors'} className="studyPanel panel reader article">
      <h2>
        <ChartNoAxesCombined />
        {meta.title}
      </h2>
      <p>{meta.description}</p>
      <div className="studyButtons studyPresets">
        {meta.presets.map(([name, values]) => (
          <button
            key={name}
            aria-pressed={inputs.every((x, i) => x === values[i])}
            onClick={() => load(values)}
          >
            {name}
          </button>
        ))}
        <button
          onClick={() => {
            load(params.map((p) => p[3]))
            select(0)
            pick(meta.factors[0])
            pin(null)
          }}
        >
          <RotateCcw size={14} />
          恢复默认
        </button>
      </div>
      <div className="studyMetrics">
        {meta.metrics.map(([name, unit], i) => (
          <button key={name} aria-pressed={i === metric} onClick={() => select(i)}>
            <span>{name}</span>
            <strong>
              {display(result.metrics[i])} <small>{unit}</small>
            </strong>
            {prev && <em>对照　{display(prev.metrics[i])}</em>}
          </button>
        ))}
      </div>
      <div className="studyGrid">
        <div>
          <div className="studyAxis">
            <label>
              横轴{' '}
              <select aria-label="扫描变量" value={axis} onChange={(e) => pick(+e.target.value)}>
                {meta.factors.map((i) => (
                  <option value={i} key={i}>
                    {params[i][0]}
                  </option>
                ))}
              </select>
            </label>
            <span>点击指标切换纵轴</span>
          </div>
          <Sweep axis={axis} metric={metric} />
          <div className="studyAction">
            <button onClick={() => pin([...inputs])}>
              <Pin size={14} />
              {saved ? '更新对照' : '固定当前读数'}
            </button>
            {saved && (
              <>
                <button onClick={() => load(saved)}>载入对照</button>
                <button onClick={() => pin(null)}>清除对照</button>
              </>
            )}
          </div>
          {prev && (
            <p className="studyCompare">
              {changed.length
                ? '相对对照，' +
                  changed.join('，') +
                  '。' +
                  meta.metrics[metric][0] +
                  '变化 ' +
                  display(result.metrics[metric] - prev.metrics[metric]) +
                  ' ' +
                  meta.metrics[metric][1] +
                  '。'
                : '已固定当前读数。更改参数或载入另一工况，查看差异。'}
            </p>
          )}
          <p className="studyInsight">{result.note}</p>
        </div>
        <div className="studyKnobs" role="group" aria-label="影响因素参数">
          <h3>
            <SlidersHorizontal size={16} />
            附加条件
          </h3>
          {controls(meta.extras.map((_, i) => extraStart + i))}
          <h3>与页首联动</h3>
          {controls(params.slice(0, extraStart).map((_, i) => i))}
        </div>
      </div>
      <div className="studyFooter">
        <button onClick={() => jump(0)}>
          返回页首实验 <ArrowUpRight size={15} />
        </button>
        <button onClick={() => jump(3)}>
          用 Python 复算 <ArrowDownRight size={15} />
        </button>
      </div>
      <h3>在实际工位怎么判断</h3>
      <p>{meta.practice}</p>
    </section>
  )
}
