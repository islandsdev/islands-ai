// Shared page behaviour: prices, the menu and the builds rail.
// Every price on a page is written into the HTML by build.mjs, at list price in Canadian dollars.
// This script rewrites them from the same price list when the page loads, in the visitor's currency
// and less any sale that is running, so a page can never show a figure the configurator would not.
import { SIZES, WOODS, STONES, METALS, NICHES, BASES, DEFAULT_BUILD } from './catalog.js';
import { quote, lowestPrice, lowestFullPrice, charged, list, sale, signed, priceMarkup, currency, setCurrency, currencyName } from './pricing.js';
import { validate, fromParams, byId } from './build.js';
import { startCurrency, chooseCurrency, currencyByCountry } from './currency.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* An old link to the configurator, from when it was part of the homepage. */
const oldLink = () => { if (location.hash === '#configure' && $('[data-page="home"]')) location.replace('configure.html'); };
oldLink();
addEventListener('hashchange', oldLink);

/* ---------- prices ---------- */
const LISTS = { wood: WOODS, stone: STONES, metal: METALS, niche: NICHES, casters: BASES };
function showPrices() {
  for (const el of $$('[data-price]')) {
    try {
      const [kind, id] = el.dataset.price.split(':');
      if (kind === 'from') el.innerHTML = priceMarkup(lowestPrice(), lowestFullPrice());
      else if (kind === 'size') { const p = byId(SIZES, id).price; el.innerHTML = priceMarkup(charged(p), list(p)); }
      else if (kind === 'build') { const q = quote(validate({ ...DEFAULT_BUILD, ...fromParams(el.dataset.build) })); el.innerHTML = priceMarkup(q.total, q.fullTotal); }
      else if (LISTS[kind]) el.textContent = signed(charged(byId(LISTS[kind], id).price));
    } catch (err) { /* keep the figure written in the page */ }
  }
  $$('[data-currency-name]').forEach((el) => { el.textContent = currencyName(); });
  $$('[data-currency-switch]').forEach((b) => { b.textContent = currency() === 'USD' ? 'Show Canadian dollars' : 'Show US dollars'; });
  const root = document.documentElement;
  root.classList.toggle('sale-on', !!sale());
  root.classList.remove('prices-pending');
}
setCurrency(startCurrency());
showPrices();
/* Where the host can say which country a visitor is in, that decides, unless they have chosen for themselves. */
currencyByCountry().then((found) => { if (found && found !== currency()) { setCurrency(found); showPrices(); } });
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-currency-switch]')) return;
  const next = currency() === 'USD' ? 'CAD' : 'USD';
  chooseCurrency(next); setCurrency(next); showPrices();
});

/* ---------- menu (small screens) ---------- */
const menu = $('#menu');
if (menu && menu.showModal) {
  $$('[data-menu="open"]').forEach((b) => b.addEventListener('click', () => { menu.showModal(); b.setAttribute('aria-expanded', 'true'); }));
  $$('[data-menu="close"]').forEach((b) => b.addEventListener('click', () => menu.close()));
  menu.addEventListener('close', () => $$('[data-menu="open"]').forEach((b) => b.setAttribute('aria-expanded', 'false')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.close(); });
}

/* ---------- builds rail ---------- */
const rail = $('#rail');
if (rail) {
  const prev = $('[data-scroll="-1"]'), next = $('[data-scroll="1"]');
  const step = () => { const card = rail.firstElementChild; return card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(rail).columnGap || 16) : 320; };
  const sync = () => {
    if (!prev || !next) return;
    prev.disabled = rail.scrollLeft < 4;
    next.disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 4;
  };
  $$('[data-scroll]').forEach((b) => b.addEventListener('click', () => rail.scrollBy({ left: +b.dataset.scroll * step(), behavior: 'smooth' })));
  rail.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); rail.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * step(), behavior: 'smooth' });
  });
  rail.addEventListener('scroll', sync, { passive: true });
  sync();
}

/* ---------- copy an address ---------- */
$$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  const label = b.textContent;
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; }
  catch (e) { b.textContent = b.dataset.copy; }
  setTimeout(() => { b.textContent = label; }, 1800);
}));
