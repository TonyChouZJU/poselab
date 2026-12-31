export type Example = { text: string; values: number[] }
export type Guide = {
  story: string
  symbols: [string, string][]
  steps: [string, string][]
  title: string
  cases: [Example, Example]
  read: string
  python: string
  output: string
}
