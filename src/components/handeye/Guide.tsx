import { useState } from 'react'
import { Download } from 'lucide-react'
import script from '../../../examples/handeye/handeye.py?raw'
import { origin, chain } from '../../experiments/spatial'
import { MathBlock } from '../Notation'
import { pixels, version, profileNames } from '../../experiments/handeye/solve'
import { useSession, MountSwitch, num } from './Session'
const tex = String.raw
function LinkStage({ index, label }: { index: number; label: string }) {
  const { setStage } = useSession()
  return (
    <button
      className="heJump"
      onClick={() => {
        setStage(index)
        document.querySelector('[data-chapter="0"]')?.scrollIntoView({ block: 'start' })
      }}
    >
      {label} ↗
    </button>
  )
}

export function BeforePair() {
  const { settings, result, frame } = useSession()
  const wrist = settings.mode === 'wrist'
  const shot = result.measured[frame]
  return (
    <>
      <section className="step">
        <h3>
          <span>01</span>先找出谁和谁固定在一起
        </h3>
        <p>
          想把相机看到的抓取点交给机械臂，先明确它在哪个坐标系里。记基座为 b，手腕为 e，相机为 c，棋盘为
          d。上标是目标坐标系，下标是来源坐标系，点用齐次坐标表示。用列向量，变换从右向左作用。每次曝光得到一对数据，机器人报告手腕位姿
          G，视觉求出棋盘位姿 H。
        </p>
        <MathBlock
          s={tex`\begin{gathered}G_i={}^bT_{e_i},\quad H_i={} ^{c_i}T_{d_i}\\[4pt]{}^a p={}^a T_b\,{}^b p\end{gathered}`}
        />
        <table className="heTable">
          <thead>
            <tr>
              <th>比较项</th>
              <th>眼在手上</th>
              <th>眼在手外</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>相机</th>
              <td>刚接手腕</td>
              <td>固定在工位</td>
            </tr>
            <tr>
              <th>棋盘</th>
              <td>固定在工作台</td>
              <td>刚接手腕</td>
            </tr>
            <tr>
              <th>输入 F</th>
              <td>手腕 → 基座 (G)</td>
              <td>基座 → 手腕 (G⁻¹)</td>
            </tr>
            <tr>
              <th>求解 X</th>
              <td>相机 → 手腕</td>
              <td>相机 → 基座</td>
            </tr>
            <tr>
              <th>不变量 Y</th>
              <td>棋盘 → 基座</td>
              <td>棋盘 → 手腕</td>
            </tr>
            <tr>
              <th>典型用途</th>
              <td>近距离观察细节</td>
              <td>持续观察整个工位</td>
            </tr>
            <tr>
              <th>主要限制</th>
              <td>线缆与腕部负载</td>
              <td>机械臂可能遮挡目标</td>
            </tr>
          </tbody>
        </table>
        <MountSwitch />
        <p>
          {wrist
            ? '棋盘固定，依次穿过相机、手腕到达基座。抓取时还要读取当前手腕位姿。'
            : '相机固定，板随手腕运动。同一块板在基座中的位姿可由相机路径或手腕路径得到。左乘 G 的逆，得到固定的板到手腕变换。'}
        </p>
        <MathBlock
          s={
            wrist
              ? tex`G_i X H_i=Y,\quad X={}^eT_c,\quad Y={}^bT_d`
              : tex`\begin{gathered}X H_i=G_i Y\ \Rightarrow\ G_i^{-1}X H_i=Y\\[4pt]X={}^bT_c,\quad Y={}^eT_d\end{gathered}`
          }
        />
        <p>
          两种安装共用同一批模拟画面。为保持图像一致，程序从棋盘的相对位姿反算不同的机器人姿态。实机上每张照片要配同一曝光时刻的
          G，不能把两种安装的数据混在一起。
        </p>
        <LinkStage index={0} label="切换工位并逐帧观察" />
      </section>
      <section className="step">
        <h3>
          <span>02</span>从黑白交点到亚像素坐标
        </h3>
        <p>
          棋盘有 8 列 × 6 行方格，OpenCV 的 patternSize 填内部交点的列数和行数 (7, 5)。格长 28
          mm，板心为原点，按行编号，列 a 从 0 到 6、行 b 从 0 到 4。公式用从 0 开始的索引 j，界面显示第 j
          + 1 个点。首点为 (−84, −56, 0) mm，中心点为 (0, 0, 0)。
        </p>
        <MathBlock
          s={tex`\begin{gathered}P_{ab}=28\,[a-3,\ b-2,\ 0]^\top\ {\rm mm}\\[4pt]j=7b+a\end{gathered}`}
        />
        <p>
          先用 findChessboardCorners
          在灰度图中寻找黑白格的四边形，按网格关系组织候选交点。它可能返回小数。实验特意把它取整作为基线，再用
          cornerSubPix 在 11 × 11 邻域内迭代。把局部边缘近似为穿过角点 q 的直线，边缘像素 x 的梯度 g
          垂直于这条线，因此内积接近零。wₖ 为窗口中第 k 个像素的权重。
        </p>
        <MathBlock s={tex`\min_q \sum_k w_k\,[g_k^\top(q-x_k)]^2`} />
        <p>
          对 q 求导并令导数为零，得到一个 2 × 2
          线性系统。横、竖两组边缘都清晰时，两个方向都有约束。只有一条边时，沿边的坐标很难确定。移动窗口中心继续更新，直到位移小于
          0.001 px 或迭代 40 次。
        </p>
        <MathBlock s={tex`\big(\sum_k w_k g_k g_k^\top\big) q=\sum_k w_k g_k g_k^\top x_k`} />
        <p>
          必须让不同照片里同一编号指向同一个物理角点。对称棋盘转过 180°
          仍很相似，应标记板的一角并检查顺序。漏检时整对剔除图像和对应手腕位姿。格长单位错误可能几乎不影响像素误差，却会改变平移尺度。
        </p>
        <LinkStage index={1} label="选一个角点，对比整数与精修位置" />
      </section>
      <section className="step">
        <h3>
          <span>03</span>PnP 如何从平面棋盘恢复六维位姿
        </h3>
        <p>
          PnP 给定已知的三维点和对应像素，求物体到相机的旋转和平移。本例图像为 640 × 480，已知内参 fₓ =
          fᵧ = 610 px，主点 (320, 240)，畸变为零。先把板点变到相机系，然后做透视除法。
        </p>
        <MathBlock
          s={tex`\begin{gathered}P_c=R_H P_d+t_H\\[4pt]\pi(P_c)=\begin{bmatrix}f_x X_c/Z_c+c_x\\ f_y Y_c/Z_c+c_y\end{bmatrix}\end{gathered}`}
        />
        <p>
          棋盘上 Z = 0，旋转矩阵第三列不参与平面点的初始投影。用去畸变坐标估计单应矩阵
          M，其列与旋转矩阵前两列及平移成比例。至少需要四对一般位置的平面点。用更多点可以降低随机误差。
        </p>
        <MathBlock
          s={tex`\begin{gathered}s\begin{bmatrix}u\\v\\1\end{bmatrix}=K[r_1\ r_2\ t_H]\begin{bmatrix}X\\Y\\1\end{bmatrix}\\[4pt]K^{-1}M=[h_1\ h_2\ h_3]\end{gathered}`}
        />
        <p>
          怎样求 M？记 M 的三行为 m₁ᵀ、m₂ᵀ、m₃ᵀ，令 z = (X, Y, 1)ᵀ。消去每个点的投影尺度
          s，每对点给出两条线性约束。把约束叠起来，求归一化的最小二乘解。M 有 9
          个元素，整体倍数不改变像素，所以只有 8 个独立参数。
        </p>
        <MathBlock
          s={tex`\begin{gathered}(m_1^\top-u m_3^\top)z=0\\(m_2^\top-v m_3^\top)z=0\end{gathered}`}
        />
        <p>
          旋转列为单位向量，由前两列长度恢复尺度。用叉积补第三列，再投影回正交且行列式为 +1
          的旋转集合。符号要使板点位于镜头前方。平面视角可能出现多个近似解，应结合实际朝向和连续帧检查。
        </p>
        <MathBlock
          s={tex`\begin{gathered}|\lambda|=\frac{2}{\|h_1\|+\|h_2\|}\\[4pt]r_i\simeq\lambda h_i\ (i=1,2)\\[4pt]r_3\simeq r_1\times r_2,\quad t_H\simeq\lambda h_3\end{gathered}`}
        />
        <p>
          以此作为平面初值，solvePnP 的 ITERATIVE 模式通过非线性最小二乘调整旋转向量和平移。Rodrigues
          把三维旋转向量转成旋转矩阵。重投影 RMS 是每个角点的二维距离平方取平均后开根号。
        </p>
        <MathBlock
          s={tex`\begin{gathered}r_j(H)=\pi(R_H P_j+t_H)-u_j\\[4pt]\widehat H=\arg\min_{H\in SE(3)}\sum_j\|r_j(H)\|_2^2\end{gathered}`}
        />
        <p>
          这里 uⱼ 是第 j 个观测像素的二维向量，rⱼ 是从观测指向投影的残差向量。界面用 10
          倍长度画出它，计算时使用原始值。
        </p>
        <MathBlock s={tex`e_{\rm px}=\sqrt{\frac{1}{35}\sum_{j=0}^{34}\|r_j(\widehat H)\|_2^2}`} />
        <p>
          当前第 {frame + 1} 帧的 RMS 为 {num(shot.rms, 3)} px，板位姿偏差为 {num(shot.pnpError.mm, 3)}{' '}
          mm 和 {num(shot.pnpError.deg, 3)}
          °。实拍请用对应分辨率的内参与畸变系数。若已经校正图像，传校正后的内参及零畸变，避免重复校正。
        </p>
        <LinkStage index={2} label="查看重投影残差" />
      </section>
      <p className="heBridge">
        以下三步用独立的眼在手上双帧算例推导约束。对应操作在「应用案例」中，步骤 07
        再把约束推广到两种安装的多帧求解。
      </p>
    </>
  )
}

export function AfterPair() {
  const { result, settings, frame } = useSession()
  const shot = result.measured[frame]
  const wrist = settings.mode === 'wrist'
  const point = origin(shot.nominal.H)
  const estimate = result.estimate
  const predicted = estimate && point.clone().applyMatrix4(wrist ? chain(shot.G0, estimate) : estimate)
  const actual = origin(shot.board)
  const coords = (p: typeof actual) =>
    '(' +
    p
      .toArray()
      .map((x) => num(x, 1))
      .join(', ') +
    ')'
  return (
    <>
      <section className="step">
        <h3>
          <span>07</span>统一两种安装的多帧方程
        </h3>
        <p>
          把 OpenCV 接收的第一组矩阵记为 F。眼在手外时，对整个位姿求逆，包括平移列。第二组始终是 PnP
          输出的板到相机 H。也可把手腕与基座的角色互换，沿用同一个求解器。
        </p>
        <MathBlock
          s={tex`\begin{gathered}F_i=\begin{cases}G_i&\text{eye-in-hand}\\G_i^{-1}&\text{eye-to-hand}\end{cases}\\[4pt]G_i^{-1}=\begin{bmatrix}R_i^\top&-R_i^\top t_i\\0^\top&1\end{bmatrix}\end{gathered}`}
        />
        <MathBlock
          s={tex`\begin{gathered}F_i X H_i=Y\\[4pt]\Rightarrow\ \underbrace{F_j^{-1}F_i}_{A_{ij}} X=X\underbrace{H_j H_i^{-1}}_{B_{ij}}\end{gathered}`}
        />
        <p>
          OpenCV 形参名 gripper2base 对应这里的 F，target2cam 对应 H。眼在手外时第一组实际是
          base2gripper，因此输出的物理意义变为相机到基座。只反转第一组，不要再反转 H 或最终的 X。
        </p>
      </section>
      <section className="step">
        <h3>
          <span>08</span>Park 方法先求三个旋转自由度
        </h3>
        <p>
          由旋转部分得到共轭关系。旋转向量的方向为转轴，长度是转角（弧度）。把一个旋转换到另一坐标系，只需把旋转轴用同一个
          R 变换。用矩阵对数取出两边的旋转向量，∨ 表示把反对称矩阵还原成三维向量。
        </p>
        <MathBlock
          s={tex`\begin{gathered}R_A=R_XR_BR_X^\top\\[4pt]\alpha=(\log R_A)^\vee=R_X(\log R_B)^\vee=R_X\beta\end{gathered}`}
        />
        <p>
          单一转轴无法确定绕该轴的剩余角度。把所有运动对的向量对齐，展开平方项，由旋转保长度可知，最小二乘等价于最大化矩阵迹。对相关矩阵
          C 做奇异值分解，最后一项保证结果是旋转，排除镜像。
        </p>
        <MathBlock
          s={tex`\begin{gathered}\min_{R\in SO(3)}\sum_k\|\alpha_k-R\beta_k\|^2\\[4pt]\Longleftrightarrow\ \max_R\operatorname{tr}(R^\top C)\end{gathered}`}
        />
        <MathBlock
          s={tex`\begin{gathered}C=\sum_k\alpha_k\beta_k^\top=U\Sigma V^\top\\[4pt]R_X=U\,\operatorname{diag}(1,1,\det(UV^\top))\,V^\top\end{gathered}`}
        />
      </section>
      <section className="step">
        <h3>
          <span>09</span>再求三个平移自由度，识别退化
        </h3>
        <p>
          比较齐次矩阵最后一列，把未知的平移统一移到左边。每个运动对贡献三行方程，依次叠成 D 和向量 d。D⁺
          是 D 的 Moore–Penrose 伪逆。使用奇异值分解求最小二乘解，避免直接对可能奇异的正规矩阵求逆。
        </p>
        <MathBlock
          s={tex`\begin{gathered}R_A t_X+t_A=R_X t_B+t_X\\[4pt]\Rightarrow\ (R_A-I)t_X=R_Xt_B-t_A\end{gathered}`}
        />
        <MathBlock
          s={tex`\begin{gathered}D=\begin{bmatrix}R_{A_1}-I\\ \vdots\\ R_{A_m}-I\end{bmatrix},\quad d=\begin{bmatrix}R_Xt_{B_1}-t_{A_1}\\ \vdots\\ R_Xt_{B_m}-t_{A_m}\end{bmatrix}\\[4pt]\widehat t_X=D^+d\end{gathered}`}
        />
        <p>
          若所有旋转共轴，沿该轴的向量 v 满足 (Rₐ − I)v = 0。即使加到 24
          帧，也不能恢复该方向的平移。至少要三帧且产生两个非平行的有效旋转轴。实机还要留足转角、覆盖工作区域、避免棋盘出画或过度倾斜。
        </p>
        <p className="heBridge">
          当前 {settings.n} 帧组成 {(settings.n * (settings.n - 1)) / 2} 对运动。名义 D 的三个奇异值为{' '}
          {result.singular.map((x) => num(x, 3)).join('、')}，秩 {result.rank}。
          {result.rank < 3 ? '系统拒绝报告唯一解。' : '最小奇异值越小，弱方向上的噪声越容易放大。'}{' '}
          仿真用无噪声运动判断秩，实际机器人要结合测量精度判断弱方向，不能只查是否恰好为零。
        </p>
        {predicted && (
          <>
            <h3>带回工位，板心会偏多少？</h3>
            <p>
              把板心当成要抓的目标。用第 {frame + 1}{' '}
              帧的真实相机点和真实手腕位姿，只代入刚才估计的外参。这里可以单独观察标定误差如何传到工作台上的一点。
            </p>
            <MathBlock
              s={
                wrist
                  ? tex`{}^b\widehat p=G_i\,\widehat X\,{}^c p`
                  : tex`{}^b\widehat p=\widehat X\,{}^c p`
              }
            />
            <p>
              相机测得的理想板心为 {coords(point)} mm。换到基座系，预测位置为 {coords(predicted)}{' '}
              mm，实际位置为 {coords(actual)} mm。按未舍入的坐标计算，两点相距{' '}
              <b>{num(predicted.distanceTo(actual), 3)} mm</b>
              。换一帧再看，转角偏差产生的位置误差还与目标到转轴的距离有关。
            </p>
          </>
        )}
        <LinkStage index={3} label="核对 F、H 和求出的 X" />
      </section>
    </>
  )
}

export function OpenCVCode() {
  const [part, show] = useState(0)
  const { settings: s, result } = useSession()
  const slices = [
    ['角点与 PnP', 'def detect', 'def handeye'],
    ['求解 X', 'def handeye', 'def excitation'],
    ['两种安装', 'def inputs', 'def real_data'],
    ['完整脚本', '', ''],
  ]
  const [, start, end] = slices[part]
  const cmd =
    'python handeye.py --mode ' +
    s.mode +
    ' --profile ' +
    s.profile +
    ' --frames ' +
    s.n +
    ' --corners ' +
    ['sub', 'coarse', 'ideal'][s.corners] +
    ' --pixel ' +
    pixels[s.pixel] +
    ' --robot ' +
    s.robot +
    ' --seed 42'
  return (
    <section className="heCode">
      <h3>OpenCV · 从图像到六自由度外参</h3>
      <p>
        选择 Python 3.12 环境，下载脚本后在同一目录运行以下两行。第二行对应当前工位的「
        {profileNames[s.profile]}」和噪声设置。无需相机或机器人，脚本可生成图像、检测角点并调用 solvePnP
        与 calibrateHandEye。
      </p>
      <div className="codeBox">
        <div>
          复现当前实验
          <a
            download="handeye.py"
            href={'data:text/x-python;charset=utf-8,' + encodeURIComponent(script)}
          >
            <Download size={15} />
            下载 OpenCV 脚本
          </a>
        </div>
        <pre>
          <code>{'python -m pip install numpy==2.6.0 opencv-python-headless==4.14.0.94\n' + cmd}</code>
        </pre>
        <div>网页参考读数</div>
        <pre className="output">
          {result.quality
            ? '平移误差 ' +
              num(result.quality.mm, 4) +
              ' mm　转角误差 ' +
              num(result.quality.deg, 4) +
              '°'
            : '运动退化，脚本将报告原因并退出'}
        </pre>
      </div>
      <div className="heChoice">
        {slices.map(([name], i) => (
          <button key={i} onClick={() => show(i)} aria-pressed={i === part}>
            {name}
          </button>
        ))}
      </div>
      <div className="codeBox">
        <pre>
          <code>{start ? script.slice(script.indexOf(start), script.indexOf(end)).trim() : script}</code>
        </pre>
      </div>
      <p>
        网页使用 OpenCV {version} 离线生成的合成图像、检测坐标及各档噪声的 PnP 结果，在浏览器内用 Park
        旋转配准和 SVD 实时求解。精度分析图来自 Python
        端的重复试验。接近退化时，各实现的数值稳定性可能不同。
      </p>
      <p>
        实拍时，用 <code>--save demo</code>{' '}
        导出模拟采集目录，按示例替换图像、内参和同步的手腕位姿。再运行{' '}
        <code>python handeye.py --input demo/manifest.json</code>
        。文件读取模式不注入合成噪声，也不假定有真值。还可加上 <code>--check check/manifest.json</code>
        ，单独检查另一批姿态的板心散布。
      </p>
      <div className="quickLinks">
        <a
          href="https://github.com/TonyChouZJU/embodied-lab/tree/main/examples/handeye"
          target="_blank"
          rel="noopener noreferrer"
        >
          采集文件格式与验证 ↗
        </a>
        <a
          href="https://docs.opencv.org/4.x/d5/d1f/calib3d_solvePnP.html"
          target="_blank"
          rel="noopener noreferrer"
        >
          OpenCV · PnP ↗
        </a>
        <a
          href="https://github.com/opencv/opencv/blob/4.x/modules/calib3d/src/calibration_handeye.cpp"
          target="_blank"
          rel="noopener noreferrer"
        >
          OpenCV · 手眼求解源码 ↗
        </a>
        <a href="https://doi.org/10.1109/70.326576" target="_blank" rel="noopener noreferrer">
          Park 与 Martin 原文 ↗
        </a>
      </div>
      <h3>标准库示例 · 单独复算两帧闭合残差</h3>
    </section>
  )
}
