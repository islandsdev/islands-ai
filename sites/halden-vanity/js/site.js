// Shared page behaviour: prices, the menu and the builds rail.
// Every price on a page is written into the HTML by build.mjs, in Canadian dollars.
// This script rewrites them from the same price list when the page loads, in the visitor's currency,
// so a page can never show a figure the builder would not.
import { SIZES, WOODS, TOPS, METALS, DEFAULT_BUILD } from './catalog.js';
import { quote, lowestPrice, list, signed, optionRange, currency, setCurrency, currencyName, money } from './pricing.js';
import { validate, fromParams, byId } from './build.js';
import { startCurrency, chooseCurrency, currencyByCountry } from './currency.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- prices ---------- */
const LISTS = { wood: WOODS, top: TOPS, metal: METALS };
function showPrices() {
  for (const el of $$('[data-price]')) {
    try {
      const [kind, a, b] = el.dataset.price.split(':');
      if (kind === 'from') el.textContent = money(lowestPrice());
      else if (kind === 'size') el.textContent = money(list(byId(SIZES, a).price));
      else if (kind === 'build') el.textContent = money(quote(validate({ ...DEFAULT_BUILD, ...fromParams(el.dataset.build) })).total);
      else if (kind === 'range') {
        const [lo, hi] = optionRange(byId(LISTS[a], b));
        el.textContent = !hi ? 'Included' : lo === hi ? signed(lo) : `From ${signed(lo)}`;
      }
    } catch (err) { /* keep the figure written in the page */ }
  }
  $$('[data-currency-name]').forEach((el) => { el.textContent = currencyName(); });
  $$('[data-currency-switch]').forEach((b) => { b.textContent = currency() === 'USD' ? 'Show Canadian dollars' : 'Show US dollars'; });
  document.documentElement.classList.remove('prices-pending');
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
