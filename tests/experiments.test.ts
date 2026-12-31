import { test } from 'node:test'
import assert from 'node:assert/strict'
import katex from 'katex'
import { course, ids, initial, modules } from '../src/curriculum'
import { outlines } from '../src/curriculum/path'
import { guides } from '../src/curriculum/guides'
import { execFileSync } from 'node:child_process'
import { resources } from '../src/curriculum/resources'
import { experiments, isExperiment } from '../src/experiments'
import { wilson } from '../src/experiments/decision'
import { calculate, matrix } from '../src/experiments/readouts'
import { forward, rows, handEye } from '../src/experiments/spatial'
import { search } from '../src/experiments/planning'
import { train } from '../src/experiments/learning'

test('Every lesson has worked examples, symbols, derivations and sources', () => {
  assert.equal(modules.length, 8)
  assert.equal(outlines.length, modules.length)
  assert.deepEqual(
    modules.flatMap((m) => m.ids),
    ids,
  )
  assert.deepEqual([...new Set(ids)].sort(), Object.keys(course).sort())
  for (const id of ids) {
    assert.equal(course[id].theory.length, 3)

    const g = guides[id]
    assert.equal(g.steps.length, course[id].theory.length)
    assert(g.symbols.length >= 4)
    for (const s of [...g.steps.map((step) => step[1]), ...g.symbols.map((sym) => sym[0])]) {
      katex.renderToString(s, { throwOnError: true, strict: 'error' })
    }
    assert.notDeepEqual(g.cases[0].values, g.cases[1].values)
    for (const { values } of g.cases) {
      assert.equal(values.length, course[id].params.length)
      course[id].params.forEach(([, min, max, , , step = 1], i) => {
        assert(values[i] >= min && values[i] <= max, id)
        const x = (values[i] - min) / step
        assert(Math.abs(Math.round(x) - x) < 1e-5, id + ' ' + values[i])
      })
      const { formula, live } = calculate(id, values)
      assert(!/undefined|NaN|Infinity/.test(formula + live), id)
    }
    assert.equal(resources(id).length, 2)
    for (const [title, url] of resources(id)) assert(title && new URL(url).protocol === 'https:')
  }
})

test('Numerical experiments give finite, typesettable results at defaults and all parameter corners', () => {
  for (const id of ids.filter(isExperiment)) {
    const { params } = course[id]
    const cases = [
      initial(id),
      ...Array.from({ length: 1 << params.length }, (_, i) =>
        params.map((p, j) => p[i & (1 << j) ? 2 : 1]),
      ),
    ]
    for (const values of cases) {
      const { chart, data, formula, live } = experiments[id](values)
      assert(!/NaN|Infinity|undefined/.test(JSON.stringify([data, formula, live])), id)
      for (const s of [formula, live]) katex.renderToString(s, { throwOnError: true, strict: 'error' })
      chart.series.forEach(([, ys]) => {
        assert(ys.length >= 2 && ys.length === chart.series[0][1].length, id)
        assert(ys.every(Number.isFinite), id)
      })
    }
  }
})
test('Feedback rejects a disturbance and sensor bias shifts the steady state', () => {
  const [closed, open, sensor] = experiments
    .feedback([4, 60, 4, 4])
    .chart.series.map(([, ys]) => ys.at(-1)!)
  assert(Math.abs(closed - 97) < 0.01)
  assert(Math.abs(open - 116) < 0.01)
  assert.equal(sensor - closed, 4)
  assert.deepEqual(experiments.filter(initial('filter')), experiments.filter(initial('filter')))
  const delay = experiments.timing([800, 80, 80, 0])
  assert.equal(delay.chart.series[1][1][40], 64)
  assert.equal(delay.chart.series[0][1][40], 0)
})
test('Newtonian acceleration, friction bound, critical damping and quintic peak speed', () => {
  assert.equal(experiments.dynamics([3, 12, 0]).chart.series[0][1].at(-1), 12)
  assert.equal(experiments.contact([2, 0.4, 30, 3]).data[2][1], '-1.62')
  const xs = experiments.control([25, 10, 1, 0]).chart.series[0][1]
  assert(xs.every((x, i) => x <= 1 && (!i || x >= xs[i - 1])))
  const speed = experiments.trajectory([600, 2, 500]).chart.series[0][1]
  assert.equal(speed[0] + speed.at(-1)!, 0)
  assert.equal(Math.max(...speed), 562.5)
})
test('Inflating obstacles changes a direct route into a detour or an impossible path', () => {
  assert.equal(search(1, 0, 12).path.length - 1, 18)
  const { path, blocked, margin, cols } = search(1, 1, 12)
  assert(path.length > 19)
  path.forEach((p, i) => {
    assert(!blocked.includes(p) && !margin.includes(p))
    if (i) assert([1, cols].includes(Math.abs(p - path[i - 1])))
  })
  assert.equal(search(1, 2, 12).path.length, 0)
  assert.equal(search(5, 2, 12).path.length - 1, 18)
})
test('Policy models match their analytical limits', () => {
  const bc = experiments.cloning([4, 10, 25, 0]).chart.series
  assert.deepEqual(bc[0][1], bc[2][1])
  const q = train(0.35, 0.95, 0.15, 300)
  assert(Math.abs(q.q[0][1] - (0.95 ** 5 - (0.02 * (1 - 0.95 ** 5)) / 0.05)) < 1e-6)
  const [left, right] = experiments.diffusion([30, 36, 15]).chart.series
  left[1].forEach((x, i) => assert.equal(x, -right[1][i]))
  const prediction = experiments.world([0.96, 0.96, 1, 25]).chart.series
  assert.equal(prediction[0][1].at(-1), 100)
  const [actual, , matched] = experiments.vla([50, 60, 32, 60]).chart.series
  assert.deepEqual(actual[1], matched[1])
  const [step, , goal] = experiments.chunks([1, 0, 65, 40]).chart.series
  assert.deepEqual(step[1], goal[1])
})
test('Distinguish reported success, Wilson uncertainty and placement margin', () => {
  const [placed, reported] = experiments.agent([0.65, 0, 0, 4]).chart.series
  assert.equal(placed[1].at(-1), 65)
  assert.equal(reported[1].at(-1), 100)
  assert(wilson(10, 10)[0] < wilson(100, 100)[0])
  assert(Math.abs(wilson(10, 10)[0] - 0.72246) < 0.0001)
  assert.equal(experiments.placement(initial('placement')).data[2][1], '-4')
  assert.equal(experiments.placement([26, 0, 40, 26, 94]).data[2][1], '22')
})

test('All spatial formulas and both transform chains for J1–J6 render with paired delimiters', () => {
  const render = (s: string) =>
    katex.renderToString(s, { displayMode: true, strict: 'error', throwOnError: true })
  for (const id of ids) {
    if (isExperiment(id)) continue
    for (const key of [1, 2, 3] as const) {
      const values = course[id].params.map((p) => p[key])
      const { formula, live } = calculate(id, values)
      assert(!/NaN|Infinity/.test(live))
      render(formula)
      render(live)
      if (id === 'fk') {
        const { local, frames } = forward(values)
        for (const transform of [...local, ...frames.slice(1)]) {
          const html = render(matrix(rows(transform)))
          assert(html.includes('mopen') && html.includes('mclose'))
        }
      }
    }
  }
})

test('Homogeneous matrix notation suppresses last-row floating point drift', () => {
  const p = handEye([85, 20, 68])
  for (const pose of [p.Hi, p.Hj, p.boardI, p.boardJ, p.A, p.B, p.left, p.right, p.residual]) {
    assert(matrix(rows(pose)).endsWith('0&0&0&1\\end{bmatrix}'))
  }
})

test('Python examples reproduce the printed outputs', () => {
  for (const id of ids) {
    const g = guides[id]
    assert.equal(
      execFileSync('python3', ['-I', '-c', g.python], { encoding: 'utf8', timeout: 3000 }).trim(),
      g.output,
      id,
    )
  }
})
test('Model identification, gradient limits, attention, shift, affordances and thresholds', () => {
  const e = experiments
  assert.equal(e.gradient([1, 0, 40]).chart.series[0][1][1], 0.5)
  assert.equal(e.gradient([2, 0, 40]).chart.series[0][1][20], 0)
  const [b, c] = e.shift([0.05, 0, 40]).chart.series
  assert(b[1].every((y, i) => Math.abs(y - c[1][i]) < 1e-9))
  assert.equal(e.identify([0.9, 0, 10]).data[0][1], '0.9')
  assert.equal(e.attention([50, 0.2, 200]).data[2][1], '0')
  assert.equal(e.skills([80, 0.1, 0.9]).label, '首选先清障')
  assert.equal(e.skills([80, 0.8, 0.9]).label, '首选直接抓取')
  assert.equal(e.threshold([50, 10, 2]).data[2][1], 14)
  assert.equal(e.threshold([70, 10, 2]).data[2][1], 6)
})
