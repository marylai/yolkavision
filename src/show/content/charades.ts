export interface Activity {
  id: string
  /** What the guesser acts out, as the explainer and the reveal show it. */
  name: string
  /** Other answers that count, because gestures cannot tell them apart. */
  accept: string[]
}

// 30 activities: three rounds with 8 players use 24.
export const ACTIVITIES: Activity[] = [
  { id: 'birth', name: 'Giving birth', accept: ['having a baby', 'being in labour'] },
  { id: 'horse', name: 'Riding a horse', accept: ['riding a pony, donkey or camel', 'rodeo'] },
  { id: 'overeating', name: 'Eating too much', accept: ['overeating', 'being full', 'stomach ache after dinner'] },
  { id: 'jeans', name: 'Putting on jeans that are too small', accept: ['putting on pants, trousers, leggings or tights', 'tight clothes'] },
  { id: 'dog', name: 'Walking a very strong dog', accept: ['walking a dog', 'being pulled by any animal'] },
  { id: 'hammock', name: 'Getting out of a hammock', accept: ['lying in or falling out of a hammock', 'getting out of a beanbag'] },
  { id: 'sofa', name: 'Carrying a sofa upstairs', accept: ['carrying any heavy furniture', 'moving house'] },
  { id: 'sneaking', name: 'Sneaking home drunk', accept: ['coming home drunk', 'being drunk', 'sneaking in at night'] },
  { id: 'lego', name: 'Stepping on Lego barefoot', accept: ['stepping on anything sharp', 'hurting your foot'] },
  { id: 'goose', name: 'Being chased by a goose', accept: ['being chased by any animal', 'running away from a bird'] },
  { id: 'ice', name: 'Walking on ice', accept: ['slipping', 'walking on a wet floor', 'skating for the first time'] },
  { id: 'nappy', name: 'Changing a nappy', accept: ['changing a diaper', 'cleaning a baby'] },
  { id: 'spider', name: 'Finding a spider in your hair', accept: ['any insect on you', 'being afraid of a spider'] },
  { id: 'cat', name: 'Washing a cat', accept: ['bathing any pet', 'holding an angry cat'] },
  { id: 'toilet', name: 'Looking for a toilet in a hurry', accept: ['needing to pee', 'queueing for the toilet'] },
  { id: 'plane', name: 'Sleeping on a plane', accept: ['sleeping on a bus or train', 'falling asleep sitting up'] },
  { id: 'chilli', name: 'Eating a very hot chilli', accept: ['eating spicy food', 'burning your mouth'] },
  { id: 'wax', name: 'Waxing your legs', accept: ['hair removal', 'pulling off a plaster'] },
  { id: 'suitcase', name: 'Closing a suitcase that is too full', accept: ['packing', 'sitting on a suitcase'] },
  { id: 'cow', name: 'Milking a cow', accept: ['milking a goat', 'milking anything'] },
  { id: 'cold-sea', name: 'Getting into cold water', accept: ['swimming in winter', 'going into the sea', 'a cold shower'] },
  { id: 'selfie', name: 'Taking the perfect selfie', accept: ['taking a photo of yourself', 'posing', 'being an influencer'] },
  { id: 'mosquito', name: 'Hunting a mosquito at night', accept: ['killing a fly', 'catching any insect'] },
  { id: 'shopping', name: 'Carrying all the shopping in one go', accept: ['carrying heavy bags', 'coming home from the supermarket'] },
  { id: 'yoga', name: 'Doing yoga for the first time', accept: ['yoga', 'stretching', 'pilates'] },
  { id: 'parking', name: 'Parking in a tiny space', accept: ['parking a car', 'driving backwards', 'learning to drive'] },
  { id: 'ikea', name: 'Assembling IKEA furniture', accept: ['building any furniture', 'reading instructions', 'fixing something'] },
  { id: 'sunburn', name: 'Having a bad sunburn', accept: ['putting on sun cream', 'skin that hurts'] },
  { id: 'bee', name: 'Eating outside with a wasp around', accept: ['a bee or fly', 'chasing an insect away', 'a picnic with insects'] },
  { id: 'fishing', name: 'Catching a huge fish', accept: ['fishing', 'pulling a fish out of the water'] },
]
