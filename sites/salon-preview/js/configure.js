// The configurator page. Runs the steps, keeps the price in step with every choice, and drives the 3D viewer.
import { MODELS, FRAMES, OAK_TOP, SIZES, RANGE, WOODS, STONES, METALS, DRAWERS, NICHES, BASES, STEPS, DRAWER_RULE, DEFAULT_BUILD } from './catalog.js';
import { quote, sizePrice, sizeFullPrice, drawerPrice, includedDrawers, charged, list, money, moneyIn, signed, priceMarkup, currency, setCurrency, currencyName } from './pricing.js';
import { validate, fromParams, buildCode, byId, topsFor } from './build.js';
import { SITE } from './site.config.js';
import { startCurrency, chooseCurrency, currencyByCountry } from './currency.js';
import { payment } from './pay.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const qs = new URLSearchParams(location.search);
const TEST = qs.has('test');
const MOTION = TEST && qs.get('motion') === '1';   // a check can ask for the animations a visitor sees
const STORE = 'salon.build.v1';
const RETURN = 'salon.return.v1';   // set on the way to the payment page, so coming back lands on the last step
const LISTS = { model: MODELS, frame: FRAMES, wood: WOODS, stone: STONES, metal: METALS, niche: NICHES, casters: BASES };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inch = (mm) => (mm / 25.4).toFixed(1);
const wholeInch = (mm) => Math.round(mm / 25.4);
const icon = (name) => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
setCurrency(startCurrency());   // before anything is priced

/* ---------- the build ---------- */
/* A link that names a build opens that build. Otherwise pick up where this browser left off. */
function loadBuild() {
  const linked = fromParams(location.search);
  if (linked) return { build: validate({ ...DEFAULT_BUILD, ...linked }), linked: true };
  try { const raw = localStorage.getItem(STORE); if (raw) return { build: validate(JSON.parse(raw)), linked: false }; } catch (e) { /* storage may be unavailable; start from the default */ }
  return { build: validate({}), linked: false };
}
function saveBuild() { try { localStorage.setItem(STORE, JSON.stringify(build)); } catch (e) { /* not essential */ } }

const start = loadBuild();
let build = start.build;
if (start.linked) {
  saveBuild();
  // Drop the build from the address, so a reload keeps later changes instead of reopening the link.
  try { history.replaceState(null, '', location.pathname + (TEST ? `?test=1${MOTION ? '&motion=1' : ''}${qs.has('dpr') ? '&dpr=' + qs.get('dpr') : ''}` : '')); } catch (e) { /* the address stays as it was */ }
}
let step = 0, view = 'studio', drawersOpen = false, drawersChosen = false;
try { if (sessionStorage.getItem(RETURN)) { sessionStorage.removeItem(RETURN); if (!start.linked) step = STEPS.length - 1; } } catch (e) { /* start at the first step */ }
let viewer = null;

const isOpen = () => build.model === 'open';
const engineState = () => ({ model: build.model, W: build.W, D: build.D, H: build.H, wood: build.wood, stone: build.stone, metal: isOpen() ? build.frame : build.metal, drawers: build.drawers, niche: build.niche, casters: build.casters });
function pushToViewer() { if (!viewer) return; const s = engineState(); for (const k in s) viewer.set(k, s[k]); }
function refresh() { if (TEST && !MOTION && viewer) viewer.test.shot(); }

/* ---------- words for the build that gets sent ---------- */
function sizeLine() {
  const s = byId(SIZES, build.size);
  return `${s ? s.name : 'Made to measure'}, ${build.W} × ${build.D} × ${build.H} mm, ${inch(build.W)} × ${inch(build.D)} × ${inch(build.H)} in`;
}
function buildText() {
  const q = quote(build);
  const said = (l) => (l.key === 'size' ? sizeLine() : l.key === 'stone' ? `${l.value}, ${byId(topsFor(build.model), build.stone).note.toLowerCase()}` : l.value);
  const rows = q.lines.map((l) => `${l.label}: ${said(l)} (${l.base ? money(l.amount) : signed(l.amount).toLowerCase()})`);
  const off = q.sale ? [`${q.sale.name}: ${q.sale.percent}% off the regular price of ${money(q.fullTotal)}`] : [];
  return [`${SITE.product}: my build`, ...rows, ...off, `Total: ${moneyIn(q.total)}`, `Build code: ${buildCode(build)}`].join('\n');
}

/* ---------- the price, always in view ---------- */
let shownTotal = null, chipTimer = 0;

/* The total rolls from one figure to the next, digit by digit. */
function rollTo(n) {
  const el = $('#cfg-odo');
  if (n < 1000 || n > 9999) { el.textContent = money(n); return; }        // the rolling counter is built for four figures
  if (!el.querySelector('.col')) {
    const col = `<span class="col"><span class="strip">${[...'0123456789'].map((d) => `<span>${d}</span>`).join('')}</span></span>`;
    el.innerHTML = `<span>$</span>${col}<span>,</span>${col}${col}${col}`;
  }
  const strips = $$('.strip', el);
  [...String(n)].forEach((d, i) => { strips[i].style.transform = `translateY(-${d * 10}%)`; });
}
/* For a moment the word "Total" gives way to how far the last choice moved it: +$350. */
function showChange(change) {
  const el = $('#cfg-delta'), box = el.parentElement;
  el.textContent = signed(change);
  box.classList.remove('moved'); void el.offsetWidth; box.classList.add('moved');
  clearTimeout(chipTimer); chipTimer = setTimeout(() => box.classList.remove('moved'), 2400);
}
function receiptHTML() {
  const q = quote(build);
  return `<dl class="rcpt">${q.lines.map((l) => `<div><dt>${esc(l.label)}</dt><dd>${esc(l.value)}${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</dd><dd class="amt" data-amt="${l.base ? 'base' : l.amount}">${esc(l.base ? money(l.amount) : signed(l.amount))}</dd></div>`).join('')}
    ${q.sale ? `<div class="save"><dt>${esc(q.sale.name)}</dt><dd>${q.sale.percent}% off the regular price of ${money(q.fullTotal)}, until ${esc(q.sale.endsText)}</dd></div>` : ''}
    <div class="tot"><dt>Total, ${currency()}</dt><dd class="amt">${money(q.total)}</dd></div></dl>`;
}
/* The note under a price breakdown, with the switch between Canadian and US dollars. */
const afterHTML = () => `${esc(`Prices are in ${currencyName()}. Delivery and taxes are not included.`)} <button type="button" class="linkbtn" data-act="currency">Show ${currency() === 'USD' ? 'Canadian' : 'US'} dollars</button>`;
function renderReceipt() { $('#cfg-receipt').innerHTML = `<p class="rcpt-title">Your Salon</p>${receiptHTML()}<p class="fine">${afterHTML()}</p>`; }
function toggleReceipt(open = $('#cfg-receipt').hidden) {
  if (open) renderReceipt();
  $('#cfg-receipt').hidden = !open;
  $('#cfg-total').setAttribute('aria-expanded', open);
}
/* Bring the total up to date. With `note`, also show how far it just moved. */
function showPrice(note = false) {
  const total = quote(build).total, was = shownTotal;
  shownTotal = total;
  rollTo(total);
  const q = quote(build);
  // During a sale the regular price stands, struck through, where the word Total usually is.
  $('#cfg-total-lab').innerHTML = q.sale ? `<s>${money(q.fullTotal)}</s> ${currency()}` : `Total ${currency()}`;
  $('#cfg-total-sr').textContent = `Total ${moneyIn(total)}${q.sale ? `, ${q.sale.percent}% off the regular price of ${money(q.fullTotal)}` : ''}. Show the price breakdown.`;
  if (!$('#cfg-receipt').hidden) renderReceipt();
  if (was === null || total === was) return;
  if (note) showChange(total - was);
  $('#cfg-live').textContent = `Total ${money(total)}`;
}

/* ---------- the steps ---------- */
function swatch(kind, id) { return `<i class="sw" style="background-image:url(assets/sw-${kind}-${esc(id)}.jpg)"></i>`; }
function finishGrid(key, list) {
  return `<div class="opts">${list.map((o) => `<button type="button" class="opt" data-set="${key}" data-val="${esc(o.id)}" aria-pressed="false">${swatch(key, o.id)}<span class="t"><b>${esc(o.name)}</b><span class="note">${esc(o.note)}</span><span class="pr" data-amt="${charged(o.price)}">${o.kind ? `<span class="tag">${esc(o.kind)} · </span>` : ''}${esc(signed(charged(o.price)))}</span></span></button>`).join('')}</div>`;
}
function segment(key, list) {
  return `<div class="seg">${list.map((o) => `<button type="button" data-set="${key}" data-val="${esc(o.id)}" aria-pressed="false"><b>${esc(o.name)}</b><span class="pr" data-pr="${key}:${esc(o.id)}"></span></button>`).join('')}</div>`;
}
/* The email that carries a build to the workshop. */
function mailtoHref() {
  const to = SITE.contact.email;
  return to ? `mailto:${to}?subject=${encodeURIComponent(`${SITE.product}: my build ${buildCode(build)}`)}&body=${encodeURIComponent(buildText())}` : '';
}
/* ---------- technical specs: the exploded view's note, and the summary's ---------- */
let specs = null;
const mmIn = (m) => `${Math.round(m * 1000).toLocaleString('en-US')} mm · ${(m / 0.0254).toFixed(1)} in`;
const ins = (m) => (m / 0.0254).toFixed(1);
function specsHTML() {
  if (!specs) return '';
  const sp = specs, rows = [], tables = [];
  const both = (m) => `${Math.round(m * 1000).toLocaleString('en-US')} mm · ${ins(m)} in`;
  rows.push(['Footprint', `${both(sp.W)} wide × ${both(sp.D)} deep`]);
  rows.push(['Worktop height', mmIn(sp.worktop)]);
  if (sp.overall > sp.worktop + 0.001) rows.push(['To the top of the rail', mmIn(sp.overall)]);
  // Drawers: inside each, for every drawer count this width allows; the chosen one in bold
  const dr = (sp.drawerOptions || [sp.drawers]).map((o) => `<tr${o.n === sp.drawers.n ? ' class="on"' : ''}><td>${o.n} drawers</td><td>${ins(o.w)} × ${ins(o.d)} in, ${ins(o.h)} in deep</td></tr>`).join('');
  tables.push(['Inside each drawer (wide × front to back, depth)', dr]);
  // Shelves: the clear height above each one
  if (sp.niche) {
    const n = sp.niche, lv = (a) => a.map((h, i) => `<tr${(a.length - 1) === n.shelves ? ' class="on"' : ''}><td>${i === 0 ? 'Niche floor' : `Shelf ${i}`}</td><td>${ins(h)} in clear above</td></tr>`).join('');
    tables.push([`Display niche, one shelf${n.shelves === 1 ? ' (your build)' : ''}`, lv(n.one)]);
    tables.push([`Display niche, two shelves${n.shelves === 2 ? ' (your build)' : ''}`, lv(n.two)]);
    rows.push(['Display niche', `${ins(n.w)} in wide, ${ins(n.d)} in deep, ${ins(n.h)} in tall inside`]);
  }
  if (sp.shelves) {
    const L = sp.shelves.levels;
    tables.push(['Open shelves', `<tr class="on"><td>Bottom shelf</td><td>${ins(L[0])} in clear above</td></tr><tr class="on"><td>Middle shelf</td><td>${ins(L[1])} in clear above, to the drawers</td></tr>`]);
    rows.push(['Shelf size', `${ins(sp.shelves.w)} × ${ins(sp.shelves.d)} in, solid oak`]);
  }
  rows.push(['Worktop', sp.top === 'oak' ? '38 mm solid wood, in your chosen wood' : '20 mm stone on an 18 mm oak deck']);
  if (sp.model === 'open') rows.push(['Frame', 'Welded 1.5 in square tube, 6 mm caster plates']);
  rows.push(['Base', isOpen() || build.casters === 'exposed' ? 'Four locking twin-wheel casters' : 'Concealed plinth']);
  return `<section class="specs" id="cfg-specs" aria-label="Technical specs"><h3>Technical specs</h3><dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${tables.map(([h, body]) => `<h4>${esc(h)}</h4><table>${body}</table>`).join('')}
    <p class="fine">Inside sizes are approximate. Our workshop confirms the final sizes with you before building.</p></section>`;
}
function renderSpecs() {
  const old = $('#cfg-specs'); if (old) old.remove();
  if (!(view === 'exploded' || view === 'technical' || STEPS[step].id === 'summary')) return;
  $('#cfg-body').insertAdjacentHTML('beforeend', specsHTML());
}

const PANELS = {
  model: () => `<h2>Choose a model</h2><p class="sub">Three ways to build The Salon. Every model comes in every size.</p>
    <div class="opts rows">${MODELS.map((m) => `<button type="button" class="opt" data-set="model" data-val="${m.id}" aria-pressed="false"><span class="t"><b>${esc(m.name)}</b><span>${esc(m.note)}</span></span><span class="end">${esc(signed(charged(m.price)))}</span></button>`).join('')}</div>`,
  size: () => `<h2>Choose a size</h2><p class="sub">Width × depth × height, to the stone worktop.</p>
    <div class="opts rows">${SIZES.map((s) => `<button type="button" class="opt" data-set="size" data-val="${s.id}" aria-pressed="false"><span class="t"><b>${esc(s.name)}</b><span>${s.W} × ${s.D} × ${s.H} mm · ${wholeInch(s.W)} × ${wholeInch(s.D)} × ${wholeInch(s.H)} in</span></span><span class="end">${priceMarkup(charged(s.price), list(s.price))}</span></button>`).join('')}
      <button type="button" class="opt" data-set="size" data-val="custom" aria-pressed="false"><span class="t"><b>Made to measure</b><span>Any width from ${RANGE.W[0]} to ${RANGE.W[1]} mm, priced by size</span></span><span class="end" id="custom-price"></span></button></div>
    <div class="custom" id="custom" hidden>${['W', 'D', 'H'].map((k) => `<div class="sl"><label for="rg-${k}">${{ W: 'Width', D: 'Depth', H: 'Height' }[k]}</label><input id="rg-${k}" type="range" data-dim="${k}" min="${RANGE[k][0]}" max="${RANGE[k][1]}" step="${RANGE[k][2]}"><output id="out-${k}" for="rg-${k}"></output></div>`).join('')}</div>`,
  wood: () => `<h2>Choose a wood</h2><p class="sub">${isOpen() ? 'For the drawer fronts, the open shelves and the drawer case.' : build.model === 'linear' ? 'For the reeded front, the flat ends, the drawer fronts and the carcass.' : 'For the reeded body, the drawer fronts and the carcass.'}</p>${finishGrid('wood', WOODS)}`,
  stone: () => `<h2>Choose a worktop</h2><p class="sub">${build.model === 'curved' ? 'A 20 mm stone worktop with an eased edge. Quartzite is the most forgiving with coffee.' : 'A 20 mm stone worktop on an oak deck, or 38 mm of solid wood in your chosen wood. Quartzite is the most forgiving with coffee.'}</p>${finishGrid('stone', topsFor(build.model))}`,
  metal: () => (isOpen()
    ? `<h2>Choose the frame</h2><p class="sub">The welded frame, from the casters to the worktop: powder-coated steel or 304 stainless. Brushed stainless hides fingerprints best.</p>${finishGrid('frame', FRAMES)}`
    : `<h2>Choose a metal</h2><p class="sub">For the gallery rail, inlay, pulls, niche lining and base.</p>${finishGrid('metal', METALS)}`),
  layout: () => `<h2>Choose the layout</h2><p class="sub">Tap a drawer on the model to open it.</p>
    <div class="grp"><h3>Drawers</h3>${segment('drawers', DRAWERS)}<p class="hintline" id="drawer-note"></p></div>
    ${isOpen() ? '<div class="grp"><h3>Shelves</h3><p class="hintline">Two open oak shelves under the drawers, on four locking casters. Both included.</p></div>'
      : `<div class="grp"><h3>Display niche</h3>${segment('niche', NICHES)}</div>
    <div class="grp"><h3>Base</h3>${segment('casters', BASES)}</div>`}`,
  summary: () => {
    const c = SITE.contact, text = buildText(), mailto = mailtoHref(), pay = payment(build);
    const msg = c.messengerUrl && /^https:\/\//.test(c.messengerUrl) ? `<a class="btn ghost" href="${esc(c.messengerUrl)}">Message us</a>` : '';
    const paidIn = pay && (pay.currency === 'USD' ? 'US dollars' : 'Canadian dollars');
    // Three cases: no payment link yet, a link in the currency shown, or a link only in the other currency.
    const sub = pay ? '<p class="sub">Check it over, then pay to place your order.</p>'
      : '<p class="sub wait" id="pay-note" tabindex="-1">Online payment opens shortly. To order today, send us your build and we will reply with a secure payment link.</p>';
    const first = !pay ? 'Text or email us your build. We reply with a secure payment link.'
      : pay.converted ? `Pay here opens the secure payment page run by Stripe. Payment is taken in ${paidIn}, so the total filled in there is ${money(pay.total)} ${pay.currency}.`
      : `Pay here opens the secure payment page run by Stripe, with your total of ${money(pay.total)} ${pay.currency} filled in.`;
    const ways = [mailto && `<a href="${esc(mailto)}">email it to ${esc(c.email)}</a>`, c.phoneHref && `<a href="sms:${esc(c.phoneHref)}">text it to ${esc(c.phone)}</a>`].filter(Boolean);
    return `<h2>Your Salon</h2>${sub}
      ${receiptHTML()}
      <p class="fine after">${afterHTML()}</p>
      <ol class="next">
        <li>${first}</li>
        <li>We confirm your order and delivery by email.</li>
        <li>We build your Salon and ship it within ${WORDS[SITE.shipWeeks] || SITE.shipWeeks} weeks.</li>
      </ol>
      <p class="fine pay-terms">You can change or cancel your order for a full refund within ${SITE.cancelHours} hours of paying. Our <a href="terms.html">terms of sale</a> apply.</p>
      <label class="fine" for="buildtext">Your build, to keep or send</label>
      <textarea id="buildtext" readonly spellcheck="false">${esc(text)}</textarea>
      <div class="send"><button type="button" class="btn ghost" data-act="copy">${icon('copy')}Copy my build</button>${msg}</div>
      ${ways.length ? `<p class="send-note">You can also ${ways.join(' or ')}.</p>` : ''}
      <button type="button" class="reset" data-act="reset">Start again from the base model</button>`;
  }
};

function renderSteps() {
  const named = (s) => (s.id === 'metal' && isOpen() ? 'Frame' : s.id === 'stone' ? 'Worktop' : s.name);
  $('#cfg-steps').innerHTML = STEPS.map((s, i) => `<button type="button" data-step="${i}"${i === step ? ' aria-current="step"' : ''}>${esc(named(s))}</button>`).join('');
  const cur = $('#cfg-steps [aria-current]');
  if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
  const last = step === STEPS.length - 1, next = $('#cfg-next'), link = $('#cfg-pay'), pay = last ? payment(build) : null;
  $('#cfg-prev').disabled = step === 0;
  // The last step's button is Pay here. With a payment link it is a real link, so it works wherever a link
  // does. Until one is set in site.config.js, a button keeps its place but waits, and the step says why.
  link.hidden = !pay; next.hidden = !!pay;
  if (pay) { link.href = pay.url; link.textContent = 'Pay here'; }
  next.textContent = last ? 'Pay here' : `Next: ${named(STEPS[step + 1])}`;
  next.dataset.act = last ? 'pay' : 'next';
  if (last) next.setAttribute('aria-disabled', 'true'); else next.removeAttribute('aria-disabled');
}
function renderPanel() {
  $('#cfg-body').innerHTML = PANELS[STEPS[step].id]();
  $('#cfg-body').scrollTop = 0;
  syncPanel(); renderSpecs();
}
/* Mark what is chosen and bring the prices on the options up to date. */
function syncPanel() {
  $$('#cfg-body [data-set]').forEach((b) => {
    const k = b.dataset.set;
    b.setAttribute('aria-pressed', String(build[k]) === b.dataset.val);
    if (k === 'drawers') { const d = byId(DRAWERS, b.dataset.val); b.disabled = !!(d.minW && build.W < d.minW); }
  });
  $$('#cfg-body [data-pr]').forEach((el) => {
    const [k, id] = el.dataset.pr.split(':');
    if (k === 'drawers') {
      const d = byId(DRAWERS, id), tooNarrow = !!(d.minW && build.W < d.minW), amt = drawerPrice(build, d.id);
      el.textContent = tooNarrow ? `From ${d.minW} mm wide` : signed(amt);
      el.dataset.amt = tooNarrow ? 0 : amt;
    } else {
      const amt = charged(byId(LISTS[k], id).price);
      el.textContent = signed(amt); el.dataset.amt = amt;
    }
  });
  const custom = $('#custom');
  if (custom) {
    const on = build.size === 'custom';
    custom.hidden = !on;
    for (const k of ['W', 'D', 'H']) { $('#rg-' + k).value = build[k]; $('#out-' + k).textContent = `${build[k]} mm · ${inch(build[k])} in`; }
    const cp = $('#custom-price');
    cp.innerHTML = on ? priceMarkup(sizePrice(build), sizeFullPrice(build)) : 'By size'; cp.classList.toggle('by', !on);
  }
  const dn = $('#drawer-note');
  if (dn) dn.textContent = `${byId(DRAWERS, includedDrawers(build)).name} drawers are included at this size. Each one more adds ${money(charged(DRAWER_RULE.extra))}.`;
}

function choose(key, val) {
  if (key === 'size') {
    build.size = val;
    const s = byId(SIZES, val);
    if (s && !drawersChosen) build.drawers = s.drawers;
  } else if (key === 'drawers') { build.drawers = +val; drawersChosen = true; }
  else build[key] = val;
  build = validate(build);
  saveBuild(); pushToViewer(); syncPanel(); showPrice(true); refresh();
  if (key === 'model') renderSteps();
  if (key === 'size' && val === 'custom') $('#custom').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
/* The drawing and the exploded view frame the piece their own way; the other views look where the step points. */
const ownFraming = (v) => v === 'technical' || v === 'exploded';
function goStep(n) {
  step = Math.min(STEPS.length - 1, Math.max(0, n));
  if (STEPS[step].id === 'summary' && ownFraming(view)) setView('studio');   // the summary shows the finished piece
  renderSteps(); renderPanel();
  if (viewer && !ownFraming(view)) viewer.flyTo(STEPS[step].cam, 1100);
  refresh();
}
function setView(v) {
  view = v;
  $$('.cfg-views button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === v));
  if (v === 'exploded') {
    // the piece comes apart whole: drawers shut, and fully separated each time the view is opened
    drawersOpen = false; $('#cfg-drawers').setAttribute('aria-pressed', 'false');
    if (viewer) viewer.set('open', false);
    setSeparation(100);
  }
  if (viewer) { viewer.set('view', v); if (!ownFraming(v)) viewer.flyTo(STEPS[step].cam, 900); }
  $('#stage').dataset.view = v;
  renderSpecs();
  refresh();
}
/* The Separation slider of the exploded view: 100 is fully apart, 0 is whole. */
function setSeparation(pct) {
  const n = Math.min(100, Math.max(0, Math.round(pct))), input = $('#cfg-explode');
  if (+input.value !== n) input.value = n;
  input.setAttribute('aria-valuetext', `${n} percent`);
  $('#cfg-explode-out').textContent = n + '%';
  if (viewer) viewer.set('explode', n / 100);
}
/* On the way to the payment page: keep the build, and remember to come back to this step. The link itself does the going. */
function leaving(link) {
  saveBuild();
  try { sessionStorage.setItem(RETURN, '1'); } catch (e) { /* coming back will start at the first step */ }
  link.textContent = 'Opening Stripe';
  setTimeout(() => { link.textContent = 'Pay here'; }, 3000);   // where the payment page opens in another window, this one stays
}
/* Pay here before there is a payment link: point at the note that says how to order meanwhile. */
function notYet() {
  const note = $('#pay-note');
  if (!note) return;
  $('#cfg-body').scrollTop = 0;
  note.classList.remove('nudge'); void note.offsetWidth; note.classList.add('nudge');
  note.focus({ preventScroll: true });
}
async function copyBuild(btn) {
  const label = btn.innerHTML;
  const done = (t) => { btn.textContent = t; setTimeout(() => { btn.innerHTML = label; }, 1800); };
  try { await navigator.clipboard.writeText(buildText()); done('Copied'); }
  catch (e) { const ta = $('#buildtext'); if (ta) { ta.focus(); ta.select(); } done('Select and copy'); }
}

/* ---------- currency ---------- */
/* Show every price again, after the currency changed. */
function repaint() {
  const body = $('#cfg-body'), at = body.scrollTop;
  body.innerHTML = PANELS[STEPS[step].id]();
  syncPanel(); renderSpecs();
  body.scrollTop = at;
  renderSteps();   // on the last step, whether Pay here can be used depends on the currency
  shownTotal = null; showPrice();
}
function switchCurrency() {
  const next = currency() === 'USD' ? 'CAD' : 'USD';
  chooseCurrency(next); setCurrency(next); repaint();
}

/* ---------- the 3D viewer ---------- */
async function startViewer() {
  const stage = $('#stage');
  try {
    const mod = await import('./viewer.js');
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 40)));   // let the loading note paint first
    viewer = mod.createViewer({
      canvas: $('#gl'), stage, labels: $('#labels'), test: TEST, motion: MOTION, dpr: TEST ? +(qs.get('dpr') || 1) : null,
      initial: { ...engineState(), view, cam: STEPS[step].cam },
      onInteract: () => $('#cfg-hint').classList.add('gone'),
      onInfo: (i) => { const first = !specs; specs = i.specs || null; if (first || $('#cfg-specs')) renderSpecs(); }
    });
    stage.classList.add('ready');
    refresh();
  } catch (err) {
    console.error(err);
    stage.classList.add('failed');
  }
}

/* ---------- controls ---------- */
/* Back returns to the page the visitor came from, at the place they left it. The link itself goes to the homepage. */
$('#cfg-back').addEventListener('click', (e) => {
  let fromThisSite = false;
  try { fromThisSite = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (err) { /* treat as a direct visit */ }
  if (fromThisSite && history.length > 1) { e.preventDefault(); history.back(); }
});

document.addEventListener('click', (e) => {
  if (e.target.closest('#cfg-total')) { toggleReceipt(); return; }
  if (!$('#cfg-receipt').hidden && !e.target.closest('#cfg-receipt')) toggleReceipt(false);
  const set = e.target.closest('[data-set]');
  if (set && !set.disabled) { choose(set.dataset.set, set.dataset.val); return; }
  const st = e.target.closest('[data-step]');
  if (st) { goStep(+st.dataset.step); return; }
  const vw = e.target.closest('.cfg-views button');   // not [data-view]: the stage itself carries that attribute
  if (vw) { setView(vw.dataset.view); return; }
  if (e.target.closest('#cfg-prev')) { goStep(step - 1); return; }
  if (e.target.closest('#cfg-pay')) { leaving($('#cfg-pay')); return; }
  if (e.target.closest('#cfg-drawers')) {
    drawersOpen = !drawersOpen;
    e.target.closest('#cfg-drawers').setAttribute('aria-pressed', drawersOpen);
    if (viewer) { viewer.set('open', drawersOpen); refresh(); }
    return;
  }
  const act = e.target.closest('[data-act]');
  if (!act) return;
  if (act.dataset.act === 'next') goStep(step + 1);
  else if (act.dataset.act === 'copy') copyBuild(act);
  else if (act.dataset.act === 'pay') notYet();
  else if (act.dataset.act === 'currency') switchCurrency();
  else if (act.dataset.act === 'reset') { build = validate({}); drawersChosen = false; saveBuild(); pushToViewer(); goStep(0); showPrice(true); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'cfg-explode') { setSeparation(+e.target.value); refresh(); return; }
  const r = e.target.closest('input[data-dim]');
  if (!r) return;
  build[r.dataset.dim] = +r.value; build.size = 'custom';
  build = validate(build);
  saveBuild(); pushToViewer(); syncPanel(); showPrice(); refresh();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#cfg-receipt').hidden) { toggleReceipt(false); $('#cfg-total').focus(); } });
/* Back from the payment page with this page kept as it was: the button reads Pay here again. */
window.addEventListener('pageshow', (e) => { if (!e.persisted) return; try { sessionStorage.removeItem(RETURN); } catch (err) { /* nothing to clear */ } renderSteps(); });

if (TEST && !MOTION) document.documentElement.classList.add('still');   // no motion, so test pictures are repeatable
if (matchMedia('(hover: hover) and (pointer: fine)').matches) $('#cfg-hint').textContent = 'Drag to turn, scroll to zoom';
renderSteps(); renderPanel(); showPrice();
/* Where the host can say which country a visitor is in, that decides, unless they have chosen for themselves. */
currencyByCountry().then((found) => { if (found && found !== currency()) { setCurrency(found); repaint(); } });
startViewer();

if (TEST) window.__site = { choose, goStep, setView, setSeparation, toggleReceipt, switchCurrency, currency, quote: () => quote(build), payment: () => payment(build), get build() { return build; }, get viewer() { return viewer; }, get settled() { return !!viewer || $('#stage').classList.contains('failed'); } };
