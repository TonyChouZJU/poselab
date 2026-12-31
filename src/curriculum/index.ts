import { bridges } from './bridges'
import { spatial } from './spatial'
import { physics } from './physics'
import { policies } from './learning'
import { decision } from './decision'
import type { Lesson } from './types'
import type { ExperimentId } from '../experiments'
export type { Param, Lesson } from './types'
export type SpatialId = keyof typeof spatial
export type Id = SpatialId | ExperimentId
export const course: Record<Id, Lesson> = {
  ...spatial,
  ...physics,
  ...policies,
  ...decision,
  ...bridges,
}
export const chapters = [
  '本体与空间数学',
  '机器人运动学',
  '视觉与状态估计',
  '动力学与控制',
  '抓取与运动规划',
  '数据与策略学习',
  '世界模型与 VLA',
  '具身决策与评测',
]
export const ids: Id[] = [
  'feedback',
  'rotation',
  'transform',
  'workspace',
  'fk',
  'ik',
  'jacobian',
  'camera',
  'calibration',
  'depth',
  'pose',
  'filter',
  'timing',
  'dynamics',
  'control',
  'contact',
  'grasp',
  'constraints',
  'astar',
  'trajectory',
  'gradient',
  'cloning',
  'shift',
  'reinforcement',
  'diffusion',
  'identify',
  'world',
  'attention',
  'vla',
  'chunks',
  'skills',
  'agent',
  'threshold',
  'evaluation',
  'placement',
]
export const modules = chapters.map((title, i) => ({
  title,
  ids: ids.filter((id) => course[id].group === i),
}))
export const initial = (id: Id) => course[id].params.map((p) => p[3])
