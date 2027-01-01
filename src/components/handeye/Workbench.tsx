import { useState, useEffect, useMemo, useImperativeHandle, type RefObject } from 'react'
import {
  ScanLine,
  SlidersHorizontal,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  ArrowDownRight,
} from 'lucide-react'
import { Viewport } from '../Lab'
import { MathBlock } from '../Notation'
import {
  profileNames,
  defaults,
  robot,
  pixels,
  type Profile,
  type Capture,
} from '../../experiments/handeye/solve'
import { matrix } from '../../experiments/readouts'
import { rows, origin } from '../../experiments/spatial'
import { MountSwitch, Range, num, poseName, useSession } from './Session'

const stages = ['工位采集', '角点检测', 'PnP 位姿', '六维外参']
const cornerNames = ['亚像素', '整数基线', '理想投影']
const xy = (a: number[], i: number) => num(a[2 * i]) + ', ' + num(a[2 * i + 1])
const xyz = (a: number[]) => a.map((v) => num(v, 1)).join(', ')

// One lossless image sequence per motion profile. Vite inlines all four in the offline build.
const pictures = {
  wide: () => import('../../experiments/handeye/wide.json'),
  narrow: () => import('../../experiments/handeye/narrow.json'),
  single: () => import('../../experiments/handeye/single.json'),
  slide: () => import('../../experiments/handeye/slide.json'),
}
function BoardPhoto({ thumb = false }: { thumb?: boolean }) {
  const {
    settings: { profile },
    frame,
  } = useSession()
  const [source, load] = useState<{ profile: Profile; images: string[] }>()
  useEffect(() => {
    let active = true
    pictures[profile]()
      .then(({ default: images }) => {
        if (active) load({ profile, images })
      })
      .catch(() => {
        if (active) load({ profile, images: [] })
      })
    return () => {
      active = false
    }
  }, [profile])
  const src = source?.profile === profile && source.images[frame]
  if (!src) {
    const message = source?.profile === profile ? '图像加载失败，请刷新' : '加载棋盘…'
    return thumb ? (
      <span>{message}</span>
    ) : (
      <text x={10} y={28} fill="white">
        {message}
      </text>
    )
  }
  const url = 'data:image/webp;base64,' + src
  return thumb ? <img src={url} alt="本帧棋盘格" /> : <image href={url} width="640" height="480" />
}
function ImageView({
  shot,
  selected,
  onSelect,
  showPnP = false,
}: {
  shot: Capture
  selected: number
  onSelect: (i: number) => void
  showPnP?: boolean
}) {
  const { uv, reprojected } = shot
  return (
    <svg
      className="heImage"
      viewBox="0 0 640 480"
      aria-label="棋盘格与 35 个检测点，点击选点"
      role="img"
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        const x = ((e.clientX - r.left) * 640) / r.width,
          y = ((e.clientY - r.top) * 480) / r.height
        let best = Infinity
        let index = 0
        for (let i = 0; i < 35; i++) {
          const d = Math.hypot(uv[2 * i] - x, uv[2 * i + 1] - y)
          if (d < best) {
            best = d
            index = i
          }
        }
        onSelect(index)
      }}
    >
      <BoardPhoto />
      {Array.from({ length: 35 }, (_, i) => {
        const x = uv[i * 2],
          y = uv[i * 2 + 1]
        return (
          <g key={i}>
            {showPnP && (
              <line
                x1={x}
                y1={y}
                x2={x + 10 * (reprojected[2 * i] - x)}
                y2={y + 10 * (reprojected[2 * i + 1] - y)}
                stroke="#ef4e66"
                strokeWidth="3"
              />
            )}
            <circle cx={x} cy={y} r="4.5" fill="#21c3fa" stroke="#133d52" strokeWidth="2" />
            {i === selected && (
              <circle cx={x} cy={y} r="14" stroke="#ff8d15" strokeWidth="5" fill="none" />
            )}
          </g>
        )
      })}
    </svg>
  )
}

function Pixels({ shot }: { shot: Capture }) {
  const { settings, set, stage } = useSession()
  const [index, pick] = useState(9)
  const isPnP = stage === 2
  const j = index * 2,
    k = j + 1
  const { uv, ideal, coarse, sub, reprojected } = shot
  const [ox, oy] = [ideal[j], ideal[k]]
  const radius = Math.max(2.3, Math.ceil(Math.max(Math.abs(uv[j] - ox), Math.abs(uv[k] - oy)) + 0.25))
  return (
    <div className="heInspect">
      <div className="heInspectTitle">
        <ScanLine size={17} />
        {isPnP ? '重投影 · 残差向量放大 10 倍' : '8 × 6 方格 · 7 × 5 内角点'}
      </div>
      <div className="heInspection">
        <div>
          <ImageView shot={shot} selected={index} onSelect={pick} showPnP={isPnP} />
          <div className="heIndex">
            <button aria-label="上一个角点" onClick={() => pick((index + 34) % 35)}>
              <ChevronLeft size={17} />
            </button>
            点 {index + 1} / 35
            <button aria-label="下一个角点" onClick={() => pick((index + 1) % 35)}>
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
        <div className="hePixelData">
          {isPnP ? (
            <>
              <b>板 → 相机 · 本帧</b>
              <span>
                平移误差 <strong>{num(shot.pnpError.mm, 3)} mm</strong>
              </span>
              <span>
                转角误差 <strong>{num(shot.pnpError.deg, 3)}°</strong>
              </span>
              <span>
                重投影 RMS <strong>{num(shot.rms, 3)} px</strong>
              </span>
            </>
          ) : (
            <>
              <b>点 {index + 1} · 以理想位置为中心</b>
              <svg
                className="heLoup"
                viewBox={[-2 * radius, -radius, 4 * radius, 2 * radius].join(' ')}
                role="img"
                aria-label="局部像素网格，每格一个像素"
              >
                {Array.from({ length: 25 }, (_, i) => (
                  <path
                    key={i}
                    d={'M' + (i - 12) + ' -6 v12 M-12 ' + (i - 12) + 'h24'}
                    stroke="#31455c"
                    strokeWidth={0.025}
                  />
                ))}
                {[coarse, sub, uv].map((p, i) => (
                  <circle
                    key={i}
                    cx={p[j] - ox}
                    cy={p[k] - oy}
                    r={[0.17, 0.115, 0.065][i]}
                    fill={['#ffb463', '#50daf6', '#f3788b'][i]}
                  />
                ))}
                <path d="M-.18 0h.36 M0 -.18v.36" stroke="white" strokeWidth={0.035} />
              </svg>
              <span>
                整数 <strong style={{ color: '#ffb463' }}>{xy(coarse, index)}</strong>
              </span>
              <span>
                精修 <strong>{xy(sub, index)}</strong>
              </span>
            </>
          )}
          <span>
            输入 <strong style={{ color: '#f3788b' }}>{xy(uv, index)}</strong>
          </span>
          {isPnP && (
            <span>
              投影 <strong>{xy(reprojected, index)}</strong>
            </span>
          )}
        </div>
      </div>
      {isPnP ? (
        <div className="hePoseLine">
          t = ({xyz(origin(shot.H).toArray())}) mm　·　点击图中角点核对坐标
        </div>
      ) : (
        <div className="heChoice" role="group" aria-label="送入 PnP 的角点">
          {cornerNames.map((name, i) => (
            <button key={name} onClick={() => set({ corners: i })} aria-pressed={i === settings.corners}>
              {name}
            </button>
          ))}
        </div>
      )}
      <p>
        {isPnP
          ? '蓝点为观测。红线从观测指向估计位姿的投影。用所有 35 对点共同求 H，不能把某个点的偏差直接当成平移误差。'
          : '点击棋盘选点。放大图每格 1 px，白色十字为理想投影。选择角点来源，再叠加像素噪声，红点是最终送入 PnP 的坐标。'}
      </p>
    </div>
  )
}

function Matrices({ shot }: { shot: Capture }) {
  const { settings, result } = useSession()
  const [key, pick] = useState(0)
  const wrist = settings.mode === 'wrist'
  const items = [
    ['估计 X', result.estimate, poseName(wrist)],
    ['真值 X', result.X, poseName(wrist)],
    ['手腕 G', shot.G, '基座 ← 手腕'],
    ['输入 F', shot.F, wrist ? '基座 ← 手腕' : '手腕 ← 基座'],
    ['PnP H', shot.H, '相机 ← 棋盘'],
  ] as const
  const [title, m, direction] = items[key]
  return (
    <div className="heInspect heSolution">
      <div className="heChoice">
        {items.map(([name], i) => (
          <button key={name} aria-pressed={i === key} onClick={() => pick(i)}>
            {name}
          </button>
        ))}
      </div>
      <strong>
        {title}　·　{direction}
      </strong>
      {m ? (
        <MathBlock s={matrix(rows(m))} />
      ) : (
        <p className="heWarn">当前运动不能唯一确定 X。切换到多轴采集。</p>
      )}
      <div className="hePoseLine">
        平移系数矩阵的奇异值　{result.singular.map((v) => num(v, 3)).join('　')}
      </div>
      <p>
        共 {(settings.n * (settings.n - 1)) / 2} 对相对运动，名义平移方程秩 {result.rank} / 3。
        {wrist
          ? 'F 直接取 G，固定板在基座系中不动。'
          : '求逆 G 得到 F，随手腕运动的板在手腕系中不动。'}{' '}
        所有矩阵的平移列单位为 mm。
      </p>
    </div>
  )
}

function Stats({ jump }: { jump: () => void }) {
  const {
    result: { rms, quality: q },
  } = useSession()
  const metrics = [
    ['重投影 RMS', rms, 'px'],
    ['外参平移误差', q?.mm, 'mm'],
    ['外参转角误差', q?.deg, '°'],
    ['留出帧原点散布', q?.held, 'mm'],
  ] as const
  return (
    <div className="heStats panel">
      {metrics.map(([name, value, unit]) => (
        <div key={name}>
          <span>{name}</span>
          <strong>
            {value === undefined ? '—' : num(value, 3)} <small>{unit}</small>
          </strong>
        </div>
      ))}
      <button onClick={jump}>
        对比 30 次试验 <ArrowDownRight size={16} />
      </button>
    </div>
  )
}

function Settings() {
  const { settings: s, result, set, setFrame } = useSession()
  const [mm, angle] = robot[s.robot]
  return (
    <section className="heControls panel">
      <div className="controlHead">
        <h2>
          <SlidersHorizontal />
          采集参数
        </h2>
        <button
          onClick={() => {
            set(defaults)
            setFrame(0)
          }}
        >
          <RotateCcw size={14} />
          恢复默认
        </button>
      </div>
      <div className="heProfile">
        <span>姿态分布</span>
        <div>
          {(Object.keys(profileNames) as Profile[]).map((key) => (
            <button key={key} aria-pressed={s.profile === key} onClick={() => set({ profile: key })}>
              {profileNames[key]}
            </button>
          ))}
        </div>
      </div>
      <Range
        name="采集帧数"
        min={3}
        max={24}
        value={s.n}
        display={s.n + ' 帧'}
        onValue={(n) => set({ n })}
      />
      <Range
        name="角点噪声 σ"
        max={pixels.length - 1}
        value={s.pixel}
        display={pixels[s.pixel] + ' px'}
        onValue={(pixel) => set({ pixel })}
      />
      <Range
        name="手腕噪声 σ"
        max={robot.length - 1}
        value={s.robot}
        display={mm + ' mm / ' + angle + '°'}
        onValue={(robot) => set({ robot })}
      />
      <div className="hePresets">
        <button onClick={() => set({ corners: 2, pixel: 0, robot: 0 })}>理想无噪声</button>
        <button onClick={() => set({ corners: 0, pixel: 2, robot: 1 })}>加入测量噪声</button>
      </div>
      <p className={result.rank < 3 ? 'heWarn' : ''}>
        {result.rank < 3
          ? (result.rank === 0 ? '纯平移无法辨识安装平移。' : '仅绕一个轴旋转，沿该轴的平移不可观。') +
            '增加相同类型的帧无法补足缺失的方向。'
          : s.profile === 'narrow'
            ? '倾斜幅度缩至大角度组的 9%，旋转轴近似平行。试着保持帧数不变，切回多轴采集。'
            : 'PnP 输入为' +
              cornerNames[s.corners] +
              '角点。噪声按轴独立添加。增加帧数时保留已有样本，方便对照。'}
      </p>
    </section>
  )
}

const rigValues = [75, 20, 68]
export function Workbench({ jump, record }: { jump: () => void; record: RefObject<string> }) {
  const { settings: s, result, frame, setFrame, stage, setStage } = useSession()
  const [play, run] = useState(false)
  useEffect(() => run(false), [stage, s])
  const shot = result.measured[frame]
  const wrist = s.mode === 'wrist'
  const sequence = useMemo(
    () => ({ mode: s.mode, frame: shot, samples: result.measured }),
    [s.mode, shot, result],
  )
  useImperativeHandle(record, () => {
    const q = result.quality
    const [mm, angle] = robot[s.robot]
    return (
      [
        '【六自由度标定 · ' + (wrist ? '眼在手上' : '眼在手外') + '】',
        [
          profileNames[s.profile],
          s.n + ' 帧',
          cornerNames[s.corners],
          '角点 σ ' + pixels[s.pixel] + ' px',
          '手腕 σ ' + mm + ' mm / ' + angle + '°',
        ].join('，'),
        '重投影 RMS ' + num(result.rms, 3) + ' px',
        q
          ? poseName(wrist) +
            '　平移误差 ' +
            num(q.mm, 3) +
            ' mm，转角误差 ' +
            num(q.deg, 3) +
            '°，留出帧原点散布 ' +
            num(q.held, 3) +
            ' mm'
          : '运动退化，平移方程秩 ' + result.rank + ' / 3',
      ].join('\n') + '\n'
    )
  }, [result, s, wrist])
  useEffect(() => {
    if (!play) return
    const timer = setTimeout(() => setFrame((frame + 1) % s.n), 850)
    return () => clearTimeout(timer)
  }, [play, frame, s.n, setFrame])
  return (
    <div className="heLab">
      <div className="heIntro">
        <MountSwitch />
        <div>
          {wrist ? '相机随手腕运动，棋盘固定在桌面。' : '相机固定在工位，棋盘刚性安装在手腕上。'}
          <b>求 {poseName(wrist)}</b>
        </div>
      </div>
      <div className="lab heGrid">
        <section className="heBoard panel">
          <div className="heStages" role="group" aria-label="标定步骤">
            {stages.map((name, i) => (
              <button key={name} aria-pressed={i === stage} onClick={() => setStage(i)}>
                <span>0{i + 1}</span>
                {name}
              </button>
            ))}
          </div>
          {stage === 0 ? (
            <div className="heView">
              <Viewport
                id="calibration"
                focus={-1}
                values={rigValues}
                onPick={() => {}}
                sequence={sequence}
              />
              <button className="heThumb" onClick={() => setStage(1)} aria-label="查看本帧角点">
                <BoardPhoto thumb />
                <span>相机画面 ↗</span>
              </button>
            </div>
          ) : stage === 3 ? (
            <Matrices shot={shot} />
          ) : (
            <Pixels shot={shot} />
          )}
          <div className="heScrub">
            <button aria-label={play ? '暂停采集回放' : '播放采集回放'} onClick={() => run(!play)}>
              {play ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <input
              aria-label="查看采集帧"
              type="range"
              min="1"
              max={s.n}
              value={frame + 1}
              onChange={(e) => {
                run(false)
                setFrame(+e.target.value - 1)
              }}
            />
            <span>
              第 {frame + 1} / {s.n} 帧
            </span>
          </div>
        </section>
        <Settings />
      </div>
      <Stats jump={jump} />
    </div>
  )
}
