// What can be chosen, what each choice costs, and how the page names it.
// Finish ids must match the libraries in textures.js, which the 3D viewer reads.
//
// PRICES are in Canadian dollars. This is a demo price list, set to look like a real one.
// A price of 0 means the choice is included. The arithmetic is in pricing.js:
//   price   a fixed amount
//   perFt   an amount for each foot of width, rounded to the nearest $10 (a 36 in vanity is 3 ft)
//   perSink an amount for each sink

// Sizes are named by their width in inches. W, D and H are in millimetres: H is to the top of the counter.
// `sinks` lists the sink counts each width takes. The first is where it starts.
export const SIZES = [
  { id: '24', name: '24 in', inches: 24, W: 610,  D: 533, H: 864, sinks: [1],    price: 2400 },
  { id: '30', name: '30 in', inches: 30, W: 762,  D: 533, H: 864, sinks: [1],    price: 2800 },
  { id: '36', name: '36 in', inches: 36, W: 914,  D: 533, H: 864, sinks: [1],    price: 3200 },
  { id: '48', name: '48 in', inches: 48, W: 1219, D: 559, H: 864, sinks: [1, 2], price: 4100 },
  { id: '60', name: '60 in', inches: 60, W: 1524, D: 559, H: 864, sinks: [1, 2], price: 4900 },
  { id: '72', name: '72 in', inches: 72, W: 1829, D: 559, H: 864, sinks: [2],    price: 5700 }
];

export const WOODS = [
  { id: 'oak',     name: 'Natural white oak', note: 'Rift cut, matt lacquer', code: 'WO', perFt: 0 },
  { id: 'smoked',  name: 'Smoked rift oak',   note: 'Fumed, matt oil',        code: 'SO', perFt: 50 },
  { id: 'walnut',  name: 'Black walnut',      note: 'Flat cut, satin',        code: 'WN', perFt: 80 },
  { id: 'plaster', name: 'Painted Plaster',   note: 'Warm white, satin',      code: 'PP', perFt: 30, paint: true },
  { id: 'sage',    name: 'Painted Sage',      note: 'Grey green, satin',      code: 'PS', perFt: 30, paint: true },
  { id: 'ink',     name: 'Painted Ink',       note: 'Deep blue black, satin', code: 'PI', perFt: 30, paint: true }
];

export const TOPS = [
  { id: 'quartz',  name: 'White quartz',    kind: 'Quartz', note: 'Engineered, honed', code: 'QZ', perFt: 0 },
  { id: 'carrara', name: 'Carrara',         kind: 'Marble', note: 'Marble, honed',     code: 'CA', perFt: 60 },
  { id: 'nero',    name: 'Nero Marquina',   kind: 'Marble', note: 'Marble, polished',  code: 'NM', perFt: 100 },
  { id: 'viola',   name: 'Calacatta Viola', kind: 'Marble', note: 'Marble, honed',     code: 'CV', perFt: 150 }
];

export const SINKS = [
  { id: 'undermount', name: 'Undermount',      note: 'White porcelain, under the top', code: 'U', perSink: 0 },
  { id: 'vessel',     name: 'Vessel',          note: 'White porcelain bowl on the top', code: 'V', perSink: 200 },
  { id: 'integrated', name: 'Integrated stone', note: 'Carved from the top itself',     code: 'I', perSink: 350 }
];

// One sink, or two. A second sink costs `price` where the width offers a choice; where two is the only
// choice (72 in), it is included in the size price.
export const SINK_COUNTS = [
  { id: 1, name: 'One sink',  code: '1' },
  { id: 2, name: 'Two sinks', code: '2', price: 400 }
];

export const LAYOUTS = [
  { id: 'mixed',   name: 'Doors and drawers', code: 'DD', perFt: 0 },
  { id: 'drawers', name: 'All drawers',       code: 'AD', perFt: 50 }
];

export const FRONTS = [
  { id: 'slab',   name: 'Slab',   code: 'S', perFt: 0 },
  { id: 'reeded', name: 'Reeded', code: 'R', perFt: 70 }
];

export const BASES = [
  { id: 'plinth',   name: 'Toe-kick plinth', short: 'Plinth',   code: 'P', price: 0 },
  { id: 'legs',     name: 'Metal legs',      short: 'Legs',     code: 'L', price: 200 },
  { id: 'floating', name: 'Wall-hung',       short: 'Floating', code: 'F', price: 300 }
];

export const METALS = [
  { id: 'brass',  name: 'Brushed brass',  note: 'Warm satin gold',   code: 'BB', price: 0 },
  { id: 'black',  name: 'Matte black',    note: 'Powder coated',     code: 'MB', price: 0 },
  { id: 'nickel', name: 'Polished nickel', note: 'Bright and warm',  code: 'PN', price: 100 },
  { id: 'bronze', name: 'Dark bronze',    note: 'Oiled, deep brown', code: 'DB', price: 150 }
];

// The configurator's steps, and the camera view that suits each.
export const STEPS = [
  { id: 'size',     name: 'Size',     cam: 'hero'  },
  { id: 'wood',     name: 'Finish',   cam: 'hero'  },
  { id: 'top',      name: 'Top',      cam: 'top'   },
  { id: 'sink',     name: 'Sink',     cam: 'sink'  },
  { id: 'layout',   name: 'Layout',   cam: 'front' },
  { id: 'metal',    name: 'Hardware', cam: 'pull'  },
  { id: 'summary',  name: 'Summary',  cam: 'hero'  }
];

export const DEFAULT_BUILD = { size: '24', W: 610, D: 533, H: 864, wood: 'oak', top: 'quartz', sink: 'undermount', sinks: 1, layout: 'mixed', fronts: 'slab', base: 'plinth', metal: 'brass' };
