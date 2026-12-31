import { steps, fmt, end, result, type Run } from './signals'
export function wilson(k: number, n: number) {
  const z = 1.96,
    p = k / n,
    b = 1 + (z * z) / n,
    m = (p + (z * z) / (2 * n)) / b
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / b
  return [Math.max(0, m - half), Math.min(1, m + half)]
}
export const decision = {
  agent: ([p, detect, fake, retries]) => {
    const again = (1 - p) * detect
    const attempts = steps(retries + 1, (i) => again ** i)
    const sum = attempts.map((_, i) => attempts.slice(0, i + 1).reduce((a, b) => a + b))
    const ok = sum.map((s) => s * p * 100),
      falseOK = sum.map((s) => s * (1 - p) * (1 - detect) * 100)
    const claims = sum.map((s) => s * (1 - again) * 100)
    // A post-grasp transport failure does not trigger another grasp.
    const placed = ok.map((v) => v * (1 - fake))
    return result(
      '失败恢复与任务达成',
      '额外重试次数',
      '累计概率 (%)',
      1,
      [
        ['正确放置', placed],
        ['报告抓取成功', claims],
        ['漏检失败', falseOK],
      ],
      '验证与重试',
      'r=(1-p)d',
      'P_{place}=p(1-f)\\sum_{i=0}^{N}r^i',
      '任务结果',
      ['正确放置', fmt(end(placed)), '%'],
      ['漏检失败', fmt(end(falseOK)), '%'],
      ['期望尝试', fmt(end(sum)), '次'],
    )
  },
  evaluation: ([n, rate, seconds, recovery]) => {
    const successes = Math.round((n * rate) / 100),
      p = successes / n
    const intervals = steps(101, (i) => wilson(Math.round(((i + 1) * rate) / 100), i + 1))
    const [low, high] = wilson(successes, n)
    return result(
      '样本量与成功率区间',
      '试验次数',
      '成功率 (%)',
      1,
      [
        ['区间下界', intervals.map((r) => 100 * r[0])],
        ['区间上界', intervals.map((r) => 100 * r[1])],
        ['名义成功率', steps(101, () => rate)],
      ],
      '有效吞吐量',
      '\\hat p=k/n,\\quad C=t+(1-\\hat p)t_f',
      '\\eta=3600\\hat p/C',
      '当前样本 · Wilson 95%',
      ['成功次数', successes + ' / ' + n],
      ['成功率区间', fmt(low * 100, 1) + ' – ' + fmt(high * 100, 1), '%'],
      ['预计吞吐', fmt((3600 * p) / (seconds + (1 - p) * recovery), 1), '件/h'],
    )
  },
  placement: ([bias, speed, lag, correction, width]) => {
    const bound = (width - 50) / 2
    const raw = steps(101, (i) => bias + (speed * i) / 1000)
    const error = raw[lag] - correction
    return result(
      '偏心抓取与落点误差',
      '系统延迟 (ms)',
      '中心偏差 (mm)',
      1,
      [
        ['修正后', raw.map((x) => x - correction)],
        ['原始偏差', raw],
        ['容差上界', steps(101, () => bound)],
        ['容差下界', steps(101, () => -bound)],
      ],
      '放置误差预算',
      'e=b+v\\tau-c',
      '|e|\\le(W-50)/2',
      Math.abs(error) <= bound ? '落入目标区' : '超出目标区',
      ['动态漂移', fmt((speed * lag) / 1000), 'mm'],
      ['最终偏差', fmt(error), 'mm'],
      ['剩余裕度', fmt(bound - Math.abs(error)), 'mm'],
    )
  },
} satisfies Record<string, Run>
