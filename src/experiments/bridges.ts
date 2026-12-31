import { steps, fmt, result, end, type Run } from './signals'

// Each row is [confidence in a secure grasp, verified outcome].
export const observations = [
  [5, 0],
  [12, 0],
  [25, 1],
  [39, 0],
  [44, 1],
  [55, 1],
  [68, 0],
  [74, 1],
  [89, 1],
  [95, 1],
]
export function confusion(t: number) {
  const positives = observations.filter(([s]) => s >= t)
  const tp = positives.reduce((n, [, y]) => n + y, 0)
  const fp = positives.length - tp
  return { tp, fp, fn: 6 - tp, precision: tp / (tp + fp), recall: tp / 6 }
}
export const redWeight = (n: number, tau: number) => 1 / (1 + Math.exp((1 - 2 * n) / tau))
export const bridges = {
  gradient: ([lr, k0, error]) => {
    const path = steps(21, (i) => 0.5 + (k0 - 0.5) * (1 - lr) ** i)
    return result(
      '学习率与参数收敛',
      '更新次数',
      '纠偏增益',
      1,
      [
        ['拟合增益', path],
        ['专家增益', steps(21, () => 0.5)],
      ],
      '梯度下降',
      'L(k)=\\tfrac12(k-0.5)^2',
      'k_{n+1}=k_n-\\eta(k_n-0.5)',
      '第 20 步',
      ['拟合增益', fmt(end(path), 5)],
      ['纠偏动作', fmt(-end(path) * error), 'mm'],
      ['动作误差', fmt(Math.abs((end(path) - 0.5) * error)), 'mm'],
    )
  },
  shift: ([p, r, n]) => {
    let off = 0
    const path = steps(n + 1, (i) => {
      if (i) off = (1 - off) * p + off * (1 - r)
      return off * 100
    })
    return result(
      '偏离示教轨迹的概率',
      '执行步',
      '概率 (%)',
      1,
      [
        ['当前偏离', path],
        ['无恢复能力', steps(n + 1, (i) => 100 * (1 - (1 - p) ** i))],
        ['单步偏离率', steps(n + 1, (i) => 100 * p)],
      ],
      '两状态递推',
      'b_{t+1}=(1-b_t)p+b_t(1-r)',
      'b_0=0,\\quad b_\\infty=\\frac{p}{p+r}',
      '最后一步',
      ['当前偏离', fmt(end(path)), '%'],
      ['无恢复偏离', fmt(100 * (1 - (1 - p) ** n)), '%'],
      ['长期偏离', fmt((100 * p) / (p + r)), '%'],
    )
  },
  identify: ([a, delta, n]) => {
    let x = 0,
      num = 0,
      den = 0
    for (let i = 0; i < n; i++) {
      const next = a * x + 10
      num += x * (next - (10 + delta))
      den += x * x
      x = next
    }
    const est = num / den
    const run = (m: number) => steps(21, (i) => 100 * m ** i)
    return result(
      '独立验证 · 停止施加输入',
      '预测步',
      '状态 (mm)',
      1,
      [
        ['估计模型', run(est)],
        ['真实系统', run(a)],
      ],
      '标量最小二乘',
      'y_t=x_{t+1}-u_t^{\\rm log}',
      '\\hat a=\\frac{\\sum_t x_t y_t}{\\sum_t x_t^2}',
      '模型与验证',
      ['估计保持率', fmt(est, 4)],
      ['参数偏差', fmt(est - a, 4)],
      ['末步绝对误差', fmt(Math.abs(end(run(est)) - end(run(a)))), 'mm'],
    )
  },
  attention: ([q, tau, gap]) => {
    const red = (n: number) => redWeight(n, tau)
    const weights = steps(101, (i) => red(i / 100))
    return result(
      '指令偏好与注意力分配',
      '偏红程度 (%)',
      '权重 (%)',
      1,
      [
        ['红色目标', weights.map((p) => 100 * p)],
        ['蓝色目标', weights.map((p) => 100 * (1 - p))],
      ],
      '单头注意力',
      'w_i=\\frac{\\exp(q^T k_i/\\tau)}{\\sum_j\\exp(q^T k_j/\\tau)}',
      'x=\\sum_i w_i v_i',
      '当前指令',
      ['红色权重', fmt(100 * red(q / 100)), '%'],
      ['蓝色权重', fmt(100 * (1 - red(q / 100))), '%'],
      ['加权位置', fmt((0.5 - red(q / 100)) * gap), 'mm'],
    )
  },
  skills: ([prior, reach, clear]) => {
    const a = prior * reach,
      b = (100 - prior) * clear
    return result(
      '意图与可执行性',
      '直接抓取的语言权重 (%)',
      '分数 × 100',
      1,
      [
        ['直接抓取', steps(101, (i) => i * reach)],
        ['先清障', steps(101, (i) => (100 - i) * clear)],
      ],
      '技能排序',
      'S_i=P(i\\mid \\ell,h)\\,V_i(s)',
      'i^*=\\arg\\max_i S_i',
      Math.max(a, b) === 0
        ? '两项均为零，需重新观测'
        : Math.abs(a - b) < 1e-8
          ? '得分相同'
          : a > b
            ? '首选直接抓取'
            : '首选先清障',
      ['直接抓取', fmt(a / 100, 4)],
      ['先清障', fmt(b / 100, 4)],
      ['得分差', fmt(Math.abs(a - b) / 100, 4)],
    )
  },
  threshold: ([t, drop, retry]) => {
    const points = steps(96, (i) => confusion(i))
    const { tp, fp, fn } = points[t]
    return result(
      '验证门槛与误判',
      '放行阈值 (%)',
      '比例 (%)',
      1,
      [
        ['精确率', points.map((v) => v.precision * 100)],
        ['召回率', points.map((v) => v.recall * 100)],
      ],
      '抓取验证',
      'P=\\frac{TP}{TP+FP},\\qquad R=\\frac{TP}{TP+FN}',
      'C=c_f FP+c_r FN',
      '10 次独立标注',
      ['正确放行', tp, '次'],
      ['误放 / 误拒', fp + ' / ' + fn, '次'],
      ['总误判代价', drop * fp + retry * fn, '分'],
    )
  },
} satisfies Record<string, Run>
