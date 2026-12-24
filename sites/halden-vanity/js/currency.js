// Which currency a visitor sees: Canadian dollars, or US dollars for a visitor in the United States.
//
// The choice is made in this order:
//   1. a currency the visitor picked with the switch, kept in their own browser;
//   2. the country their connection comes from, where the host can tell us (see SITE.usd.countryUrl);
//   3. the time zone their device is set to.
// The first two cannot be known before the page shows, so a page starts from 1 or 3 and corrects itself
// if 2 says otherwise.
import { SITE } from './site.config.js';

const CHOICE = 'halden.currency.v1';   // localStorage: 'CAD' or 'USD', only once the visitor has chosen
const COUNTRY = 'halden.country.v1';   // sessionStorage: the country found during this visit, or 'none'

/* The time zones of the United States, by the names browsers report. */
export const US_ZONES = /^(US\/|America\/(New_York|Detroit|Chicago|Menominee|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Indianapolis|Louisville|Fort_Wayne|Shiprock|Puerto_Rico|Indiana\/|Kentucky\/|North_Dakota\/)|Pacific\/Honolulu$|Navajo$|EST5EDT$|CST6CDT$|MST7MDT$|PST8PDT$)/;

const read = (store, key) => { try { return globalThis[store].getItem(key); } catch (e) { return null; } };
const keep = (store, key, value) => { try { globalThis[store].setItem(key, value); } catch (e) { /* storage is a convenience */ } };

/* The currency the visitor picked, or null. */
export function chosenCurrency() {
  const v = read('localStorage', CHOICE);
  return v === 'USD' || v === 'CAD' ? v : null;
}
export function chooseCurrency(code) { keep('localStorage', CHOICE, code === 'USD' ? 'USD' : 'CAD'); }

/* The best answer available straight away. */
export function startCurrency() {
  const chosen = chosenCurrency();
  if (chosen) return chosen;
  const country = read('sessionStorage', COUNTRY);
  if (country && country !== 'none') return country === 'US' ? 'USD' : 'CAD';
  let zone = '';
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* no time zone, so Canadian dollars */ }
  return US_ZONES.test(zone) ? 'USD' : 'CAD';
}

/* Ask the host which country the connection comes from. Resolves to 'CAD' or 'USD', or to null when the
   visitor has already chosen, the answer is already known, or the host cannot say. */
export async function currencyByCountry() {
  const url = SITE.usd && SITE.usd.countryUrl;
  if (!url || chosenCurrency() || read('sessionStorage', COUNTRY)) return null;
  try {
    const res = await fetch(url, { cache: 'no-store' });
    const found = res.ok ? /^loc=([A-Z]{2})\s*$/m.exec(await res.text()) : null;
    keep('sessionStorage', COUNTRY, found ? found[1] : 'none');
    return found ? (found[1] === 'US' ? 'USD' : 'CAD') : null;
  } catch (e) { return null; }
}
