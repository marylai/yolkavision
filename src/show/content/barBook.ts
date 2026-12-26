export interface BarBook {
  id: string
  name: string
  kind: 'bar' | 'book'
  /** Shown after the answer. */
  note: string
  /** The page where the entry was checked. */
  source: string
}

// Real gay and lesbian bars, past and present, and real Christian books.
// Bar names that Open Library also lists as a Christian book are left out:
// The Abbey, Heaven, Purgatory, The Phoenix, Nowhere, Rise.
const wiki = (page: string) => `https://en.wikipedia.org/wiki/${page}`
const ol = (work: string) => `https://openlibrary.org/works/${work}`

export const BAR_BOOK: BarBook[] = [
  { id: 'silver-platter', name: 'The Silver Platter', kind: 'bar', note: 'A gay bar in Los Angeles, open since 1963.', source: wiki('The_Silver_Platter_(gay_bar)') },
  { id: 'gateways', name: 'Gateways', kind: 'bar', note: 'A lesbian nightclub in Chelsea, London, open by 1931.', source: wiki('Gateways_club') },
  { id: 'hunters', name: 'Hunters', kind: 'bar', note: 'A gay bar in Palm Springs, California.', source: wiki('Hunters_Palm_Springs') },
  { id: 'brave-bull', name: 'The Brave Bull', kind: 'bar', note: 'A gay bar in Modesto, California, open since the 1970s.', source: wiki('The_Brave_Bull') },
  { id: 'wild-side-west', name: 'Wild Side West', kind: 'bar', note: 'A lesbian bar in San Francisco, founded in 1962.', source: wiki('Wild_Side_West') },
  { id: 'hole-in-the-wall', name: 'Hole in the Wall', kind: 'bar', note: 'A gay biker saloon in San Francisco.', source: 'https://www.afar.com/magazine/the-11-best-gay-bars-in-san-francisco' },
  { id: 'saint', name: 'The Saint', kind: 'bar', note: 'A gay nightclub in New York, 1980 to 1988. The building is now a bank.', source: wiki('The_Saint_(club)') },
  { id: 'anvil', name: 'The Anvil', kind: 'bar', note: 'A gay after-hours club in New York, 1974 to 1985.', source: wiki('The_Anvil_(gay_club)') },
  { id: 'stud', name: 'The Stud', kind: 'bar', note: 'A gay bar in San Francisco, started in 1966.', source: wiki('The_Stud_(bar)') },
  { id: 'good-judy', name: 'Good Judy', kind: 'bar', note: 'A gay bar in Brooklyn, New York.', source: 'https://www.shermanstravel.com/advice/the-best-queer-bars-in-new-york-city' },

  { id: 'tender-warrior', name: 'Tender Warrior', kind: 'book', note: 'By Stu Weber, 1993.', source: ol('OL2638869W') },
  { id: 'locking-arms', name: 'Locking Arms', kind: 'book', note: 'By Stu Weber, 1995. It is about male friendship.', source: ol('OL2638865W') },
  { id: 'point-man', name: 'Point Man', kind: 'book', note: 'By Steve Farrar, 1990.', source: ol('OL1993735W') },
  { id: 'finishing-strong', name: 'Finishing Strong', kind: 'book', note: 'By Steve Farrar, 1995.', source: ol('OL1993732W') },
  { id: 'bondage-breaker', name: 'The Bondage Breaker', kind: 'book', note: 'By Neil T. Anderson, 1990.', source: ol('OL61251W') },
  { id: 'come-thirsty', name: 'Come Thirsty', kind: 'book', note: 'By Max Lucado, 2004.', source: ol('OL57141W') },
  { id: 'six-hours', name: 'Six Hours One Friday', kind: 'book', note: 'By Max Lucado, 1989.', source: ol('OL57156W') },
  { id: 'wild-goose-chase', name: 'Wild Goose Chase', kind: 'book', note: 'By Mark Batterson, 2008.', source: ol('OL7165464W') },
  { id: 'wild-at-heart', name: 'Wild at Heart', kind: 'book', note: 'By John Eldredge, 2001.', source: ol('OL4046227W') },
  { id: 'dangerous-calling', name: 'Dangerous Calling', kind: 'book', note: 'By Paul David Tripp, 2012.', source: ol('OL21784360W') },
]
