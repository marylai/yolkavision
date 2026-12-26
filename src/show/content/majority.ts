export interface TwoWay {
  id: string
  prompt: string
  a: string
  b: string
}

// The ten questions Masha locked on 2026-12-26. All are asked, in this order.
export const MAJORITY: TwoWay[] = [
  { id: 'pizzapasta', prompt: 'Give up one forever', a: 'Pizza', b: 'Pasta' },
  { id: 'hot', prompt: 'Never again in your life', a: 'A hot shower', b: 'A hot meal' },
  { id: 'temperature', prompt: 'For the rest of your life you are', a: 'A bit too hot', b: 'A bit too cold' },
  { id: 'money', prompt: 'Pick one', a: '€500,000 today', b: '€2,000 a month for life' },
  { id: 'power', prompt: 'Your superpower', a: 'Flying', b: 'Being invisible' },
  { id: 'duck', prompt: 'You must fight', a: 'One horse-sized duck', b: 'A hundred duck-sized horses' },
  { id: 'room', prompt: 'In any room you are', a: 'The funniest', b: 'The smartest' },
  { id: 'regift', prompt: 'Giving away a gift you got', a: 'Smart', b: 'Shameful' },
  { id: 'foodcrime', prompt: 'Pick one', a: 'Pineapple on pizza', b: 'Ketchup on pasta' },
  { id: 'bodypart', prompt: 'Pick one', a: 'Boobs', b: 'Butt' },
]
