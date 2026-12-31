import { Checker } from './diagrams/handEye'
import { Matrix4 } from 'three'
import { useState } from 'react'
import { boardPixel, checker, handEye, rows } from '../experiments/spatial'
import { captureModes } from '../three/calibration'
import { matrix } from '../experiments/readouts'
import { MathBlock } from './Notation'

export function CaptureTabs({ mode, select }: { mode: number; select: (mode: number) => void }) {
  return (
    <div className="captureTabs" role="group" aria-label="手眼标定视图">
      {captureModes.map((name, i) => (
        <button key={name} onClick={() => select(i)} aria-pressed={i === mode}>
          {name}
        </button>
      ))}
    </div>
  )
}
export function CaptureInfo({ mode, values }: { mode: number; values: number[] }) {
  const p = handEye(values)
  if (mode < 2) {
    const H = mode === 0 ? p.Hi : p.Hj
    const [u, v] = boardPixel(H, checker.cols / 2, checker.rows / 2)
    return (
      <>
        <div className="boardPhoto">
          <svg viewBox="0 0 640 480" role="img" aria-label="腕部相机投影">
            <Checker H={H} color={mode === 0 ? '#50daf6' : '#ffaf58'} />
          </svg>
          <span>
            板心 ({u.toFixed(0)}, {v.toFixed(0)}) px
          </span>
        </div>
        <div className="captureInfo">合成观测 · 仅随采集姿态变化</div>
      </>
    )
  }
  return (
    <div className="captureInfo">
      {mode === 2 ? (
        <>
          <b>GᵢXHᵢ</b> 与 <em>GⱼXHⱼ</em> · 板心相距 {p.boardError.toFixed(2)} mm
        </>
      ) : (
        <>
          <b>AX</b> 与 <em>XB</em> · 相距 {p.error.toFixed(2)} mm / {p.angle.toFixed(2)}°
        </>
      )}
    </div>
  )
}

export function ChainMatrices({ values }: { values: number[] }) {
  const [step, pick] = useState(4)
  const p = { ...handEye(values), identity: new Matrix4() }
  const sets = [
    ['末端 G', 'G_i', 'Gi', 'G_j', 'Gj'],
    ['观测 H', 'H_i', 'Hi', 'H_j', 'Hj'],
    ['重建板', 'G_i X H_i', 'boardI', 'G_j X H_j', 'boardJ'],
    ['相对运动', 'A', 'A', 'B', 'B'],
    ['AX 与 XB', 'AX', 'left', 'XB', 'right'],
    ['残差 E', 'E', 'residual', 'I_4', 'identity'],
  ] as const
  const [, a, keyA, b, keyB] = sets[step]
  return (
    <>
      <div className="stepTabs chainTabs">
        {sets.map(([name], i) => (
          <button
            key={name}
            className={step === i ? 'on' : ''}
            aria-pressed={step === i}
            onClick={() => pick(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="formulas">
        <MathBlock s={a + '=' + matrix(rows(p[keyA]))} />
        <MathBlock s={b + '=' + matrix(rows(p[keyB]))} />
      </div>
    </>
  )
}

export function CalibrationPresets({
  values,
  change,
}: {
  values: number[]
  change: (q: number[]) => void
}) {
  return (
    <div className="calPresets">
      <button onClick={() => change([75, 20, values[2]])}>代入真值</button>
      <button onClick={() => change([85, 20, values[2]])}>偏移多估 10 mm</button>
    </div>
  )
}

const interfaces = [
  {
    tab: 'VLA 直接控制',
    result: '推理接口可以不传手眼矩阵 X',
    signals: ['图像与指令', 'OpenVLA', '机器人动作'],
    text: 'OpenVLA 的示例把图像和指令交给模型，再按 BridgeData 的统计量恢复动作尺度。如果部署视角与示教相匹配，动作也已按控制器约定的坐标系表达，推理调用可以不传手眼矩阵。策略可能从示教中学到特定视角与动作之间的对应，但没有因此给出可供其他模块使用的外参。',
    link: 'OpenVLA · predict_action 示例',
    url: 'https://github.com/openvla/openvla/blob/main/README.md#L65-L74',
  },
  {
    tab: 'WAM 联合预测',
    result: '联合预测视频与动作也可不传 X',
    signals: ['图像、状态、指令', 'DreamZero', '视频与动作'],
    text: '这里的 WAM 指世界动作模型（World Action Model）。DreamZero 联合预测视频和动作。其 DROID 适配器接收两路外部视图、一路腕部视图、关节与夹爪状态和指令，向控制端返回关节与夹爪动作。这个接口没有要求输入 X。预测出合理的视频，并不能保证预测中的目标点可按毫米精度换到基座系。',
    link: 'DreamZero · DROID 输入与输出',
    url: 'https://github.com/dreamzero0/dreamzero/blob/main/socket_test_optimized_AR.py#L89-L213',
  },
  {
    tab: '腕部相机定位',
    result: '需要相机到手腕的 X',
    signals: ['相机系抓取点', 'X 换到手腕系', 'G 换到基座系'],
    text: '假设模型选中了杯柄像素，深度与内参将它还原成相机系三维点。规划器要在基座系做逆解或碰撞检查，就需要相机到手腕的变换，以及曝光时刻关节读数 q 所对应的手腕位姿 G。式中 p 是末项为 1 的齐次坐标。X 可离线标定，也可由经过验证的在线估计提供。',
    math: '{}^b p=G(q_{\\rm exp})\\,X\\,{}^c p',
    link: 'OpenCV · calibrateHandEye',
    url: 'https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html',
  },
  {
    tab: '固定相机定位',
    result: '需要相机到基座的外参',
    signals: ['固定相机', '相机 → 基座', '基座系规划'],
    text: '相机固定在工位上时，手腕移动不会改变相机到基座的关系。用标定得到的相机到基座变换即可换算目标点。式中上标 b 代表基座系，下标 c 代表相机系。若要融合腕部和外部点云，两条链还要对齐到同一时刻、同一参考系。',
    math: '{}^b p={}^b T_c\\,{}^c p,\\qquad {}^b T_c=\\mathrm{const}',
    link: 'OpenCV · 眼在手外的变换方向',
    url: 'https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html',
  },
]
export function Deployment({ id }: { id: string }) {
  const [tab, pick] = useState(id === 'world' ? 1 : 0)
  const entry = interfaces[tab]
  return (
    <section className="handoff" id={id + '/interfaces'}>
      <h3>用 VLA 或 WAM，还要手眼标定吗？</h3>
      <p>
        先看动作从哪里来、交给谁执行。图像直接生成可执行动作时，策略可能把视角关系学进参数。只要一个环节需要把相机里的三维位置换算成机器人坐标，就要有已验证的外参或等价的几何估计。
      </p>
      <div className="diagramTools" role="group" aria-label="比较部署接口">
        {interfaces.map((example, i) => (
          <button key={example.tab} aria-pressed={i === tab} onClick={() => pick(i)}>
            {example.tab}
          </button>
        ))}
      </div>
      <div className="contract">
        <strong>{entry.result}</strong>
        <div className="signals">
          {entry.signals.map((s, i) => (
            <span key={i}>{s}</span>
          ))}
        </div>
        <p>{entry.text}</p>
        {entry.math && <MathBlock s={entry.math} />}
        <a target="_blank" rel="noopener noreferrer" href={entry.url}>
          {entry.link} ↗
        </a>
      </div>
      <p>
        <b>换了支架之后</b>
        　先检查示教预处理、点云融合和安全模块有没有使用旧外参。几何链路要重估外参，用未参与标定的姿态复测固定板。直接控制的策略也要复测镜头视角、图像裁剪、相机顺序和动作坐标系，比较换装前后的落点偏差与成功率。只更新矩阵无法自动修复策略遇到的新视角。
      </p>
      <div className="quickLinks">
        {[
          ['calibration', '手眼标定'],
          ['vla', 'VLA 与动作编码'],
          ['world', '世界模型与滚动规划'],
          ['timing', '时间同步'],
        ]
          .filter(([key]) => key !== id)
          .map(([key, name]) => (
            <a key={key} href={'#' + key}>
              {name} ↗
            </a>
          ))}
      </div>
    </section>
  )
}
