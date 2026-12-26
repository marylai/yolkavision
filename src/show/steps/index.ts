import type { StepId, StepModule } from '../types'
import { barbook } from './barbook'
import { ceremony } from './ceremony'
import { charades } from './charades'
import { court } from './court'
import { freeze } from './freeze'
import { furniture } from './furniture'
import { majority } from './majority'
import { memory } from './memory'
import { portraits } from './portraits'
import { selfies } from './selfies'
import { shake } from './shake'
import { snowstorm } from './snowstorm'
import { tradition } from './tradition'

// The registry the engine reads.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const STEPS: Record<StepId, StepModule<any>> = {
  majority,
  selfies,
  snowstorm,
  court,
  tradition,
  barbook,
  furniture,
  freeze,
  charades,
  shake,
  portraits,
  memory,
  ceremony,
}
