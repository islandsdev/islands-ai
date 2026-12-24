// Halden: prices. The numbers themselves live in catalog.js, in Canadian dollars at list price.
// This module turns them into what a visitor sees: in the currency shown to them.
// Everything on the site that shows a price gets it from here.
import { SIZES, WOODS, TOPS, SINKS, SINK_COUNTS, LAYOUTS, FRONTS, BASES, METALS } from './catalog.js';
import { SITE } from './site.config.js';

const find = (list, id) => list.find((x) => String(x.id) === String(id));

/* ---------- currency ---------- */
let shown = 'CAD';

/* 'CAD' or 'USD': the currency prices are shown in. currency.js decides which. */
export const currency = () => shown;
export function setCurrency(code) { shown = code === 'USD' && SITE.usd ? 'USD' : 'CAD'; }
export const currencyName = () => (shown === 'USD' ? 'US dollars' : 'Canadian dollars');

/* A catalog amount in the currency shown. US dollar amounts are rounded up. */
export function list(cad) {
  if (shown !== 'USD' || !cad) return cad;
  const u = SITE.usd;
  return Math.ceil(cad * u.perCad * (1 + u.margin) / u.roundTo - 1e-9) * u.roundTo;
}

/* ---------- words ---------- */
/* "$3,300" */
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
/* "$3,300 CAD" */
export const moneyIn = (n) => `${money(n)} ${shown}`;
/* How a choice changes the price: "Included", "+$350" or "−$350". */
export const signed = (n) => (n === 0 ? 'Included' : (n > 0 ? '+' : '−') + money(Math.abs(n)));

/* ---------- the catalog, priced (Canadian dollars) ---------- */
const sizeOf = (b) => find(SIZES, b.size) || SIZES[0];
/* Width in feet, for the options priced by the foot. */
export const feet = (b) => sizeOf(b).inches / 12;

/* What one option adds to a build, in Canadian dollars. */
export function optionCad(opt, b) {
  if (!opt) return 0;
  if (opt.perFt) return Math.round(opt.perFt * feet(b) / 10) * 10;
  if (opt.perSink) return opt.perSink * (b.sinks || 1);
  return opt.price || 0;
}
/* What a second sink adds: nothing where two is the only choice. */
export function sinkCountCad(b, n = b.sinks) {
  const s = sizeOf(b);
  if (n !== 2 || s.sinks.length === 1) return 0;
  return find(SINK_COUNTS, 2).price;
}

/* The same, in the currency shown. */
export const optionPrice = (opt, b) => (opt && opt.perSink ? (b.sinks || 1) * list(opt.perSink) : list(optionCad(opt, b)));
export const sinkCountPrice = (b, n) => list(sinkCountCad(b, n));
export const sizePrice = (b) => list(sizeOf(b).price);

/* The priced summary of a build: one line per choice, and the total.
   The size line carries the base price (base: true); every other amount is added to it. */
export function quote(b) {
  const size = sizeOf(b);
  const sink = find(SINKS, b.sink);
  const line = (key, label, list_, id, extra = {}) => {
    const opt = find(list_, id);
    return { key, label, value: opt.name, amount: optionPrice(opt, b), ...extra };
  };
  const lines = [
    { key: 'size', label: 'Size', value: `${size.name} wide`, detail: `${size.inches} × ${Math.round(size.D / 25.4)} × 34 in`, amount: list(size.price), base: true },
    line('wood', 'Finish', WOODS, b.wood),
    line('top', 'Top', TOPS, b.top),
    { key: 'sink', label: 'Sink', value: sink.name, detail: b.sinks === 2 && sink.perSink ? `2 × ${money(list(sink.perSink))}` : '', amount: optionPrice(sink, b) },
    { key: 'sinks', label: 'Sinks', value: find(SINK_COUNTS, b.sinks).name, amount: sinkCountPrice(b) },
    line('layout', 'Layout', LAYOUTS, b.layout),
    line('fronts', 'Fronts', FRONTS, b.fronts),
    line('base', 'Base', BASES, b.base),
    line('metal', 'Hardware', METALS, b.metal)
  ];
  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  return { lines, total, currency: shown };
}

/* The lowest price a vanity can have: the smallest size with every included choice. */
export const lowestPrice = () => Math.min(...SIZES.map((s) => list(s.price)));

/* The lowest and highest amount an option can add across the sizes, for the homepage. */
export function optionRange(opt) {
  const amounts = SIZES.map((s) => optionPrice(opt, { size: s.id, sinks: 1 }));
  return [Math.min(...amounts), Math.max(...amounts)];
}
