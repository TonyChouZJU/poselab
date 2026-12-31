import { useState } from 'react'
import { Camera, MapPin, BrainCircuit, ScanLine, ArrowRight, Move3d } from 'lucide-react'
import { course, type Id } from '../curriculum'
import { MathBlock } from './Notation'

export function Introduction() {
  const [step, set] = useState(0)
  const [speed, move] = useState(800)
  const [delay, wait] = useState(80)
  const [predict, aim] = useState(false)
  const drift = (speed * delay) / 1000
  const target = 100 + drift,
    command = predict ? target : 100
  const error = target - command
  const x = (mm: number) => 45 + mm * 1.78
  const good = error <= 10
  const topics: { title: string; body: string; math: string; links: Id[] }[] = [
    {
      title: '相机看见的是什么？',
      body: '先把相机想成一张方格纸。相机把三维场景压成二维像素，画面上可以圈出盒子，却还不知道夹爪该移动多少毫米。本例像素向右增大，盒子中心在第 370 列，主点在第 320 列。两者相差 50 个像素。',
      math: 'u-c_x=370-320=50\\,\\mathrm{px}',
      links: ['camera', 'depth', 'attention'],
    },
    {
      title: '怎样把像素换成机器人能用的位置？',
      body: '深度相机又给出了距离。把横向像素差除以焦距 400 px，再乘以深度 800 mm，就得到水平位置。这里相机和机械臂的水平轴重合。真实设备需要标定，还要把观测推算到执行时刻。',
      math: 'X=\\frac{u-c_x}{f_x}Z=\\frac{50}{400}\\times800=100\\,\\mathrm{mm}',
      links: ['rotation', 'transform', 'calibration', 'timing'],
    },
    {
      title: '夹爪应该瞄准哪里？',
      body: '策略是一条根据观测选择动作的规则。最简单的策略直接瞄准照片中的位置。如果已知带速，另一条策略会预测盒子在动作生效时的位置。试着切换瞄准方式。机器人也可以从示范、奖励或预测模型中学到这样的规则。',
      math: 'X_{\\rm target}=100+' + speed + '\\times ' + delay + '/1000=' + target + '\\,\\mathrm{mm}',
      links: ['gradient', 'cloning', 'reinforcement', 'world', 'vla', 'skills'],
    },
    {
      title: '有了目标，怎样让关节动起来？',
      body: '电机会带动关节转动。先根据目标求一组关节角，再选择不碰障碍物的路径，为每个时刻安排位置和速度，最后用反馈控制跟踪。这张俯视示意图只保留一维位置，并假设实际夹爪能准时到达指令位置。',
      math: 'X_{\\rm command}=' + command + '\\,\\mathrm{mm}',
      links: ['workspace', 'fk', 'ik', 'constraints', 'astar', 'control'],
    },
    {
      title: '指令发出后如何确认结果？',
      body: '本例允许夹爪中心与目标相差 10 mm。若超出范围，就需要重新观测或重新规划。即使横向对齐，还要检查实际接触、夹持力、是否滑落以及最终落点。把执行结果重新交给决策过程，就是闭环。',
      math: '|X_{\\rm target}-X_{\\rm command}|=' + error + '\\,\\mathrm{mm}',
      links: ['feedback', 'contact', 'agent', 'threshold', 'evaluation', 'placement'],
    },
  ]
  const topic = topics[step]
  const center = x(command)
  return (
    <div className="overview primer">
      <h1>机器人怎样抓住移动的盒子？</h1>
      <p>
        具身机器人通过传感器观察环境，用身体执行动作，再根据结果调整下一步。假设相机刚拍到传送带上的盒子，夹爪要过一段时间才能落下。试试只看原位置会发生什么。
      </p>
      <div className="primerView panel">
        <div>
          <h2>
            传送带俯视图 <small>单位 mm</small>
          </h2>
          <svg
            viewBox="0 0 660 245"
            role="img"
            aria-label={'盒子中心 ' + target + ' 毫米，夹爪瞄准 ' + command + ' 毫米'}
          >
            <rect x="14" y="54" width="632" height="121" rx="10" fill="#192638" stroke="#52667e" />
            {Array.from({ length: 21 }, (_, i) => (
              <path key={i} d={'M' + (28 + 30 * i) + ' 60v109'} stroke="#314258" strokeWidth="2" />
            ))}
            <path d="M445 26h157l-10 -6m10 6l-10 6" stroke="#859bb4" fill="none" strokeWidth="2" />
            <text x="435" y="32" textAnchor="end" fill="#a6bed8">
              {speed} mm/s
            </text>
            <rect
              x={x(100) - 44.5}
              y="76"
              width="89"
              height="77"
              fill="none"
              stroke="#c5d4e8"
              strokeWidth="2"
              strokeDasharray="6 5"
            />
            <rect
              x={x(target) - 44.5}
              y="76"
              width="89"
              height="77"
              rx="3"
              fill="#225969"
              stroke="#52e5fa"
              strokeWidth="2"
            />
            <path d={'M' + x(target) + ' 77v76'} stroke="#4bcbe6" strokeDasharray="2 4" />
            <circle cx={x(target)} cy="114.5" r="6" fill="#52e5fa" />
            <path
              d={'M' + (center - 26) + ' 74v-9h52v9m-52 81v9h52v-9'}
              stroke="#ffb569"
              strokeWidth="6"
              fill="none"
            />
            <path d={'M' + center + ' 43v139'} stroke="#ffbc77" strokeWidth="2" strokeDasharray="5 5" />
            {Array.from({ length: 7 }, (_, i) => (
              <g key={i}>
                <path d={'M' + x(i * 50) + ' 184v10'} stroke="#8195ad" />
                <text x={x(i * 50)} y="218" textAnchor="middle" fill="#9cb1ca">
                  {i * 50}
                </text>
              </g>
            ))}
          </svg>
          <div className="drawingKey">
            <span>拍照时的位置</span>
            <span>落爪时的盒子</span>
            <span>夹爪</span>
          </div>
        </div>
        <div className="tune">
          <label>
            输送带速度 <b>{speed} mm/s</b>
            <input
              aria-label="输送带速度"
              type="range"
              min={0}
              max={1000}
              step={50}
              value={speed}
              onChange={(e) => move(+e.target.value)}
            />
          </label>
          <label>
            动作延迟 <b>{delay} ms</b>
            <input
              aria-label="动作延迟"
              type="range"
              min={0}
              max={180}
              step={10}
              value={delay}
              onChange={(e) => wait(+e.target.value)}
            />
          </label>
          <div className="aim">
            {['瞄准原位置', '提前瞄准'].map((name, i) => (
              <button key={i} onClick={() => aim(Boolean(i))} aria-pressed={+predict === i}>
                {name}
              </button>
            ))}
          </div>
          <div className={'offset ' + (good ? 'ok' : '')} role="status">
            {good ? '横向对齐' : '超出容差'} · 相差 {error} mm
          </div>
          <p>
            盒子在 {delay} ms 内移动了 {drift} mm。这里允许的偏差是 10 mm。
          </p>
        </div>
      </div>
      <h2>一次抓取中的五个环节</h2>
      <section className="panel article reader loop">
        <div className="phases">
          {[Camera, MapPin, BrainCircuit, Move3d, ScanLine].map((Icon, i) => (
            <button key={i} aria-pressed={i === step} onClick={() => set(i)}>
              <Icon size={16} />
              {['感知', '定位', '决策', '运动', '反馈'][i]}
            </button>
          ))}
        </div>
        <h3>{topic.title}</h3>
        <p>{topic.body}</p>
        <MathBlock s={topic.math} />
        <div className="quickLinks">
          {topic.links.map((id) => (
            <a key={id} href={'#' + id}>
              {course[id].name}
              <ArrowRight size={14} />
            </a>
          ))}
        </div>
      </section>
    </div>
  )
}
