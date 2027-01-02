import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import katex from 'katex'
import { initial } from '../src/curriculum'
import { parameters, studies } from '../src/curriculum/studies'
import { lessons } from '../src/curriculum/foundationSteps'
import { models, velocityStudy, type FoundationId } from '../src/experiments/foundations'
import { planar } from '../src/experiments/spatial'
const close = (a: number, b: number, tol = 1e-7) => assert(Math.abs(a - b) < tol, a + ' vs ' + b)

for (const id of Object.keys(models) as FoundationId[]) {
  test(id + ' has valid derivations, complete presets, matching Python and browser output', () => {
    const meta = studies[id],
      params = parameters(id)
    const { symbols, steps } = lessons[id]
    assert.equal(steps.length, 5)
    for (const formula of [...symbols.map((r) => r[0]), ...steps.map((r) => r[2])])
      katex.renderToString(formula, { displayMode: true, strict: 'error', throwOnError: true })
    const defaults = params.map((p) => p[3])
    assert.deepEqual(defaults.slice(0, initial(id).length), initial(id))
    const cases = [
      defaults,
      ...meta.presets.map((r) => r[1]),
      params.map((p) => p[1]),
      params.map((p) => p[2]),
    ]
    for (const i of meta.factors) {
      const [, min, max, , , step = 1] = params[i]
      const n = Math.round((max - min) / step)
      for (let j = 0; j <= n; j++) {
        const sample = defaults.map((x, k) => (i === k ? +(min + j * step).toFixed(6) : x))
        assert(models[id](sample).metrics.every(Number.isFinite))
        if (j === Math.floor(n / 3)) cases.push(sample)
      }
    }
    const path = 'examples/foundations/' + id + '.py'
    const py = execFileSync(
      'python3',
      [
        '-I',
        '-c',
        'import json, runpy, sys\nrun=runpy.run_path(sys.argv[1])["run"]\nprint(json.dumps([run(*args) for args in json.load(sys.stdin)]))',
        path,
      ],
      { encoding: 'utf8', input: JSON.stringify(cases) },
    )
    const expected = JSON.parse(py) as number[][]
    const output = execFileSync('python3', ['-I', path], { encoding: 'utf8' }).trim().split('\n')
    assert.equal(output.length, 4)
    expected[0].forEach((x, i) => close(+output[i].split(' = ')[1], x, 1e-6))
    cases.forEach((input, k) => {
      assert.equal(input.length, params.length)
      input.forEach((x, i) => assert(x >= params[i][1] && x <= params[i][2]))
      const m = models[id](input).metrics
      assert.equal(m.length, 4)
      m.forEach((x, i) => close(x, expected[k][i], 1e-6))
    })
  })
}

test('Known limits and invariants in the first two modules', () => {
  const get = (id: FoundationId, i: number) => models[id](studies[id].presets[i][1]).metrics
  close(get('rotation', 1)[0], 0)
  close(get('rotation', 2)[0], 120)
  close(get('transform', 1)[0], 5 * get('transform', 0)[0])
  close(get('transform', 2)[2], Math.hypot(130, 30))
  close(get('workspace', 0)[2], 30)
  close(get('workspace', 1)[3], 460)
  assert(get('workspace', 2)[3] < 0 && get('workspace', 2)[2] === 0)
  close(get('fk', 1)[0], 0)
  close(get('fk', 2)[0], 200 * Math.sin(Math.PI / 360))
  close(get('fk', 3)[0], 5)
  close(get('ik', 1)[1], 4)
  close(get('ik', 1)[0], 1)
  close(get('ik', 3)[1], 50)
  close(get('jacobian', 0)[0], 60)
  close(get('jacobian', 1)[0], 0)
  assert(get('jacobian', 2)[1] > get('jacobian', 3)[1])
  const [rmse, final] = models.feedback([2, 60, 4, 4, 0, 0]).metrics
  close(final, 2.009, 0.001)
  assert(rmse > final)
})
test('Velocity allocation respects the budget and the null space at both ranks', () => {
  for (const q of [
    [0, 0, 0],
    [15, 65, -55],
    [20, 180, -180],
  ]) {
    const args = [...q, 90, 35, 0, 4]
    const a = velocityStudy([...args, 0]),
      b = velocityStudy([...args, 1])
    a.actual.forEach((x, i) => close(x, b.actual[i]))
    close(Math.hypot(...a.q.map((x, i) => x - b.q[i])), 1)
    const constrained = velocityStudy([...q, 45, 90, 1, 0.2, 0.8])
    close(Math.hypot(...constrained.q), 0.2)
    planar(q, [210, 170, 120]).jac.forEach((row, i) =>
      close(
        row.reduce((s, x, k) => s + x * constrained.q[k], 0),
        constrained.actual[i],
      ),
    )
  }
})

test('The batch example exports paired readings across all seven topics', () => {
  const rows = execFileSync('python3', ['-B', 'examples/compare_foundations.py'], { encoding: 'utf8' })
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(','))
  assert.equal(rows.length, 46)
  assert.equal(new Set(rows.map((r) => r[0])).size, 7)
  for (const row of rows) {
    assert.equal(row.length, 7)
    assert([2, 4, 6].every((i) => Number.isFinite(+row[i])))
  }
  const fk = rows.filter((row) => row[0] === 'FK')
  assert.equal(fk.length, 6)
  fk.forEach((row) => {
    const values = [...studies.fk.presets[0][1]]
    values[6] = Number(row[2])
    const metrics = models.fk(values).metrics
    close(metrics[0], Number(row[4]), 1e-6)
    close(metrics[1], Number(row[6]), 1e-6)
  })
})
