// Business details used across the site. The page templates in _src/ read these when build.mjs runs,
// and the configurator reads them in the browser. Prices are in catalog.js.
//
// Halden is a demo brand. Nothing here is a real company, address or contact.

export const SITE = {
  brand: 'Halden',
  product: 'Halden vanity',
  tagline: 'Made-to-order bathroom vanities, built in Ontario',

  // The demo ribbon at the top of every page.
  demo: { text: 'A demo built by Islands', url: 'https://islandshq.xyz' },

  leadWeeks: 6,           // "built and delivered in about six weeks"
  currency: 'Canadian dollars',

  // Prices in catalog.js are Canadian dollars. A visitor in the United States sees US dollars:
  // the catalog price x perCad x (1 + margin), rounded up to the next `roundTo` dollars.
  usd: {
    perCad: 0.693,                 // a fixed demo rate. A live site would update it when the rate moves.
    margin: 0.08,                  // added for exchange fees and exchange risk
    roundTo: 10,
    countryUrl: ''                 // '' turns the country lookup off; the time zone decides
  }
};
