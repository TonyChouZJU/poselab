import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaults, errors, pose, solve, stats } from '../src/experiments/handeye/solve'
import { chain } from '../src/experiments/spatial'

for (const mode of ['wrist', 'fixed'] as const) {
  const s = { ...defaults, mode }
  test(mode + ' recovers the complete calibration in both coordinate chains', () => {
    const result = solve({ ...s, robot: 0, pixel: 0, corners: 2 })
    assert.equal(result.rank, 3)
    assert.equal(result.held.length, 6)
    assert(
      result.quality &&
        result.quality.mm < 1e-5 &&
        result.quality.deg < 1e-5 &&
        result.quality.held < 1e-5,
    )
    for (const { camera, board, F, H } of result.measured) {
      for (const e of [
        errors(chain(camera, H), board),
        errors(chain(F, result.estimate!, H), result.Y),
      ]) {
        assert(e.mm < 1e-5 && e.deg < 1e-5)
      }
    }
  })
  test(
    mode + ' agrees with OpenCV Park for noisy data and every PnP RMS matches its projected points',
    () => {
      const result = solve(s)
      const err = errors(result.estimate!, pose(stats(mode).reference))
      assert(err.mm < 1e-5 && err.deg < 1e-5)
      assert(result.quality && result.quality.held > 0)
      const noisier = solve({ ...s, robot: 3 })
      assert.equal(noisier.rms, result.rms)
      assert.notEqual(noisier.quality!.mm, result.quality.mm)
      for (const profile of ['wide', 'narrow', 'single', 'slide'] as const) {
        for (const corners of [0, 1, 2]) {
          const batch = solve({ ...s, n: 24, profile, corners, pixel: 4 })
          for (const { uv, reprojected, rms } of batch.measured) {
            assert.equal(uv.length, 70)
            const e = Math.sqrt(uv.reduce((s, x, j) => s + (x - reprojected[j]) ** 2, 0) / 35)
            assert(Math.abs(e - rms) < 2e-6)
          }
        }
      }
    },
  )
  test(mode + ' rejects degenerate motion even when robot readings are noisy', () => {
    for (const n of [3, 12, 24]) {
      for (const profile of ['single', 'slide'] as const) {
        const out = solve({ ...s, n, profile, robot: 3 })
        assert.equal(out.rank, profile === 'single' ? 2 : 0)
        assert.equal(out.estimate, null)
        assert.equal(out.quality, null)
      }
    }
    const trials = stats(mode)
    assert(trials.pose[1].stats[0] > trials.pose[0].stats[0])
    assert(trials.count[0].stats[0] > trials.count.at(-1)!.stats[0])
    for (const factor of [trials.pose, trials.count, trials.robot, trials.pixel]) {
      for (const row of factor) {
        assert(row.stats[0] <= row.stats[2] && row.stats[1] <= row.stats[3])
      }
    }
  })
}
