// Business details used across the site. The page templates in _src/ read these when build.mjs runs,
// and the configurator reads them in the browser. Prices are in catalog.js.

export const SITE = {
  brand: 'Selections',
  product: 'The Salon',
  since: 1990,

  // The legal line shown in the footer and on the legal pages.
  legalName: 'Selections Woodworking and Design Inc.',
  parent: 'Selections Interiors and Design Inc.',

  // How to reach the workshop. Leave messengerUrl empty to hide its button on the summary step.
  // The address and hours are as published on selectionsdesign.com (read December 15, 2026).
  // The telephone number is the one customers are invited to text, given by the owner on December 15, 2026.
  contact: {
    email: 'info@selectionsdesign.com',
    phone: '(647) 474-7870',
    phoneHref: '+16474747870',
    hours: 'Monday to Friday, 9 am to 7 pm',
    address: ['19-5200 Dixie Rd.', 'Mississauga, Ontario L4W 1E4'],
    messengerUrl: ''
  },
  companySite: 'https://selectionsdesign.com',
  // Where this site is published. Link previews (og:image, og:url) and canonical links need full addresses.
  siteUrl: 'https://selectionsdesign.com/salon/',

  // Ordering terms shown on the pages and in the configurator. An order is paid for in full when it is placed.
  cancelHours: 24,        // an order can be changed, or cancelled for a full refund, for this long after it is paid; then work starts
  shipWeeks: 3,           // "ships within three weeks"
  currency: 'Canadian dollars',

  // Taking payment. Each address is a Stripe payment link of the kind "Customers choose what to pay",
  // priced in that currency. The Pay here button at the end of the configurator opens it with the total
  // of the build filled in (prefilled_amount) and the build code attached (client_reference_id).
  // A link with a fixed price will not work: it charges its own price whatever the build costs.
  //   Both empty: Pay here waits, and the page says online payment opens shortly.
  //   USD empty:  a visitor shown US dollars is told they pay the Canadian dollar total, through the CAD link.
  pay: { CAD: '', USD: '' },

  // Prices in catalog.js are Canadian dollars. A visitor in the United States sees US dollars:
  // the catalog price x perCad x (1 + margin), rounded up to the next `roundTo` dollars.
  usd: {
    perCad: 0.693,                 // US dollars for one Canadian dollar on December 15, 2026. Update it when the rate moves.
    margin: 0.08,                  // added for exchange fees and exchange risk
    roundTo: 10,
    countryUrl: ''   // off: selectionsdesign.com is not served through Cloudflare. '/cdn-cgi/trace' answers with the visitor's country when the site is served through Cloudflare. '' turns the lookup off.
  },

  // A sale takes `percent` off every price until `endsAt`, then switches itself off, banner included.
  // Set percent to 0 for no sale.
  sale: {
    name: 'Holiday sale',
    percent: 15,
    endsAt: '2027-01-01T05:00:00Z',   // midnight in Toronto at the end of December 31, 2026
    endsText: 'December 31'
  },

  legalUpdated: 'December 15, 2026'
};
