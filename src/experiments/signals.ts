export type Series = [string, number[]]
export type Terrain = {
  blocked: number[]
  margin: number[]
  path: number[]
  closed: number[]
  cols: number
  rows: number
}
export type Result = {
  title: string
  formula: string
  live: string
  label: string
  data: (string | number)[][]
  chart: { heading: string; x: string; y: string; spacing: number; series: Series[] }
  map?: Terrain
}
export function result(
  heading: string,
  x: string,
  y: string,
  spacing: number,
  series: Series[],
  title: string,
  formula: string,
  live: string,
  label: string,
  ...data: (string | number)[][]
): Result {
  return { chart: { heading, x, y, spacing, series }, title, formula, live, label, data }
}
export type Run = (p: number[]) => Result
export const fmt = (n: number, d = 2) => Number(n.toFixed(d)).toString()
export const steps = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i))
export const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x))
export const end = (xs: number[]) => xs[xs.length - 1]
export const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length

// Same deterministic sensor samples on every run, so a change in parameters
// is the only source of differences in a comparison.
export function randomStream() {
  let seed = 104729
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}
