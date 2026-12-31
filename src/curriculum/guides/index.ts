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
