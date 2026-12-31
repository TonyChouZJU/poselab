import { bridges } from './bridges'
import { physics } from './physics'
import { learning } from './learning'
import { decision } from './decision'
import { planning } from './planning'
export const experiments = { ...physics, ...planning, ...learning, ...decision, ...bridges }
export type ExperimentId = keyof typeof experiments
export const isExperiment = (id: string): id is ExperimentId => Object.hasOwn(experiments, id)
