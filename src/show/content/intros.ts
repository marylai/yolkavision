import type { StepId } from '../types'

// The slide before each game: its name, the rules, who drinks. The game
// starts when every phone has tapped Ready. Snowstorm! has no slide, because
// it is a surprise; the slide before it warns the players once.

export interface Intro {
  title: string
  rules: string[]
  drinks: string
}

export const INTROS: Partial<Record<StepId, Intro>> = {
  tradition: {
    title: 'Whose Tradition?',
    rules: [
      'You see a New Year custom. Tap the country it comes from.',
      'This is the warmup: 10 questions, no points. We check that every phone works.',
    ],
    drinks: 'Nobody drinks.',
  },
  majority: {
    title: 'Majority Rules',
    rules: ['Two answers. Tap the one you prefer.', 'You are with the majority: 1 point. 8 questions, 15 seconds each.'],
    drinks: 'The minority drinks, and so does anyone who does not answer. A tie: everyone drinks.',
  },
  selfies: {
    title: 'Selfie Orders',
    rules: [
      'The TV gives an order. Take a selfie that fits, in 30 seconds.',
      'Then vote for the best one. Each vote is 1 point. 3 orders.',
      'From now on, watch out for SNOWSTORM! Put the phone flat on your head, screen down. The slowest drinks.',
    ],
    drinks: 'Nobody drinks for a bad selfie.',
  },
  barbook: {
    title: 'Gay Bar or Christian Book?',
    rules: ['You see a name. Is it a gay bar or a Christian book?', '20 names, 10 seconds each. Right: 1 point.'],
    drinks: 'Wrong or silent: drink.',
  },
  shake: {
    title: 'Champagne Shake',
    rules: ['Shake your phone to build pressure in your bottle. You have 20 seconds.', 'The three fastest get 3, 2 and 1 points. Hold your phone tight!'],
    drinks: 'Nobody drinks.',
  },
  furniture: {
    title: 'Meet the Furniture',
    rules: ['Every piece of furniture here has a human name. Guess it.', '18 pieces, 15 seconds each. Right: 1 point.'],
    drinks: 'Nobody drinks.',
  },
  charades: {
    title: 'Reverse Charades',
    rules: [
      'One player acts without knowing what. The partner sees the activity and says how to move, but not what it is.',
      'The actor has 30 seconds to guess. The others keep quiet, then get 10 seconds to shout.',
      'The actor is right: 1 point each. Only the audience is right: 1 point for the partner. Close enough counts.',
    ],
    drinks: 'Nobody drinks. 3 rounds, a new partner each time.',
  },
  memory: {
    title: 'Draw by Memory',
    rules: [
      'Take a pen and an A4 sheet. Put your name on it and fold it into eight squares.',
      'Draw eight characters from memory, 45 seconds each.',
      'Then hold up your drawings and vote for the best. Each vote is 1 point.',
    ],
    drinks: 'Nobody drinks.',
  },
}
