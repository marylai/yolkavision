export interface Furniture {
  /** Also the file name of its photo: show-photos/furniture/<id>.jpg */
  id: string
  /** "What is this ... called?" */
  thing: string
  name: string
  wrong: [string, string, string]
  note: string
  source: string
}

// Real products with human names. The photos belong to the brand and stay
// out of this public repository; see docs/specs/2026-12-23-two-quiz-rounds.md.
const w = (page: string) => `https://www.westwing.de/en/${page}.html`

export const FURNITURE: Furniture[] = [
  { id: 'felix', thing: 'sofa', name: 'Felix', wrong: ['Gustav', 'Bruno', 'Oscar'], note: 'Felix, a modular sofa by Westwing.', source: w('modular-xl-sofa-felix-3-seater-with-stool-en-24wes10443') },
  { id: 'anton', thing: 'sofa', name: 'Anton', wrong: ['Diana', 'Roberto', 'Matilda'], note: 'Anton, a modular sofa by Westwing.', source: w('modular-3-seater-sofa-anton-terra-en-25wes01796') },
  { id: 'jordan', thing: 'chair', name: 'Jordan', wrong: ['Kevin', 'Sebastian', 'Monica'], note: 'Jordan, a leather dining chair by Westwing.', source: w('leather-chair-jordan-2-en-24wes89351') },
  { id: 'don', thing: 'chair', name: 'Don', wrong: ['Pete', 'Greta', 'Walter'], note: 'Don, a corduroy cantilever chair by Westwing.', source: w('corduroy-cantilever-chair-don-en-24wes85136') },
  { id: 'chandler', thing: 'sideboard', name: 'Chandler', wrong: ['Ross', 'Joey', 'Gunther'], note: 'Chandler, an oak sideboard by Westwing.', source: w('oak-wood-sideboard-chandler-en-23wes59841') },
  { id: 'miley', thing: 'dining table', name: 'Miley', wrong: ['Britney', 'Shakira', 'Anna'], note: 'Miley, a marble dining table by Westwing.', source: w('miley-dining-table-round-80x75x80-burgundy-marble-en-26wes63523') },
  { id: 'lesley', thing: 'coffee table', name: 'Lesley', wrong: ['Barbara', 'Nigel', 'Susan'], note: 'Lesley, a wooden coffee table by Westwing.', source: w('lesley-coffee-table-burl-wood-en-26wes12112') },
  { id: 'dale', thing: 'side table', name: 'Dale', wrong: ['Chip', 'Hank', 'Peggy'], note: 'Dale, a metal side table by Westwing.', source: w('metal-side-table-dale-in-an-organic-shape-en-23wes42648') },

  { id: 'anna-armchair', thing: 'armchair', name: 'Anna', wrong: ['Maria', 'Helga', 'Ingrid'], note: 'Anna, an armchair by Sits.', source: 'https://luminesy.com/products/sits-anna-armchair' },
  { id: 'anna-chair', thing: 'chair', name: 'Anna', wrong: ['Andrea', 'Olga', 'Beatrice'], note: 'Anna, a wooden chair by Crassevig.', source: 'https://www.stylepark.com/de/crassevig/anna-stuhl' },
  { id: 'oleg-dresser', thing: 'chest of drawers', name: 'Oleg', wrong: ['Gioacchino', 'Boris', 'Igor'], note: 'Oleg, a chest of drawers sold by Diotti in Italy.', source: 'https://www.diotti.com/en/modern-dresser-with-curved-front-oleg.html' },
  { id: 'oleg-table', thing: 'side table', name: 'Oleg', wrong: ['Anna', 'Vladimir', 'Svetlana'], note: 'Oleg, a side table by Safavieh.', source: 'https://www.englishelm.com/products/safavieh-oleg-accent-table-chic-white-wash-finish-compact-design-for-versatile-use-in-any-space' },
  { id: 'maria-chair', thing: 'chair', name: 'Maria', wrong: ['Oleg', 'Magdalena', 'Teresa'], note: 'Maria, a church chair from a German church supplies shop.', source: 'https://www.kirchenspezialist.de/Stuehle-Sitzmoebel/Holzstuehle/Gemeindestuhl-Maria.html' },
  { id: 'maria-lamp', thing: 'lamp', name: 'Maria', wrong: ['Anna', 'Lucia', 'Carmen'], note: 'Maria, a travertine table lamp by Modani.', source: 'https://www.modani.com/products/maria-table-lamp' },
  { id: 'andrea-stool', thing: 'bar stool', name: 'Andrea', wrong: ['Gioacchino', 'Fabio', 'Ursula'], note: 'Andrea, a bar stool by Artifort.', source: 'https://camodernhome.com/products/andrea-barstool' },
  { id: 'andrea-desk', thing: 'desk', name: 'Andrea', wrong: ['Maria', 'Klaus', 'Patrizia'], note: 'Andrea, a writing desk by Sligh.', source: 'https://www.englishelm.com/products/lexington-sligh-andrea-writing-desk-polished-stainless-base-quartered-walnut-top-and-stylish-storage-options' },
  // No product called Gioacchino was found, so these two are real products called Gio, and the note says so.
  { id: 'gio-sofa', thing: 'sofa', name: 'Gioacchino', wrong: ['Andrea', 'Giuseppe', 'Salvatore'], note: 'The label says Gio, a sofa by Sixpenny. Gio is short for Gioacchino.', source: 'https://sixpenny.com/products/gio-sofa-heritage-ash' },
  { id: 'gio-table', thing: 'table', name: 'Gioacchino', wrong: ['Oleg', 'Leonardo', 'Ernesto'], note: 'The label says Sir Gio, a table by Kartell. Sir Gioacchino to you.', source: 'https://camodernhome.com/products/sir-gio-table-round' },
]

/** Names that now and then replace a wrong answer in any question. */
export const EXTRA_NAMES = ['Anna', 'Oleg', 'Maria', 'Andrea', 'Gioacchino']
