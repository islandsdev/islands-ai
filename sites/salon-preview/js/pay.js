// Taking payment. The site has no checkout of its own. The Pay here button at the end of the configurator
// opens a Stripe payment link, with the total of the build filled in and the build code attached, so the
// workshop can tell what each payment is for. The links are set in site.config.js.
import { SITE } from './site.config.js';
import { quote, currency, setCurrency } from './pricing.js';
import { buildCode } from './build.js';

const usable = (u) => { try { return new URL(u).protocol === 'https:'; } catch (e) { return false; } };

/* The currency a build is paid in: the one being shown when it has a payment link, otherwise the other
   one. Null while there is no payment link at all. */
export function payCurrency(shown = currency()) {
  const links = SITE.pay || {};
  if (usable(links[shown])) return shown;
  const other = shown === 'USD' ? 'CAD' : 'USD';
  return usable(links[other]) ? other : null;
}

/* What a build costs in one currency, whichever currency the page is showing. */
function totalIn(build, code) {
  const shown = currency();
  if (code === shown) return quote(build).total;
  setCurrency(code);
  try { return quote(build).total; } finally { setCurrency(shown); }
}

/* Everything needed to send a build to be paid for, or null while there is no payment link.
     url        the payment link, with the total in cents and the reference added
     reference  the build code, then the total and currency the page asked for, so that a payment of any
                other amount stands out: SAL-128-WAL-TAJ-BRZ-3D-1S-C_4122CAD
     converted  true when the payment is in a different currency from the one the page is showing
   Stripe accepts letters, digits, dashes and underscores in a reference, up to 200 characters. */
export function payment(build) {
  const code = payCurrency();
  if (!code) return null;
  const total = totalIn(build, code);
  const reference = `${buildCode(build)}_${total}${code}`;
  const url = new URL(SITE.pay[code]);
  url.searchParams.set('prefilled_amount', String(Math.round(total * 100)));
  url.searchParams.set('client_reference_id', reference);
  return { url: url.href, currency: code, total, reference, converted: code !== currency() };
}
