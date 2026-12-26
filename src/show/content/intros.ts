import type { StepId } from '../types'

// The slide before each game: its name, the rules, who drinks. The game
// starts when every phone has tapped Ready. Snowstorm! has no slide, because
// it is a surprise; the slide before it warns the players once.

export interface Intro {
  title: string
  rules: string[]
  /** Only for games where somebody drinks. */
  drinks?: string
}

export const INTROS: Partial<Record<StepId, Intro>> = {
  tradition: {
    title: 'Whose Tradition?',
    rules: ['Which country does this New Year custom come from?', 'Warmup: no points.'],
  },
  majority: {
    title: 'Majority Rules',
    rules: ['Tap the answer you prefer.', 'With the majority: 1 point.'],
    drinks: 'The minority drinks. A tie: everyone drinks.',
  },
  selfies: {
    title: 'Selfie Orders',
    rules: [
      'Take the selfie the TV orders. 30 seconds.',
      'Vote for the best one. Each vote: 1 point.',
      'From now on, when you see SNOWSTORM!, tap your phone until the button is full. The slowest drinks.',
    ],
  },
  barbook: {
    title: 'Gay Bar or Christian Book?',
    rules: ['You see a name. Which one is it?', 'Right: 1 point.'],
    drinks: 'Wrong or silent: drink.',
  },
  shake: {
    title: 'Champagne Shake',
    rules: ['Shake your phone to pop the bottle. Hold it tight!', 'The three fastest get 3, 2 and 1 points.'],
  },
  furniture: {
    title: 'Meet the Furniture',
    rules: ['Guess the name of the furniture.', 'Right: 1 point.'],
  },
  charades: {
    title: 'Reverse Charades',
    rules: [
      'Your partner tells you how to move. Guess what you are doing. 30 seconds.',
      'Audience: stay quiet, then you get 10 seconds to shout.',
      'Actor right: 1 point each. Only the audience right: 1 point for the partner.',
    ],
  },
  memory: {
    title: 'Draw by Memory',
    rules: [
      'Fold an A4 sheet into eight squares. Write your name on it.',
      'Draw eight characters from memory, 45 seconds each.',
      'Vote for the best drawings. Each vote: 1 point.',
    ],
  },
}
