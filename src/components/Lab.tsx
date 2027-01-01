import { isExperiment } from '../experiments'
import { CaptureTabs, CaptureInfo, CalibrationPresets } from './Calibration'
import { Experiment } from './Experiment'
import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  Box,
  ChevronDown,
  Check,
  Crosshair,
  Dice5,
  Expand,
  Layers,
  Mouse,
  Pause,
  Play,
  RotateCcw,
  Shrink,
  SlidersHorizontal,
} from 'lucide-react'
import { course, initial, type Id, type Param } from '../curriculum'
import { makeViewer, views } from '../three/viewer'
import { pinhole } from '../experiments/spatial'

type Values = { id: Id; values: number[] }

function Sensor({ id, values, onPick }: Values & { onPick: (q: number[]) => void }) {
  const [minimized, hide] = useState(false)
  const isDepth = id === 'depth'
  const { u, v, inside } = isDepth ? { u: values[0], v: values[1], inside: true } : pinhole(values)
  return (
    <div className="sensor">
      <button onClick={() => hide(!minimized)} aria-expanded={!minimized}>
        {isDepth ? '深度图 · 点选' : '成像平面'}
        <ChevronDown size={13} />
      </button>
      {!minimized && (
        <>
          <svg
            viewBox="0 0 640 480"
            className={isDepth ? 'sampling' : ''}
            role="img"
            aria-label={isDepth ? '深度图，近处较亮' : '像素投影'}
            onPointerDown={(e) => {
              if (!isDepth) return
              const r = e.currentTarget.getBoundingClientRect()
              onPick([
                Math.max(0, Math.min(639, Math.floor(((e.clientX - r.left) * 640) / r.width))),
                Math.max(0, Math.min(479, Math.floor(((e.clientY - r.top) * 480) / r.height))),
                ...values.slice(2),
              ])
            }}
          >
            <defs>
              <radialGradient id="hemisphere">
                {Array.from({ length: 25 }, (_, i) => {
                  const t = i / 24
                  return (
                    <stop
                      key={i}
                      offset={t}
                      stopColor={'hsl(204 24% ' + (70 + 25 * Math.sqrt(1 - t * t)) + '%)'}
                    />
                  )
                })}
              </radialGradient>
              <linearGradient id="slope">
                <stop stopColor="hsl(204 24% 57.5%)" />
                <stop offset="1" stopColor="hsl(204 24% 38.5%)" />
              </linearGradient>
              <pattern id="pixels" width="80" height="80" patternUnits="userSpaceOnUse">
                <path d="M0 80V0H80" stroke="#39475b" strokeWidth="5" fill="none" />
              </pattern>
            </defs>
            {isDepth ? (
              <>
                <rect width="640" height="480" fill="hsl(204 24% 5%)" />
                <circle cx="230" cy="210" r="100" fill="url(#hemisphere)" />
                <rect x="350" y="110" width="190" height="260" fill="url(#slope)" />
              </>
            ) : (
              <>
                <rect width="640" height="480" fill="url(#pixels)" />
                <path
                  d={'M0 ' + values[3] + 'h640 M' + values[2] + ' 0v480'}
                  stroke="#4bdaf9"
                  strokeDasharray="17 12"
                  strokeWidth="4"
                />
              </>
            )}
            {inside && (
              <circle
                cx={u}
                cy={v}
                r="17"
                fill={isDepth ? '#f14e65' : '#ffac55'}
                stroke="white"
                strokeWidth="5"
              />
            )}
          </svg>
          <span>{inside ? '(' + u.toFixed(0) + ', ' + v.toFixed(0) + ') px' : '超出画幅'}</span>
        </>
      )}
    </div>
  )
}
import type { Sequence } from '../three/calibration'
export function Viewport({
  sequence,
  id,
  values,
  onPick,
  focus,
}: Values & { onPick: (q: number[]) => void; focus: number; sequence?: Sequence }) {
  const host = useRef<HTMLDivElement>(null)
  const overlay = useRef<SVGSVGElement>(null)
  const viewer = useRef<ReturnType<typeof makeViewer> | null>(null)
  const [layers, setLayers] = useState([true, true, true])
  const [menu, setMenu] = useState('')
  const [full, setFull] = useState(false)
  const [failed, setFailed] = useState(false)
  const [mode, selectMode] = useState(2)
  const [view, setView] = useState(0)
  const layersText = ['地面网格', '坐标轴', '场景标注']
  useEffect(() => {
    try {
      viewer.current = makeViewer(host.current!, overlay.current!)
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
    return () => viewer.current?.close()
  }, [])
  useEffect(() => {
    if (!isExperiment(id))
      viewer.current?.update(id, values, layers[0], layers[1], layers[2], focus, mode, sequence)
  }, [id, values, layers, focus, mode, sequence])
  useEffect(() => {
    setView(0)
    selectMode(2)
    setMenu('')
  }, [id, sequence?.mode])
  useEffect(() => {
    function exit(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenu('')
        setFull(false)
      }
    }
    window.addEventListener('keydown', exit)
    return () => window.removeEventListener('keydown', exit)
  }, [])
  function toView(i: number) {
    setMenu('')
    setView(i)
    viewer.current?.setView(i)
  }
  return (
    <section
      className={
        'scene panel' +
        (sequence ? ' rigScene' : id === 'calibration' ? ' calScene' : '') +
        (full ? ' full' : '')
      }
      aria-label="3D 交互视图"
    >
      <div className="viewport" ref={host} onPointerDown={() => setMenu('')}>
        <svg ref={overlay} aria-hidden="true" />
      </div>
      {failed && <div className="error">3D 视图需要 WebGL 2，请在浏览器中启用硬件加速并刷新页面。</div>}
      <div className="sceneHead">
        <h2>
          <Box />
          {sequence ? '采集工位' : '3D 交互视图'}
        </h2>
        <div className="toolset">
          <button className="viewpick" onClick={() => setMenu(menu === 'view' ? '' : 'view')}>
            {views[view]}
            <ChevronDown size={14} />
          </button>
          <button title="复位视角" aria-label="复位视角" onClick={() => toView(0)}>
            <Crosshair />
          </button>
          <button
            title={full ? '退出全屏' : '全屏视图'}
            aria-label={full ? '退出全屏' : '全屏视图'}
            onClick={() => {
              setFull(!full)
              setMenu('')
            }}
          >
            {full ? <Shrink /> : <Expand />}
          </button>
          {menu === 'view' && (
            <div className="popover">
              {views.map((v, i) => (
                <button key={v} onClick={() => toView(i)}>
                  {v}
                  {i === view && <Check />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {(id === 'depth' || id === 'camera') && <Sensor key={id} {...{ id, values, onPick }} />}
      {sequence ? (
        <div className="rigCaption">
          {sequence.mode === 'wrist' ? '青点 · 各帧相机光心' : '橙点 · 各帧棋盘中心'}
        </div>
      ) : id === 'calibration' ? (
        <>
          <CaptureTabs mode={mode} select={selectMode} />
          <CaptureInfo mode={mode} values={values} />
        </>
      ) : (
        <div className="hint">
          <Mouse size={15} />
          拖动旋转
          <span />
          滚轮缩放
          <span />
          右键平移
        </div>
      )}
      <button
        className={'layers' + (menu === 'layers' ? ' on' : '')}
        title="图层设置"
        aria-label="图层设置"
        onClick={() => setMenu(menu === 'layers' ? '' : 'layers')}
      >
        <Layers size={17} />
      </button>
      {menu === 'layers' && (
        <div className="popover layerMenu">
          {layersText.map((t, i) => (
            <button key={t} onClick={() => setLayers(layers.map((v, j) => (i === j ? !v : v)))}>
              {t}
              {layers[i] && <Check />}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

function Slider({
  param,
  index,
  value,
  change,
  joint,
  highlight,
}: {
  param: Param
  index: number
  value: number
  change: (v: number) => void
  joint: boolean
  highlight: (i: number) => void
}) {
  const [name, min, max, , unit = '', step = 1] = param
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft !== null && draft.trim() !== '' && Number.isFinite(+draft))
      change(Math.min(max, Math.max(min, +(Math.round((+draft - min) / step) * step + min).toFixed(6))))
    setDraft(null)
  }
  return (
    <div
      className="slider"
      onFocus={() => joint && highlight(index)}
      onBlur={() => joint && highlight(-1)}
    >
      <div className="legend">
        <label htmlFor={'range' + index}>
          {joint && <b>J{index + 1}</b>}
          {name}
        </label>
        {unit !== 'branch' && (
          <div className="number">
            <input
              aria-label={name + '数值'}
              type="text"
              inputMode="decimal"
              value={draft ?? (step < 1 ? value.toFixed(2) : value)}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
                if (e.key === 'Escape') setDraft(null)
              }}
            />
            <span>{unit}</span>
          </div>
        )}
      </div>
      {unit === 'branch' ? (
        <div className="seg">
          {['肘角为正', '肘角为负'].map((t, i) => (
            <button key={t} className={value === i ? 'on' : ''} onClick={() => change(i)}>
              {t}
            </button>
          ))}
        </div>
      ) : (
        <input
          type="range"
          aria-label={name}
          id={'range' + index}
          value={value}
          min={min}
          max={max}
          step={step}
          style={{
            background:
              'linear-gradient(to right,var(--cyan) ' +
              (100 * (value - min)) / (max - min) +
              '%, #343e4b 0)',
          }}
          onChange={(e) => change(+e.target.value)}
        />
      )}
    </div>
  )
}
export function Lab({
  id,
  values,
  update,
  revision,
}: { revision: number; update: (v: number[]) => void } & Values) {
  const lesson = course[id]
  const [focus, highlight] = useState(-1)
  const [playing, play] = useState(false)
  const animation = useRef<number>(0)
  const last = useRef(values)
  last.current = values
  useEffect(() => {
    play(false)
    highlight(-1)
  }, [id, revision])
  useEffect(() => {
    if (!playing) return
    const start = performance.now(),
      base = last.current
    let prev = 0
    function animate(now: number) {
      if (now - prev > 40) {
        const t = (now - start) / 1000
        prev = now
        update(
          lesson.params.map(([, min, max, , , step = 1], i) => {
            if (id === 'calibration' && i < 2) return base[i]
            const [center, amplitude] =
              id === 'fk'
                ? [
                    [30, 46],
                    [-16, 20],
                    [92, 23],
                    [0, 41],
                    [55, 22],
                    [30, 70],
                  ][i]
                : [(max + min) / 2, (max - min) * 0.4]
            const target = center + amplitude * Math.sin(t * (0.72 + i * 0.08) + i)
            const raw = base[i] + (target - base[i]) * Math.min(1, t / 1.3)
            return +(min + Math.round((raw - min) / step) * step).toFixed(6)
          }),
        )
      }
      animation.current = requestAnimationFrame(animate)
    }
    animation.current = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(animation.current)
  }, [playing, id, lesson, update])
  function set(v: number[]) {
    play(false)
    update(v)
  }
  function random() {
    set(
      lesson.params.map(([, lo, hi, , , s = 1], i) => {
        const [min, max] =
          id === 'fk'
            ? [
                [0, 80],
                [-45, 0],
                [70, 110],
                [-60, 60],
                [25, 88],
                [-90, 90],
              ][i]
            : [lo, hi]
        return +(min + Math.round((Math.random() * (max - min)) / s) * s).toFixed(6)
      }),
    )
  }
  return (
    <div className="lab">
      {isExperiment(id) ? (
        <Experiment key={id} id={id} values={values} change={set} />
      ) : (
        <Viewport id={id} values={values} onPick={set} focus={focus} />
      )}
      <section className="panel controls">
        <div className="controlHead">
          <h2>
            <SlidersHorizontal />
            {lesson.control}
          </h2>
          <button onClick={() => set(initial(id))}>
            <RotateCcw size={15} />
            重置
          </button>
        </div>
        <div className="sliders" key={id}>
          {lesson.params.map((param, index) => (
            <Slider
              key={index}
              joint={id === 'fk'}
              {...{ param, index, highlight }}
              value={values[index]}
              change={(v) => set(values.map((u, i) => (i === index ? v : u)))}
            />
          ))}
        </div>
        {id === 'calibration' && <CalibrationPresets values={values} change={set} />}
        {lesson.params.length < 5 && (
          <div className="experiment">
            <Activity size={16} />
            {lesson.task}
          </div>
        )}
        <div className="actions">
          <button className="primary" onClick={() => play(!playing)}>
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
            {playing ? '暂停演示' : '播放演示'}
          </button>
          <button className="outline" onClick={random}>
            <Dice5 />
            {id === 'fk' || id === 'pose' ? '随机姿态' : '随机参数'}
          </button>
        </div>
      </section>
    </div>
  )
}
