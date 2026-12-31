import { clamp, steps, fmt, end, result, mean, randomStream, type Run } from './signals'

export const encodeAction = (action: number, range: number, levels: number) =>
  Math.round(((clamp(action / range, 1) + 1) * (levels - 1)) / 2)
export const decodeAction = (token: number, range: number, levels: number) =>
  ((2 * token) / (levels - 1) - 1) * range
export function heldInput(model: number, horizon: number, limit: number, state: number) {
  const gain = steps(horizon, (t) => model ** t).reduce((a, b) => a + b)
  return clamp((100 - model ** horizon * state) / gain, limit)
}

export function train(alpha: number, gamma: number, epsilon: number, episodes: number) {
  const rng = randomStream()
  const q = steps(7, () => 0).map(() => [0, 0])
  const wins: number[] = []
  const history = steps(episodes, () => {
    let s = 0
    for (let i = 0; i < 30 && s !== 6; i++) {
      const a = rng() < epsilon ? Number(rng() > 0.5) : Number(q[s][1] > q[s][0])
      const next = Math.max(0, s + (a ? 1 : -1))
      const target = next === 6 ? 1 : -0.02 + gamma * Math.max(...q[next])
      q[s][a] += alpha * (target - q[s][a])
      s = next
    }
    wins.push(Number(s === 6))
    return q[0][1]
  })
  return { history, wins, q }
}
export const learning = {
  cloning: ([range, added, disturbance, penalty]) => {
    // Fit a = -k e by ridge regression, teacher gain 0.5.
    const energy = steps(21, (i) => (((i - 10) * range) / 10) ** 2).reduce((s, v) => s + v, 0)
    const fit = (sum: number) => (0.5 * sum) / (sum + penalty)
    const original = fit(energy),
      adapted = fit(energy + added * disturbance ** 2)
    const run = (k: number) => steps(21, (i) => disturbance * (1 - k) ** i)
    return result(
      '偏离示教后的恢复',
      '执行步',
      '位置误差 (mm)',
      1,
      [
        ['补充纠偏示教', run(adapted)],
        ['原始 BC', run(original)],
        ['专家', run(0.5)],
      ],
      '带正则的行为克隆',
      '\\min_k\\sum_i(a_i+k e_i)^2+\\lambda k^2',
      'k=\\frac{0.5\\sum e_i^2}{\\sum e_i^2+\\lambda}',
      '反馈增益',
      ['原始', fmt(original, 3)],
      ['补充后', fmt(adapted, 3)],
      ['末次误差', fmt(end(run(adapted)), 3), 'mm'],
    )
  },
  reinforcement: ([alpha, gamma, epsilon, n]) => {
    const { history, wins, q } = train(alpha, gamma, epsilon, n)
    const optimum = gamma ** 5 - 0.02 * steps(5, (i) => gamma ** i).reduce((a, b) => a + b)
    return result(
      '学习起点向右的动作价值',
      '训练回合',
      'Q 值',
      1,
      [
        ['学习值', [0, ...history]],
        ['最短路回报', steps(n + 1, () => optimum)],
      ],
      'Q-learning 更新',
      'y=r+\\gamma\\max_b Q(s^{\\prime},b)',
      'Q\\leftarrow Q+\\alpha(y-Q)',
      '训练结果',
      ['到达率', fmt(100 * mean(wins), 1), '%'],
      ['起点向右', fmt(q[0][1], 3)],
      ['起点向左', fmt(q[0][0], 3)],
    )
  },
  diffusion: ([d, sigma, start]) => {
    // Exact score of two Gaussian modes under additive Gaussian noise.
    const run = (x: number) =>
      steps(51, (i) => {
        if (i > 0) {
          const variance = 4 + ((sigma * (51 - i)) / 50) ** 2
          x += 0.25 * (d * Math.tanh((x * d) / variance) - x)
        }
        return x
      })
    const path = run(start)
    return result(
      '双峰动作的逐步去噪',
      '去噪步',
      '侧向动作 (mm)',
      1,
      [
        ['正向初值', path],
        ['镜像初值', run(-start)],
        ['均方损失均值', steps(51, () => 0)],
      ],
      '双峰分布的得分',
      's(x)=\\frac{d\\tanh(xd/v)-x}{v}',
      'x_{k+1}=x_k+0.25v_k s(x_k)',
      '末次动作',
      ['模式间距', 2 * d, 'mm'],
      ['去噪结果', fmt(end(path)), 'mm'],
      ['到最近峰', fmt(Math.abs(d - Math.abs(end(path)))), 'mm'],
    )
  },
  world: ([friction, assumed, horizon, limit]) => {
    // Hold one candidate input for the prediction horizon. Only apply its first step.
    const run = (model: number) => {
      let s = 0
      return steps(61, (i) => {
        if (i === 0) return 0
        const u = heldInput(model, horizon, limit, s)
        s = friction * s + u
        return s
      })
    }
    const path = run(assumed)
    return result(
      '滚动规划与模型偏差',
      '控制步',
      '状态',
      1,
      [
        ['估计模型', path],
        ['准确模型', run(friction)],
        ['目标', steps(61, () => 100)],
      ],
      '有限时域预测',
      '\\hat x_H=\\hat a^H x_0+u\\sum_{i=0}^{H-1}\\hat a^i',
      'u^*=\\arg\\min_{|u|\\le u_{max}}(\\hat x_H-100)^2',
      '执行误差',
      ['末次偏差', fmt(100 - end(path))],
      ['平均绝对误差', fmt(mean(path.slice(1).map((x) => Math.abs(100 - x))))],
    )
  },
  chunks: ([chunk, delay, jump, speed]) => {
    const target = steps(81, (i) => speed * i * 0.05 + (i >= 30 ? jump : 0))
    const run = (n: number) =>
      target.map((_, i) => {
        const sample = Math.floor(i / n) * n
        return target[Math.max(0, sample - delay)] + (i - sample) * speed * 0.05
      })
    const path = run(chunk)
    return result(
      '动作块与重新观测',
      '时间 (s)',
      '位置 (mm)',
      0.05,
      [
        ['分块执行', path],
        ['逐步观测', run(1)],
        ['目标', target],
      ],
      '动作块预测',
      '\\hat x_{k+j}=x_{\\max(0,k-d)}+jv\\Delta t',
      '\\Delta t=0.05\\,\\mathrm s',
      '跟踪误差',
      ['再次规划间隔', 50 * chunk, 'ms'],
      ['峰值偏差', fmt(Math.max(...target.map((x, i) => Math.abs(x - path[i])))), 'mm'],
      ['观测延迟', 50 * delay, 'ms'],
    )
  },
  vla: ([amplitude, range, levels, robot]) => {
    const original = steps(61, (i) => amplitude * Math.sin((i * Math.PI) / 30))
    const tokens = original.map((a) => encodeAction(a, range, levels))
    const decode = (s: number) => tokens.map((t) => decodeAction(t, s, levels))
    const applied = decode(robot)
    return result(
      '动作离散化与跨本体解码',
      '动作序号',
      '位移指令 (mm)',
      1,
      [
        ['目标机器人', applied],
        ['原始动作', original],
        ['同尺度解码', decode(range)],
      ],
      '单轴均匀量化',
      'z=\\mathrm{round}[(\\mathrm{clip}(a/S,-1,1)+1)(L-1)/2]',
      '\\hat a=S^{\\prime}(2z/(L-1)-1)',
      '接口检查',
      ['量化间隔', fmt((2 * range) / (levels - 1), 3), 'mm'],
      ['裁剪次数', original.filter((a) => Math.abs(a) > range).length],
      ['最大误差', fmt(Math.max(...original.map((x, i) => Math.abs(x - applied[i])))), 'mm'],
    )
  },
} satisfies Record<string, Run>
