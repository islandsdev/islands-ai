// What can be chosen, what each choice costs, and how the page names it.
// Finish ids must match the libraries in textures.js, which the 3D viewer reads.
//
// PRICES are in dollars and are a first draft: confirm them against the shop's costs.
// A price of 0 means the choice is included. The arithmetic is in pricing.js.

// The three models. Same sizes and drawers; price is added to (or taken from) the size price.
// DRAFT PRICES (29 Dec 2026, from the Perplexity sourcing): confirm with Ali before launch.
export const MODELS = [
  { id: 'curved', name: 'The Salon',        note: 'Curved corners, reeded all round, brass details', code: 'SAL', price: 0 },
  { id: 'linear', name: 'The Salon Linear', note: 'Straight edges, reeded front, flat oak ends',      code: 'SLL', price: -500 },
  { id: 'open',   name: 'The Salon Open',   note: 'Open metal frame, oak shelves and drawers',        code: 'SLO', price: 0 }
];

// The Salon Open's structural frame. Powder coats are steel; the stainless is 304, TIG welded.
export const FRAMES = [
  { id: 'black',      name: 'Matte black',       note: 'Powder coat, RAL 9005',  code: 'MBK', price: 0 },
  { id: 'anthracite', name: 'Anthracite',        note: 'Powder coat, RAL 7016',  code: 'ANT', price: 0 },
  { id: 'white',      name: 'Pure white',        note: 'Powder coat, RAL 9010',  code: 'PWH', price: 0 },
  { id: 'pcbronze',   name: 'Champagne bronze',  note: 'Metallic powder coat',   code: 'CBZ', price: 150 },
  { id: 'darkbronze', name: 'Dark bronze',       note: 'Metallic powder coat',   code: 'DBZ', price: 150 },
  { id: 'stainless',  name: 'Brushed stainless', note: '304 stainless, No. 4',   code: 'SSB', price: 1000 },
  { id: 'mirror',     name: 'Mirror stainless',  note: '304 stainless, No. 8',   code: 'SSM', price: 2000 }
];

// A solid wood worktop (in the chosen wood), offered on the straight models (Linear and Open) beside the stones.
export const OAK_TOP = { id: 'oak', name: 'Solid wood top', kind: 'Wood', note: '38 mm, in your chosen wood', code: 'OKT', price: 0 };

export const SIZES = [
  { id: 'compact',  name: 'Compact',  W: 1000, D: 460, H: 840, drawers: 2, price: 3300 },
  { id: 'standard', name: 'Standard', W: 1280, D: 540, H: 900, drawers: 3, price: 4100 },
  { id: 'grand',    name: 'Grand',    W: 1600, D: 620, H: 960, drawers: 3, price: 5000 }
];

// Limits for a made-to-measure piece, in millimetres: [smallest, largest, step].
export const RANGE = { W: [1000, 1600, 10], D: [460, 620, 5], H: [840, 960, 5] };

// A made-to-measure piece is priced by its size: the Compact price plus an amount for each millimetre
// beyond the Compact, rounded to the nearest `round` dollars. These rates pass exactly through the
// Standard and Grand prices above, so change the two together.
export const MEASURE = { perMm: { W: 2.5, D: 0.8, H: 0.6 }, round: 50 };

// Each size includes its own number of drawers (see SIZES; a made-to-measure piece includes three
// from `threeFrom` millimetres wide, otherwise two). Each drawer beyond that costs `extra`.
export const DRAWER_RULE = { extra: 200, threeFrom: 1200 };

export const WOODS = [
  { id: 'oak',       name: 'Natural oak',      note: 'Rift cut, matt oil',  code: 'OAK', price: 0 },
  { id: 'smoked',    name: 'Smoked oak',       note: 'Fumed, open pore',    code: 'SMO', price: 250 },
  { id: 'walnut',    name: 'Black walnut',     note: 'Flat cut, satin',     code: 'WAL', price: 350 },
  { id: 'canaletto', name: 'Canaletto walnut', note: 'Quarter cut, satin',  code: 'CAN', price: 450 },
  { id: 'macassar',  name: 'Macassar ebony',   note: 'Striped, high gloss', code: 'MAC', price: 900 }
];

export const STONES = [
  { id: 'verde', name: 'Verde Alpi',      kind: 'Marble',    note: 'Marble, polished', code: 'VER', price: 0 },
  { id: 'nero',  name: 'Nero Marquina',   kind: 'Marble',    note: 'Marble, polished', code: 'NER', price: 150 },
  { id: 'taj',   name: 'Taj Mahal',       kind: 'Quartzite', note: 'Quartzite, honed', code: 'TAJ', price: 400 },
  { id: 'viola', name: 'Calacatta Viola', kind: 'Marble',    note: 'Marble, honed',    code: 'VIO', price: 650 }
];

export const METALS = [
  { id: 'champagne', name: 'Champagne brass',  note: 'Pale satin gold',  code: 'CHB', price: 0 },
  { id: 'bronze',    name: 'Brushed bronze',   note: 'Warm and brushed', code: 'BRZ', price: 0 },
  { id: 'burnished', name: 'Burnished bronze', note: 'Deep brown',       code: 'BUR', price: 0 },
  { id: 'brass',     name: 'Aged brass',       note: 'Soft yellow',      code: 'ABR', price: 0 },
  { id: 'nickel',    name: 'Black nickel',     note: 'Dark gunmetal',    code: 'BNK', price: 150 }
];

export const DRAWERS = [
  { id: 2, name: 'Two',   code: '2D' },
  { id: 3, name: 'Three', code: '3D' },
  { id: 4, name: 'Four',  code: '4D', minW: 1200 }   // four fronts need at least 1200 mm of width
];

export const NICHES = [
  { id: 'one',    name: 'One shelf',    code: '1S', price: 0 },
  { id: 'two',    name: 'Two shelves',  code: '2S', price: 100 },
  { id: 'closed', name: 'Closed front', code: 'CF', price: 0 }
];

export const BASES = [
  { id: 'exposed',   name: 'Locking casters',  code: 'C', price: 0 },
  { id: 'concealed', name: 'Concealed plinth', code: 'P', price: 200 }
];

// The configurator's steps, and the camera view that suits each.
export const STEPS = [
  { id: 'model',   name: 'Model',   cam: 'hero'  },
  { id: 'size',    name: 'Size',    cam: 'hero'  },
  { id: 'wood',    name: 'Wood',    cam: 'hero'  },
  { id: 'stone',   name: 'Stone',   cam: 'top'   },
  { id: 'metal',   name: 'Metal',   cam: 'pull'  },
  { id: 'layout',  name: 'Layout',  cam: 'front' },
  { id: 'summary', name: 'Summary', cam: 'hero'  }
];

export const DEFAULT_BUILD = { model: 'curved', frame: 'black', size: 'compact', W: 1000, D: 460, H: 840, wood: 'oak', stone: 'verde', metal: 'champagne', drawers: 2, niche: 'one', casters: 'exposed' };
