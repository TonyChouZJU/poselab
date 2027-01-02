import { lessons } from '../foundationSteps'
import type { Id } from '..'
import type { Guide } from './types'
import { foundations } from './foundations'
import { vision } from './vision'
import { motion } from './motion'
import { policies } from './policies'
import { models } from './models'
import { decisions } from './decisions'

export const guides: Record<Id, Guide> = {
  ...foundations,
  ...vision,
  ...motion,
  ...policies,
  ...models,
  ...decisions,
}

// Include advanced symbols both beside the derivation and in the math reference.
for (const key of Object.keys(lessons) as (keyof typeof lessons)[]) {
  const base = foundations[key]
  guides[key] = { ...base, symbols: [...base.symbols, ...lessons[key].symbols] }
}
