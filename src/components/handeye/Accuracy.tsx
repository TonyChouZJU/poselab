import { useState } from 'react'
import { ChartNoAxesCombined } from 'lucide-react'
import {
  stats,
  profileNames,
  pixels,
  robot,
  type Profile,
  trials,
} from '../../experiments/handeye/solve'
import { MountSwitch, useSession, num } from './Session'
import { MathBlock } from '../Notation'

const tests = {
  pose: [
    '采集姿态',
    '两组平移轨迹与偏航序列取相同的生成参数。小幅组的滚转和俯仰缩到多轴组的 9%。多拍近似平行的姿态，仍难约束弱方向。',
  ],
  count: [
    '样本数量',
    '每一轮只取同一采集序列的前 N 帧。更多有效观测通常能降低随机误差，单次结果可以反弹。两两组合共享原始帧，不能把所有运动对当成独立样本。',
  ],
  pixel: [
    '角点噪声',
    '在亚像素精修后，对 u、v 分别加入独立高斯扰动，再重新运行 PnP。0 px 表示没有额外扰动，仍有成像栅格和检测误差。',
  ],
  robot: [
    '手腕噪声',
    '平移在基座系内逐轴扰动，旋转在手腕系右乘小旋转。图像完全相同，重投影误差不会变化，手眼外参却可能发生偏移。',
  ],
}
export function Accuracy({ jump }: { jump: () => void }) {
  const { settings, set, setStage, setFrame } = useSession()
  const [key, choose] = useState<keyof typeof tests>('pose')
  const [metric, measure] = useState(0)
  const records = stats(settings.mode)[key]
  const max = Math.max(...records.map((r) => r.stats[metric + 2]))
  const units = ['mm', '°'][metric]
  return (
    <section id="calibration/accuracy" className="heAccuracy panel reader article" data-chapter="4">
      <h2>
        <ChartNoAxesCombined />
        哪些因素会放大标定误差？
      </h2>
      <p>
        固定棋盘尺寸和内参，每组用 OpenCV 完整求解 {trials}{' '}
        次。各组使用相同的随机种子序列。彩条显示误差中位数，细线延伸至第 90
        百分位（P90）。点击任意一行可载入该组的第一轮。
      </p>
      <div className="heActions">
        <MountSwitch />
        <div className="heChoice">
          {['平移误差', '转角误差'].map((m, i) => (
            <button key={m} aria-pressed={metric === i} onClick={() => measure(i)}>
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="heChoice heFactors">
        {(Object.keys(tests) as (keyof typeof tests)[]).map((k) => (
          <button key={k} aria-pressed={key === k} onClick={() => choose(k)}>
            {tests[k][0]}
          </button>
        ))}
      </div>
      <div className="hePlot">
        <div>
          <span>{tests[key][0]}</span>
          <span>相对真值的误差 · {units}</span>
          <span>中位数</span>
          <span>P90</span>
        </div>
        {records.map((r, i) => {
          const name = {
            pose: profileNames[r.profile as Profile],
            count: r.n + ' 帧',
            pixel: pixels[r.pixel] + ' px',
            robot: robot[r.robot].join(' mm / ') + '°',
          }[key]
          const middle = r.stats[metric],
            high = r.stats[metric + 2]
          return (
            <button
              key={i}
              aria-label={'载入 ' + name}
              onClick={() => {
                set({
                  n: r.n,
                  profile: r.profile as Profile,
                  pixel: r.pixel,
                  robot: r.robot,
                  corners: 0,
                })
                setFrame(0)
                setStage(0)
                jump()
              }}
            >
              <span>{name}</span>
              <span className="heBar">
                <i style={{ width: (100 * high) / max + '%' }} />
                <b style={{ width: (100 * middle) / max + '%' }} />
              </span>
              <span>{num(middle, 3)}</span>
              <span>{num(high, 3)}</span>
            </button>
          )
        })}
      </div>
      <p className="heStudy">
        仅改变「{tests[key][0]}」。其余条件采用{key === 'pose' ? '' : '多轴大角度、'}
        {key === 'count' ? '' : '12 帧、'}
        {key === 'pixel' ? '' : '角点 σ = 0.35 px、'}
        {key === 'robot' ? '' : '手腕 σ = 0.3 mm / 0.05°、'}
        亚像素精修。结果来自合成数据，不能当作设备精度指标。
      </p>
      <p>{tests[key][1]}</p>
      <h3>单帧拟合得好，为什么仍会抓偏？</h3>
      <p>
        输入棋盘格的重投影误差只检查该图像内的拟合。仿真有真值
        X★，可以直接计算估计外参的原点距离和旋转差。角度取 0 到 π 的最小转角，再换算为度。
      </p>
      <MathBlock
        s={String.raw`\begin{gathered}E=X_\star^{-1}\widehat X,\quad e_t=\|t_E\|_2\\[4pt]e_R=\arccos\!\left(\frac{\operatorname{tr}R_E-1}{2}\right)\end{gathered}`}
      />
      <p>
        实机通常不知道 X★。换一批从未参加求解的姿态，计算应保持固定的
        Y，再检查其原点与均值的均方根距离。眼在手上检查板心在基座中的散布，眼在手外检查板心在手腕中的散布。网页留出
        6 个无噪声的多轴姿态，单独观察估计偏差的影响。
      </p>
      <MathBlock
        s={String.raw`\begin{gathered}p_k=t(F_k\widehat X H_k)\\[4pt]s=\sqrt{\frac1m\sum_{k=1}^m\|p_k-\bar p\|_2^2}\end{gathered}`}
      />
      <p>
        散布小也可能有共同的系统偏差。实机还应检查固定变换的旋转散布，用独立已知点验证实际落点，并排查时间错位、格长单位、镜头畸变与夹具松动。相机坐标系中距离光心
        500 mm 且垂直于误差转轴的点，1° 的转角误差就能带来约 8.7 mm 位移。
      </p>
    </section>
  )
}
