export interface TwoWay {
  id: string
  prompt: string
  a: string
  b: string
}

// Questions that split a table. Nothing about politics, religion, sex,
// or anyone's country.
export const MAJORITY: TwoWay[] = [
  { id: 'cappuccino', prompt: 'Cappuccino after lunch', a: 'Fine', b: 'A crime' },
  { id: 'pineapple', prompt: 'Pineapple on pizza', a: 'Yes', b: 'Never' },
  { id: 'socks', prompt: 'Socks in bed', a: 'Cosy', b: 'Wrong' },
  { id: 'paper', prompt: 'The toilet paper hangs', a: 'Over the top', b: 'Down the back' },
  { id: 'shower', prompt: 'Shower time', a: 'Morning', b: 'Evening' },
  { id: 'arrive', prompt: 'The party starts at 19:00. You arrive at', a: '19:00 sharp', b: '19:45' },
  { id: 'seat', prompt: 'On a plane', a: 'Window seat', b: 'Aisle seat' },
  { id: 'tree', prompt: 'The Christmas tree', a: 'Real', b: 'Plastic' },
  { id: 'call', prompt: 'To reach a friend, you', a: 'Call', b: 'Text' },
  { id: 'ketchup', prompt: 'Ketchup on pasta', a: 'Sometimes fine', b: 'Never' },
  { id: 'pets', prompt: 'Pick one', a: 'Cats', b: 'Dogs' },
  { id: 'holiday', prompt: 'A week off', a: 'Beach', b: 'Mountains' },
  { id: 'alarm', prompt: 'In the morning you set', a: 'One alarm', b: 'Five alarms' },
  { id: 'coldpizza', prompt: 'Pizza from yesterday', a: 'Cold', b: 'Reheated' },
  { id: 'karaoke', prompt: 'Karaoke night', a: 'Give me the microphone', b: 'I hide' },
  { id: 'resolutions', prompt: 'New Year resolutions', a: 'I make them', b: 'Pointless' },
  { id: 'fireworks', prompt: 'Fireworks', a: 'Love them', b: 'Too loud' },
  { id: 'hotdrink', prompt: 'Pick one', a: 'Tea', b: 'Coffee' },
  { id: 'season', prompt: 'Pick one', a: 'Winter', b: 'Summer' },
  { id: 'breakfast', prompt: 'Breakfast', a: 'Sweet', b: 'Savoury' },
  { id: 'shoes', prompt: 'Shoes inside the house', a: 'Off', b: 'On' },
  { id: 'dishwasher', prompt: 'Plates before the dishwasher', a: 'Rinse first', b: 'Straight in' },
  { id: 'bill', prompt: 'The restaurant bill', a: 'Split evenly', b: 'Pay for what you ate' },
  { id: 'reply', prompt: 'You answer messages', a: 'At once', b: 'Three days later' },
  { id: 'spoilers', prompt: 'Spoilers', a: 'Tell me', b: 'Never' },
  { id: 'dancefloor', prompt: 'On the dance floor you are', a: 'First on', b: 'Last on' },
  { id: 'gifts', prompt: 'Gifts for you', a: 'Surprise me', b: 'I send a list' },
  { id: 'films', prompt: 'Foreign films', a: 'Subtitles', b: 'Dubbed' },
  { id: 'airport', prompt: 'At the airport', a: 'Three hours early', b: 'Run to the gate' },
  { id: 'bed', prompt: 'Making the bed every morning', a: 'Of course', b: 'Why' },
  { id: 'mayo', prompt: 'Mayonnaise in a salad', a: 'Yes', b: 'No' },
  { id: 'nap', prompt: 'An afternoon nap', a: 'The best part of the day', b: 'A wasted day' },
]
