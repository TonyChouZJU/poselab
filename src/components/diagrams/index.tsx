import type { ComponentType } from 'react'
import type { Id } from '../../curriculum'
import { Feedback, AxisProjection, Ring, Heights } from './foundations'
import { Transform, IK, Jacobian, Projection } from './spatial'
import { Observations, Routes, Chord } from './handEye'
import { Timing, Support, Cone } from './mechanics'
import { Gradient, World, Actions, Attention, Confusion } from './models'
export { DiagramContext } from './frame'

const figures: Partial<Record<Id, Record<number, ComponentType>>> = {
  feedback: { 1: Feedback },
  rotation: { 0: AxisProjection },
  workspace: { 1: Ring },
  fk: { 1: Heights },
  transform: { 1: Transform },
  pose: { 1: Transform },
  ik: { 1: IK },
  jacobian: { 0: Jacobian },
  camera: { 2: Projection },
  depth: { 1: Projection },
  calibration: { 0: Observations, 1: Routes, 2: Chord },
  timing: { 2: Timing },
  contact: { 1: Support },
  grasp: { 1: Cone },
  gradient: { 2: Gradient },
  world: { 1: World },
  attention: { 2: Attention },
  vla: { 2: Actions },
  threshold: { 1: Confusion },
}
export function Diagram({ id, step }: { id: Id; step: number }) {
  const Drawing = figures[id]?.[step]
  return Drawing ? <Drawing /> : null
}
