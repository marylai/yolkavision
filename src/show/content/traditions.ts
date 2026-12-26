export interface Tradition {
  id: string
  custom: string
  country: string
  /** Three countries where this custom is not a known tradition. */
  wrong: [string, string, string]
  fact: string
  /** Where the claim was checked. A test refuses an empty source. */
  source: string
  /** false until the source has been read and the claim confirmed. */
  verified: boolean
}

// Every entry needs a checked source before the party. `verified` records
// whether that check has happened. All 10 were read on 2026-12-24.
export const TRADITIONS: Tradition[] = [
  {
    id: 'grapes',
    custom: 'Eating twelve grapes at midnight, one with each chime of the clock.',
    country: 'Spain',
    wrong: ['Germany', 'Japan', 'Russia'],
    fact: 'Each grape stands for one lucky month of the year ahead.',
    source: 'https://en.wikipedia.org/wiki/Twelve_Grapes',
    verified: true,
  },
  {
    id: 'dinner-for-one',
    custom: 'Watching the same English comedy sketch from 1963 on TV every New Year\'s Eve.',
    country: 'Germany',
    wrong: ['Italy', 'Spain', 'Japan'],
    fact: 'The sketch is "Dinner for One". It is far less known in Britain.',
    source: 'https://en.wikipedia.org/wiki/Dinner_for_One',
    verified: true,
  },
  {
    id: 'wish-ash',
    custom: 'Writing a wish on paper, burning it, and drinking the ash in champagne before the clock stops chiming.',
    country: 'Russia',
    wrong: ['Spain', 'Japan', 'Brazil'],
    fact: 'The wish only counts if the glass is empty before the last chime.',
    source: 'https://www.redtedart.com/?p=26247',
    verified: true,
  },
  {
    id: 'lentils',
    custom: 'Eating lentils after midnight, because they look like small coins.',
    country: 'Italy',
    wrong: ['Denmark', 'Japan', 'Scotland'],
    fact: 'The lentils are often served with a sausage called cotechino.',
    source: 'https://en.wikipedia.org/wiki/Cotechino',
    verified: true,
  },
  {
    id: 'first-foot',
    custom: 'Waiting for the first visitor after midnight, who should bring coal, bread or whisky.',
    country: 'Scotland',
    wrong: ['Italy', 'Russia', 'Brazil'],
    fact: 'The custom is called first-footing. A tall, dark-haired man is the luckiest first visitor.',
    source: 'https://en.wikipedia.org/wiki/First-foot',
    verified: true,
  },
  {
    id: 'bells-108',
    custom: 'Ringing a temple bell 108 times around midnight.',
    country: 'Japan',
    wrong: ['Greece', 'Russia', 'Spain'],
    fact: 'Each ring clears away one of 108 worldly desires.',
    source: 'https://en.wikipedia.org/wiki/Japanese_New_Year',
    verified: true,
  },
  {
    id: 'plates',
    custom: 'Smashing old plates against the doors of friends.',
    country: 'Denmark',
    wrong: ['Italy', 'Japan', 'Brazil'],
    fact: 'A big pile of broken plates at your door means you have many friends.',
    source: 'https://www.sbs.com.au/news/article/from-eating-grapes-to-breaking-dishes-how-cultures-around-the-world-celebrate-the-new-year/jaox3ybk7',
    verified: true,
  },
  {
    id: 'vasilopita',
    custom: 'Baking a coin into a cake that is cut at New Year. Whoever finds the coin has a lucky year.',
    country: 'Greece',
    wrong: ['Germany', 'Japan', 'Scotland'],
    fact: 'The cake is called vasilopita.',
    source: 'https://en.wikipedia.org/wiki/Vasilopita',
    verified: true,
  },
  {
    id: 'seven-waves',
    custom: 'Wearing white on the beach and jumping over seven waves at midnight.',
    country: 'Brazil',
    wrong: ['Denmark', 'Russia', 'Germany'],
    fact: 'People make wishes as they jump. The waves honour Iemanjá, goddess of the sea.',
    source: 'https://www.riotimesonline.com/a-guide-to-new-years-eve-traditions-in-rio-de-janeiro/',
    verified: true,
  },
  {
    id: 'suitcase',
    custom: 'Walking around the block with an empty suitcase at midnight, to bring a year full of travel.',
    country: 'Colombia',
    wrong: ['Germany', 'Japan', 'Scotland'],
    fact: 'Some people run, to travel more.',
    source: 'https://www.mycolombianrecipes.com/colombian-christmas-and-new-years-traditions/',
    verified: true,
  },
]
