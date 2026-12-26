export interface CourtQuestion {
  id: string
  /** "{name}" is replaced with the name of the partner the question is about. */
  prompt: string
  options: [string, string, string, string]
}

export const COURT: CourtQuestion[] = [
  { id: 'morning', prompt: 'What does {name} do first in the morning?', options: ['Checks the phone', 'Makes coffee', 'Takes a shower', 'Hits snooze'] },
  { id: 'sunday', prompt: 'What is a perfect Sunday for {name}?', options: ['Sofa and a series', 'A long walk', 'Brunch with friends', 'Sleep until noon'] },
  { id: 'fire', prompt: 'The house is on fire and everyone is safe. What does {name} save first?', options: ['Phone', 'Passport', 'Laptop', 'Favourite jacket'] },
  { id: 'wedding', prompt: 'Where is {name} at a wedding?', options: ['On the dance floor', 'At the buffet', 'Crying at the speech', 'Leaving early'] },
  { id: 'kitchen', prompt: 'What is the best skill of {name} in the kitchen?', options: ['Pasta', 'Ordering delivery', 'Breakfast', 'Washing up'] },
  { id: 'lost', prompt: 'What does {name} do when lost in a city?', options: ['Asks a stranger', 'Trusts the map app', 'Walks on with confidence', 'Blames the partner'] },
  { id: 'habit', prompt: 'What is the worst habit of {name}?', options: ['Always late', 'Phone at the table', 'Leaves the lights on', 'Never replies'] },
  { id: 'money', prompt: 'What does {name} buy with 1,000 euros to spend today?', options: ['A trip', 'Gadgets', 'Clothes', 'A great dinner'] },
  { id: 'karaoke', prompt: 'What does {name} sing at karaoke?', options: ['A power ballad', 'A rap', 'A song from childhood', 'Nothing, ever'] },
  { id: 'order', prompt: 'What does {name} order when the menu is confusing?', options: ['Pizza', 'A burger', 'Pasta', 'The same as the partner'] },
  { id: 'ill', prompt: 'How does {name} behave with a cold?', options: ['Suffers in silence', 'Announces the end is near', 'Works anyway', 'Searches the symptoms online'] },
  { id: 'driving', prompt: 'How does {name} drive?', options: ['Calmly', 'Like a racing driver', 'Commenting on every other driver', 'From the passenger seat'] },
  { id: 'angry', prompt: 'What annoys {name} most?', options: ['Slow walkers', 'Loud chewing', 'Being hungry', 'Slow internet'] },
  { id: 'packing', prompt: 'When does {name} pack for a trip?', options: ['A week early, with a list', 'The night before', 'Ten minutes before leaving', 'The partner packs'] },
  { id: 'trip', prompt: 'What does {name} want most on holiday?', options: ['To lie on a beach', 'To walk 20,000 steps', 'To eat everything', 'To see every museum'] },
  { id: 'talent', prompt: 'What is the hidden talent of {name}?', options: ['Dancing', 'Accents and impressions', 'Fixing things', 'Remembering song lyrics'] },
  { id: 'party', prompt: 'What does {name} look for first at a party?', options: ['The food', 'The drinks', 'The dog', 'A quiet corner'] },
  { id: 'spider', prompt: 'A spider is in the bathroom. What does {name} do?', options: ['Removes it calmly', 'Screams', 'Calls the partner', 'Leaves the country'] },
  { id: 'argue', prompt: 'How does {name} argue?', options: ['With facts', 'Loudly', 'With silence', 'Laughs and loses'] },
  { id: 'dreamjob', prompt: 'What did {name} want to be as a child?', options: ['An astronaut', 'An athlete', 'A vet or a doctor', 'A singer or an actor'] },
  { id: 'lose', prompt: 'What does {name} lose most often?', options: ['Keys', 'Phone', 'Wallet', 'Track of time'] },
  { id: 'bedtime', prompt: 'When does {name} go to sleep?', options: ['Before 22:00', 'Around midnight', 'After 2:00', 'When the series ends'] },
  { id: 'ready', prompt: 'How long does {name} need to get ready to go out?', options: ['Five minutes', 'Twenty minutes', 'An hour', 'Nobody knows'] },
  { id: 'gadget', prompt: 'What does {name} do with a new gadget?', options: ['Reads the manual', 'Presses every button', 'Watches a video', 'Asks the partner'] },
  { id: 'snack', prompt: 'What does {name} eat at midnight?', options: ['Cheese', 'Something sweet', 'Leftovers, cold', 'Nothing, sleeping'] },
  { id: 'photo', prompt: 'How does {name} react to a camera?', options: ['Poses at once', 'Hides', 'Makes a silly face', 'Takes the camera'] },
]
