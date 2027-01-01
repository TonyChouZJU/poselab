import { createContext, useContext, useState, useMemo, type ReactNode } from 'react'
import { defaults, solve, type Result, type Settings } from '../../experiments/handeye/solve'
const CourseContext = createContext<{
  settings: Settings
  result: Result
  set: (patch: Partial<Settings>) => void
  frame: number
  setFrame: (i: number) => void
  stage: number
  setStage: (i: number) => void
} | null>(null)
export const useSession = () => useContext(CourseContext)!
export function HandEyeSession({ children }: { children: ReactNode }) {
  const [settings, update] = useState<Settings>(defaults)
  const [frame, select] = useState(0)
  const [stage, setStage] = useState(0)
  const result = useMemo(() => solve(settings), [settings])
  function set(patch: Partial<Settings>) {
    if (patch.n !== undefined) select(Math.min(frame, patch.n - 1))
    update((prev) => ({ ...prev, ...patch }))
  }
  return (
    <CourseContext.Provider value={{ settings, result, set, frame, setFrame: select, stage, setStage }}>
      {children}
    </CourseContext.Provider>
  )
}
export function MountSwitch() {
  const { settings, set } = useSession()
  return (
    <div className="heChoice" role="group" aria-label="安装方式">
      <button aria-pressed={settings.mode === 'wrist'} onClick={() => set({ mode: 'wrist' })}>
        眼在手上
      </button>
      <button aria-pressed={settings.mode === 'fixed'} onClick={() => set({ mode: 'fixed' })}>
        眼在手外
      </button>
    </div>
  )
}
export const poseName = (wrist: boolean) => (wrist ? '手腕 ← 相机' : '基座 ← 相机')
export const num = (n: number, k = 2) => (Math.abs(n) < 0.5 * 10 ** -k ? (0).toFixed(k) : n.toFixed(k))
export function Range({
  name,
  value,
  display,
  min = 0,
  max,
  onValue,
}: {
  name: string
  value: number
  min?: number
  max: number
  display: string
  onValue: (n: number) => void
}) {
  return (
    <label className="heRange">
      <span>
        {name}
        <output>{display}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-label={name}
        onChange={(e) => onValue(+e.target.value)}
        style={{
          background:
            'linear-gradient(to right,var(--cyan) ' +
            (100 * (value - min)) / (max - min) +
            '%,#343e4b 0)',
        }}
      />
    </label>
  )
}
