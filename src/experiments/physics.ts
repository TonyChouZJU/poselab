import { clamp, steps, fmt, end, result, mean, randomStream, type Run } from './signals'
export const physics = {
  feedback: ([gain, limit, bias, wind]) => {
    let x = 0,
      o = 0
    const actual = [0],
      open = [0],
      observed = [bias]
    for (let i = 0; i < 100; i++) {
      const force = i >= 20 ? wind : 0
      o += 0.05 * (Math.min(limit, i < 40 ? 50 : 0) + force)
      x += 0.05 * (clamp(gain * (100 - x - bias), limit) + force)
      actual.push(x)
      open.push(o)
      observed.push(x + bias)
    }
    return result(
      '开环与反馈跟踪',
      '时间 (s)',
      '位置 (cm)',
      0.05,
      [
        ['闭环位置', actual],
        ['开环位置', open],
        ['传感器读数', observed],
        ['目标', steps(101, () => 100)],
      ],
      '位置闭环',
      'v_k=\\mathrm{clip}(K(100-y_k),-v_{max},v_{max})',
      'x_{k+1}=x_k+0.05(v_k+d_k)',
      '末次位置误差',
      ['闭环', fmt(100 - x), 'cm'],
      ['开环', fmt(100 - o), 'cm'],
      ['读数偏差', bias, 'cm'],
    )
  },
  filter: ([noise, r, q]) => {
    let x = 0,
      p = 100,
      k = 0
    const rng = randomStream(),
      truth = steps(81, (i) => (i < 28 ? 20 : i < 54 ? 65 : 42))
    const measured = truth.map((v) => v + noise * Math.sqrt(12) * (rng() - 0.5))
    const est = measured.map((z) => {
      p += q
      k = p / (p + r)
      x += k * (z - x)
      p *= 1 - k
      return x
    })
    const rmse = (a: number[]) => fmt(Math.sqrt(mean(a.map((v, i) => (v - truth[i]) ** 2))))
    return result(
      '带噪位置估计',
      '采样序号',
      '位置 (mm)',
      1,
      [
        ['滤波估计', est],
        ['测量', measured],
        ['真值', truth],
      ],
      '一维卡尔曼更新',
      'K_k=\\frac{P^-_k}{P^-_k+R}',
      '\\hat x_k=\\hat x_k^-+K_k(z_k-\\hat x_k^-)',
      '均方根误差',
      ['估计', rmse(est), 'mm'],
      ['测量', rmse(measured), 'mm'],
      ['末次增益', fmt(k, 4)],
    )
  },
  timing: ([speed, delay, lead, bias]) => {
    const raw = steps(101, (i) => bias + (speed * i * 2) / 1000)
    const corrected = raw.map((e) => e - (speed * lead) / 1000)
    return result(
      '端到端延迟扫描',
      '实际延迟 (ms)',
      '跟踪误差 (mm)',
      2,
      [
        ['补偿后', corrected],
        ['未补偿', raw],
        ['零误差', steps(101, () => 0)],
      ],
      '传送带位置外推',
      'e=b+v(\\tau-\\hat\\tau)',
      'e=' + fmt(bias + (speed * (delay - lead)) / 1000) + '\\,\\mathrm{mm}',
      '当前延迟 ' + delay + ' ms',
      ['原始误差', fmt(bias + (speed * delay) / 1000), 'mm'],
      ['残余误差', fmt(bias + (speed * (delay - lead)) / 1000), 'mm'],
      ['静态偏差', bias, 'mm'],
    )
  },
  dynamics: ([mass, force, damping]) => {
    const run = (m: number) =>
      steps(121, (i) => {
        const t = i / 40
        return damping === 0 ? (force * t) / m : (force / damping) * (1 - Math.exp((-damping * t) / m))
      })
    const v = run(mass)
    return result(
      '负载与速度响应',
      '时间 (s)',
      '速度 (m/s)',
      0.025,
      [
        ['当前负载', v],
        ['参考 1 kg', run(1)],
      ],
      '牛顿第二定律',
      'm\\dot v=F-bv',
      'a(0)=F/m=' + fmt(force / mass) + '\\,\\mathrm{m/s^2}',
      '启动与稳态',
      ['初始加速度', fmt(force / mass), 'm/s²'],
      ['3 秒速度', fmt(end(v)), 'm/s'],
      ['极限速度', damping ? fmt(force / damping) : '无上界', 'm/s'],
    )
  },
  control: ([kp, kd, m, delay]) => {
    const run = (lag: number) => {
      const x = [0],
        v = [0],
        dt = 0.002
      for (let i = 0; i < 1000; i++) {
        const j = Math.max(0, i - lag / 2)
        const a = clamp(kp * (1 - x[j]) - kd * v[j], 80) / m
        v.push(v[i] + a * dt)
        x.push(x[i] + v[i + 1] * dt)
      }
      return x.filter((_, i) => i % 5 === 0)
    }
    const xs = run(delay)
    return result(
      '单位阶跃响应',
      '时间 (s)',
      '位置 (m)',
      0.01,
      [
        ['含延迟', xs],
        ['无延迟', run(0)],
        ['目标', steps(201, () => 1)],
      ],
      'PD 位置控制',
      'F=K_p(1-x)-K_d\\dot x',
      '\\zeta_0=\\frac{K_d}{2\\sqrt{mK_p}}=' + fmt(kd / (2 * Math.sqrt(m * kp))),
      '采样点统计',
      ['峰值超调', fmt(Math.max(0, Math.max(...xs) - 1) * 100), '%'],
      ['末次误差', fmt(1 - end(xs), 3), 'm'],
      ['理想临界阻尼', fmt(2 * Math.sqrt(m * kp)), 'N·s/m'],
    )
  },
  contact: ([mass, mu, force, acc]) => {
    const load = mass * (9.81 + acc),
      f = 2 * force * mu
    return result(
      '双指抗滑裕度',
      '单指法向力 (N)',
      '力 (N)',
      1,
      [
        ['摩擦上限', steps(81, (i) => 2 * mu * i)],
        ['所需支撑力', steps(81, () => load)],
      ],
      '竖直提拉',
      '2\\mu N\\ge m(g+a)',
      'N_{min}=\\frac{m(g+a)}{2\\mu}=' + fmt(load / (2 * mu)) + '\\,\\mathrm N',
      f > load ? '有静摩擦裕度' : '临界或滑落',
      ['摩擦上限', fmt(f), 'N'],
      ['提拉需求', fmt(load), 'N'],
      ['裕度', fmt(f - load), 'N'],
    )
  },
  trajectory: ([distance, duration, limit]) => {
    const velocity = steps(101, (i) => {
      const t = i / 100
      return (30 * t * t * (1 - t) ** 2 * distance) / duration
    })
    const peak = velocity[50]
    return result(
      '五次时间缩放',
      '时间 (s)',
      '速度 (mm/s)',
      duration / 100,
      [
        ['五次轨迹', velocity],
        ['匀速参考', steps(101, () => distance / duration)],
        ['速度上限', steps(101, () => limit)],
      ],
      '端点静止轨迹',
      's(u)=10u^3-15u^4+6u^5',
      'v_{max}=1.875D/T=' + fmt(peak) + '\\,\\mathrm{mm/s}',
      peak > limit ? '超过速度上限' : '速度约束通过',
      ['峰值速度', fmt(peak), 'mm/s'],
      ['最短用时', fmt((distance * 1.875) / limit, 3), 's'],
      ['峰值加速度', fmt((10 * distance) / Math.sqrt(3) / duration ** 2), 'mm/s²'],
    )
  },
} satisfies Record<string, Run>
