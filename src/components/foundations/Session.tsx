import {
  createContext,
  useContext,
  useImperativeHandle,
  useMemo,
  useState,
  type RefObject,
  type ReactNode,
} from 'react'
import { studies, parameters, setting } from '../../curriculum/studies'
import { models, isFoundation, type FoundationId } from '../../experiments/foundations'
import { useLab } from '../diagrams/frame'
import { fmt } from '../../experiments/signals'

export const display = (n: number) =>
  Math.abs(n) > 0 && Math.abs(n) < 0.0005 ? n.toExponential(2) : fmt(n, 3)
function useStudyState(id: FoundationId, record: RefObject<string>) {
  const { values, change } = useLab()
  const meta = studies[id]
  const [extra, update] = useState(() => meta.extras.map((p) => p[3]))
  const params = useMemo(() => parameters(id), [id])
  const inputs = useMemo(() => [...values, ...extra], [values, extra])
  const result = useMemo(() => models[id](inputs), [id, inputs])
  function load(all: number[]) {
    change(all.slice(0, values.length))
    update(all.slice(values.length))
  }
  function set(i: number, x: number) {
    const next = [...inputs]
    next[i] = x
    load(next)
  }
  const summary = meta.metrics
    .map(([title, unit], i) => title + ' ' + display(result.metrics[i]) + unit)
    .join('，')
  useImperativeHandle(
    record,
    () =>
      [
        '【影响因素】',
        params.map((p, i) => p[0] + ' ' + setting(p, inputs[i])).join('，'),
        summary,
        'python3 ' + id + '.py ' + inputs.join(' '),
        '',
      ].join('\n'),
    [summary, params, inputs, id],
  )
  return { meta, id, params, inputs, result, load, set, summary }
}
const SessionContext = createContext<ReturnType<typeof useStudyState> | null>(null)
export const useStudy = () => useContext(SessionContext)!
type Props = { record: RefObject<string>; children: ReactNode }
function Session({ id, record, children }: Props & { id: FoundationId }) {
  const value = useStudyState(id, record)
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
export function Scope({ record, children }: Props) {
  const { id } = useLab()
  return isFoundation(id) ? (
    <Session key={id} id={id} record={record}>
      {children}
    </Session>
  ) : (
    <>{children}</>
  )
}
