// Draw by Memory: what goes into the eight squares, in drawing order.

export interface Drawing {
  id: string
  /** Goes after "Draw". */
  draw: string
  /** Goes after "Hold up your". */
  held: string
}

export const DRAWINGS: Drawing[] = [
  { id: 'mickey', draw: 'Mickey Mouse', held: 'Mickey Mouse' },
  { id: 'plankton', draw: 'Plankton from SpongeBob', held: 'Plankton' },
  { id: 'shrek', draw: 'Shrek', held: 'Shrek' },
  { id: 'homer', draw: 'Homer Simpson', held: 'Homer Simpson' },
  { id: 'piglet', draw: 'Piglet from Winnie the Pooh', held: 'Piglet' },
  { id: 'bulbasaur', draw: 'Bulbasaur', held: 'Bulbasaur' },
  { id: 'naruto', draw: 'Naruto', held: 'Naruto' },
  { id: 'neighbour', draw: 'the person to your right', held: 'neighbour' },
]
