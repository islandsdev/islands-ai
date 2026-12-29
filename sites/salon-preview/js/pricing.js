// The Salon: prices. The numbers themselves live in catalog.js, in Canadian dollars at list price.
// This module turns them into what a visitor sees and pays: in the currency shown to them, less any
// sale that is running. Everything on the site that shows a price gets it from here.
import { MODELS, FRAMES, OAK_TOP, SIZES, MEASURE, DRAWER_RULE, WOODS, STONES, METALS, DRAWERS, NICHES, BASES } from './catalog.js';
import { SITE } from './site.config.js';

const find = (list, id) => list.find((x) => String(x.id) === String(id));

/* ---------- currency and sale ---------- */
let shown = 'CAD', saleAllowed = true;

/* 'CAD' or 'USD': the currency prices are shown in. currency.js decides which. */
export const currency = () => shown;
export function setCurrency(code) { shown = code === 'USD' && SITE.usd ? 'USD' : 'CAD'; }
export const currencyName = () => (shown === 'USD' ? 'US dollars' : 'Canadian dollars');

/* build.mjs turns the sale off, so the pages it writes carry list prices. The browser applies the sale. */
export function allowSale(on) { saleAllowed = !!on; }
/* The sale running at this moment, or null. A sale ends by itself at SITE.sale.endsAt. */
export function sale(now = Date.now()) {
  const s = SITE.sale;
  return saleAllowed && s && s.percent > 0 && now < Date.parse(s.endsAt) ? s : null;
}

/* A catalog amount at list price in the currency shown. US dollar amounts are rounded up. */
export function list(cad) {
  if (shown !== 'USD' || !cad) return cad;
  const u = SITE.usd;
  return Math.ceil(cad * u.perCad * (1 + u.margin) / u.roundTo - 1e-9) * u.roundTo;
}
/* The same amount as it is charged today: list price less the sale, rounded down to the dollar. */
export function charged(cad) {
  const full = list(cad), s = sale();
  return s ? Math.floor(full * (100 - s.percent) / 100 + 1e-9) : full;
}

/* ---------- words ---------- */
/* "$3,300" */
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
/* "$3,300 CAD" */
export const moneyIn = (n) => `${money(n)} ${shown}`;
/* How a choice changes the price: "Included", "+$350" or "−$350". */
export const signed = (n) => (n === 0 ? 'Included' : (n > 0 ? '+' : '−') + money(Math.abs(n)));
/* A price as HTML. While a sale is on, the regular price is struck through beside it, with words for
   screen readers. Each hidden word sits inside its own positioned box: left loose inside a sideways
   scroller, it would widen the whole page. */
export const priceMarkup = (now, full) => (full > now
  ? `<s class="was"><span class="sr">Regular price </span>${money(full)}</s> <span class="now"><span class="sr">Sale price </span>${money(now)}</span>`
  : money(now));

/* ---------- the catalog, priced ---------- */
/* The list price of the piece at its size in Canadian dollars, before finishes and layout. */
function sizeCad(b) {
  const preset = find(SIZES, b.size);
  if (preset) return preset.price;
  // Made to measure: counted from the smallest size, in tenths of a dollar so the sum stays exact.
  const o = SIZES[0], k = MEASURE.perMm;
  const tenths = (b.W - o.W) * Math.round(k.W * 10) + (b.D - o.D) * Math.round(k.D * 10) + (b.H - o.H) * Math.round(k.H * 10);
  return Math.round((o.price * 10 + tenths) / (MEASURE.round * 10)) * MEASURE.round;
}
/* What the piece costs at its size today, and at its regular price. */
export const sizePrice = (b) => charged(sizeCad(b));
export const sizeFullPrice = (b) => list(sizeCad(b));

/* How many drawers come with the piece at no extra cost. */
export function includedDrawers(b) {
  const preset = find(SIZES, b.size);
  return preset ? preset.drawers : (b.W >= DRAWER_RULE.threeFrom ? 3 : 2);
}
const extraDrawers = (b, n) => Math.max(0, n - includedDrawers(b));
/* What `n` drawers add to this build (by default, the number it has). */
export function drawerPrice(b, n = b.drawers) { return extraDrawers(b, n) * charged(DRAWER_RULE.extra); }

/* The priced summary of a build: one line per choice, and the total.
   `amount` is what is charged today and `full` is the regular price; they differ only during a sale.
   The size line carries the base price (base: true); every other amount is added to it. */
export function quote(b) {
  const size = find(SIZES, b.size);
  const both = (cad) => ({ amount: charged(cad), full: list(cad) });
  const open = b.model === 'open';
  const model = find(MODELS, b.model) || MODELS[0];
  const top = b.stone === OAK_TOP.id ? OAK_TOP : find(STONES, b.stone);
  const metal = open ? find(FRAMES, b.frame) : find(METALS, b.metal);
  const lines = [
    { key: 'size', label: 'Size', value: size ? size.name : 'Made to measure', detail: `${b.W} × ${b.D} × ${b.H} mm`, ...both(sizeCad(b)), base: true },
    { key: 'model', label: 'Model', value: model.name, ...both(model.price) },
    { key: 'wood', label: 'Wood', value: find(WOODS, b.wood).name, ...both(find(WOODS, b.wood).price) },
    { key: 'stone', label: 'Worktop', value: top.name, ...both(top.price) },
    { key: open ? 'frame' : 'metal', label: open ? 'Frame' : 'Metal', value: metal.name, ...both(metal.price) },
    { key: 'drawers', label: 'Drawers', value: find(DRAWERS, b.drawers).name, amount: drawerPrice(b), full: extraDrawers(b, b.drawers) * list(DRAWER_RULE.extra) },
    open ? { key: 'shelves', label: 'Shelves', value: 'Two open oak shelves', amount: 0, full: 0 }
      : { key: 'niche', label: 'Display niche', value: find(NICHES, b.niche).name, ...both(find(NICHES, b.niche).price) },
    { key: 'casters', label: 'Base', value: find(BASES, b.casters).name, ...both(find(BASES, b.casters).price) }
  ];
  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  const fullTotal = lines.reduce((sum, l) => sum + l.full, 0);
  return { lines, total, fullTotal, saving: fullTotal - total, sale: sale(), currency: shown };
}

/* The lowest price a Salon can have: the smallest size with every included choice. */
export const lowestPrice = () => Math.min(...SIZES.map((s) => charged(s.price)));
export const lowestFullPrice = () => Math.min(...SIZES.map((s) => list(s.price)));
