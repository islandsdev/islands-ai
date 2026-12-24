// The configurator page. Runs the steps, keeps the price in step with every choice, and drives the 3D viewer.
import { SIZES, WOODS, TOPS, SINKS, SINK_COUNTS, LAYOUTS, FRONTS, BASES, METALS, STEPS, DEFAULT_BUILD } from './catalog.js';
import { quote, optionPrice, sinkCountPrice, sizePrice, money, moneyIn, signed, currency, setCurrency, currencyName } from './pricing.js';
import { validate, fromParams, buildCode, byId, toParams } from './build.js';
import { SITE } from './site.config.js';
import { startCurrency, chooseCurrency, currencyByCountry } from './currency.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const qs = new URLSearchParams(location.search);
const TEST = qs.has('test');
const MOTION = TEST && qs.get('motion') === '1';   // a check can ask for the animations a visitor sees
const STORE = 'halden.build.v1';
const LISTS = { wood: WOODS, top: TOPS, sink: SINKS, layout: LAYOUTS, fronts: FRONTS, base: BASES, metal: METALS };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
let step = 0, view = 'studio', frontsOpen = false;
let viewer = null;

const engineState = () => ({ W: build.W, D: build.D, H: build.H, wood: build.wood, top: build.top, metal: build.metal, sinks: build.sinks, sink: build.sink, layout: build.layout, fronts: build.fronts, base: build.base });
function pushToViewer() { if (!viewer) return; const s = engineState(); for (const k in s) viewer.set(k, s[k]); }
function refresh() { if (TEST && !MOTION && viewer) viewer.test.shot(); }

/* ---------- words for the build that gets sent ---------- */
function buildText() {
  const q = quote(build);
  const said = (l) => [l.value, l.detail].filter(Boolean).join(', ');
  const rows = q.lines.map((l) => `${l.label}: ${said(l)} (${l.base ? money(l.amount) : signed(l.amount).toLowerCase()})`);
  return [`${SITE.product}: my build`, ...rows, `Total: ${moneyIn(q.total)}`, `Build code: ${buildCode(build)}`, `Link: ${location.origin}${location.pathname}?${toParams(build)}`].join('\n');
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
    <div class="tot"><dt>Total, ${currency()}</dt><dd class="amt" id="rcpt-total">${money(q.total)}</dd></div></dl>`;
}
/* The note under a price breakdown, with the switch between Canadian and US dollars. */
const afterHTML = () => `${esc(`Prices are in ${currencyName()}. Delivery and taxes are not included.`)} <button type="button" class="linkbtn" data-act="currency">Show ${currency() === 'USD' ? 'Canadian' : 'US'} dollars</button>`;
function renderReceipt() { $('#cfg-receipt').innerHTML = `<p class="rcpt-title">Your vanity</p>${receiptHTML()}<p class="fine">${afterHTML()}</p>`; }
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
  $('#cfg-total-lab').textContent = `Total ${currency()}`;
  $('#cfg-total-sr').textContent = `Total ${moneyIn(total)}. Show the price breakdown.`;
  if (!$('#cfg-receipt').hidden) renderReceipt();
  if (was === null || total === was) return;
  if (note) showChange(total - was);
  $('#cfg-live').textContent = `Total ${money(total)}`;
}

/* ---------- the steps ---------- */
const swatch = (kind, id) => `<i class="sw" style="background-image:url(assets/sw-${kind}-${esc(id)}.jpg)"></i>`;
function finishGrid(key, list) {
  return `<div class="opts">${list.map((o) => `<button type="button" class="opt" data-set="${key}" data-val="${esc(o.id)}" aria-pressed="false">${swatch(key, o.id)}<span class="t"><b>${esc(o.name)}</b><span class="note">${esc(o.note)}</span><span class="pr" data-pr="${key}:${esc(o.id)}"></span></span></button>`).join('')}</div>`;
}
function segment(key, list) {
  return `<div class="seg">${list.map((o) => `<button type="button" data-set="${key}" data-val="${esc(o.id)}" aria-pressed="false"><b>${esc(o.short || o.name)}</b><span class="pr" data-pr="${key}:${esc(o.id)}"></span></button>`).join('')}</div>`;
}
const sinkWord = (s) => (s.sinks.length > 1 ? 'One or two sinks' : s.sinks[0] === 2 ? 'Two sinks' : 'One sink');
const PANELS = {
  size: () => `<h2>Choose a width</h2><p class="sub">Every size is 34 in to the top of the counter.</p>
    <div class="opts rows">${SIZES.map((s) => `<button type="button" class="opt" data-set="size" data-val="${s.id}" aria-pressed="false"><span class="t"><b>${esc(s.name)}</b><span>${sinkWord(s)} · ${s.inches} × ${Math.round(s.D / 25.4)} × 34 in</span></span><span class="end" data-pr="size:${s.id}"></span></button>`).join('')}</div>`,
  wood: () => `<h2>Choose a finish</h2><p class="sub">For the fronts, the sides and the base. Wood upgrades are priced by width.</p>${finishGrid('wood', WOODS)}`,
  top: () => `<h2>Choose a top</h2><p class="sub">A 30 mm (1¼ in) top with a softly eased edge. Quartz is the easiest to live with.</p>${finishGrid('top', TOPS)}`,
  sink: () => `<h2>Choose the sink</h2><p class="sub">Each sink sits in the middle of its own 24 in bay.</p>
    <div class="opts rows">${SINKS.map((o) => `<button type="button" class="opt" data-set="sink" data-val="${o.id}" aria-pressed="false"><span class="t"><b>${esc(o.name)}</b><span>${esc(o.note)}</span></span><span class="end" data-pr="sink:${o.id}"></span></button>`).join('')}</div>
    <div class="grp"><h3>How many</h3>${segment('sinks', SINK_COUNTS)}<p class="hintline" id="sinks-note"></p></div>`,
  layout: () => `<h2>Choose the layout</h2><p class="sub">Tap a drawer or a door on the model to open it.</p>
    <div class="grp"><h3>Storage</h3>${segment('layout', LAYOUTS)}</div>
    <div class="grp"><h3>Fronts</h3>${segment('fronts', FRONTS)}</div>
    <div class="grp"><h3>Base</h3>${segment('base', BASES)}<p class="hintline" id="base-note"></p></div>`,
  metal: () => `<h2>Choose the hardware</h2><p class="sub">For the pulls and the legs. The faucets shown match it.</p>${finishGrid('metal', METALS)}`,
  summary: () => {
    const text = buildText();
    return `<h2>Your vanity</h2><p class="sub">Check it over, then reserve it.</p>
      ${receiptHTML()}
      <p class="fine after">${afterHTML()}</p>
      <ol class="next">
        <li>Reserve your build. We check the details with you before anything is cut.</li>
        <li>We build it to order in Ontario.</li>
        <li>It is ready in about ${WORDS[SITE.leadWeeks] || SITE.leadWeeks} weeks, delivered and ready to fit.</li>
      </ol>
      <label class="fine" for="buildtext">Your build, to keep or send</label>
      <textarea id="buildtext" readonly spellcheck="false">${esc(text)}</textarea>
      <div class="send"><button type="button" class="btn ghost" data-act="copy">${icon('copy')}Copy my build</button></div>
      <button type="button" class="reset" data-act="reset">Start again from the base model</button>`;
  }
};

function renderSteps() {
  $('#cfg-steps').innerHTML = STEPS.map((s, i) => `<button type="button" data-step="${i}"${i === step ? ' aria-current="step"' : ''}>${esc(s.name)}</button>`).join('');
  const cur = $('#cfg-steps [aria-current]');
  if (cur && cur.scrollIntoView && !TEST) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
  const last = step === STEPS.length - 1, next = $('#cfg-next');
  $('#cfg-prev').disabled = step === 0;
  next.textContent = last ? 'Reserve this build' : `Next: ${STEPS[step + 1].name}`;
  next.dataset.act = last ? 'reserve' : 'next';
}
function renderPanel() {
  $('#cfg-body').innerHTML = PANELS[STEPS[step].id]();
  $('#cfg-body').scrollTop = 0;
  syncPanel();
}
/* Mark what is chosen and bring the prices on the options up to date. */
function syncPanel() {
  const size = byId(SIZES, build.size);
  $$('#cfg-body [data-set]').forEach((b) => {
    const k = b.dataset.set;
    b.setAttribute('aria-pressed', String(build[k]) === b.dataset.val);
    if (k === 'sinks') b.disabled = !size.sinks.includes(+b.dataset.val);
  });
  $$('#cfg-body [data-pr]').forEach((el) => {
    const [k, id] = el.dataset.pr.split(':');
    let amt;
    if (k === 'size') { amt = sizePrice({ size: id }); el.textContent = money(amt); el.dataset.amt = amt; return; }
    if (k === 'sinks') {
      const n = +id;
      if (!size.sinks.includes(n)) { el.textContent = n === 2 ? 'From 48 in' : 'Not at 72 in'; el.dataset.amt = 0; return; }
      amt = sinkCountPrice(build, n);
    } else if (k === 'sink') amt = optionPrice(byId(SINKS, id), build);
    else amt = optionPrice(byId(LISTS[k], id), build);
    el.textContent = signed(amt) + (k === 'sink' && amt && build.sinks === 2 ? ' for two' : '');
    el.dataset.amt = amt;
  });
  const sn = $('#sinks-note');
  if (sn) sn.textContent = size.sinks.length > 1 ? `At ${size.name}, a second sink adds ${money(sinkCountPrice(build, 2))}.` : size.sinks[0] === 2 ? 'At 72 in, two sinks come as standard.' : 'Two sinks start at 48 in.';
  const bn = $('#base-note');
  if (bn) bn.textContent = build.base === 'floating' ? 'Hung on a steel wall cleat, 12 in off the floor. Counter height stays 34 in.' : build.base === 'legs' ? 'Square legs in your hardware finish, with levelling feet.' : 'A recessed plinth, set back so your toes clear the doors.';
}

function choose(key, val) {
  if (key === 'size') { build.size = val; build.sinks = byId(SIZES, val).sinks[0]; }
  else if (key === 'sinks') build.sinks = +val;
  else build[key] = val;
  build = validate(build);
  saveBuild(); pushToViewer(); syncPanel(); showPrice(true); refresh();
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
    // the piece comes apart whole: fronts shut, and fully separated each time the view is opened
    frontsOpen = false; $('#cfg-drawers').setAttribute('aria-pressed', 'false'); $('#cfg-drawers').textContent = 'Open all';
    if (viewer) viewer.set('open', false);
    setSeparation(100);
  }
  if (viewer) { viewer.set('view', v); if (!ownFraming(v)) viewer.flyTo(STEPS[step].cam, 900); }
  $('#stage').dataset.view = v;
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
async function copyBuild(btn) {
  const label = btn.innerHTML;
  const done = (t) => { btn.textContent = t; setTimeout(() => { btn.innerHTML = label; }, 1800); };
  try { await navigator.clipboard.writeText(buildText()); done('Copied'); }
  catch (e) { const ta = $('#buildtext'); if (ta) { ta.focus(); ta.select(); } done('Select and copy'); }
}

/* ---------- reserve: a demo, so it explains itself instead of taking payment ---------- */
function openReserve() {
  const dlg = $('#reserve'), q = quote(build);
  $('#reserve-total').textContent = moneyIn(q.total);
  $('#reserve-code').textContent = buildCode(build);
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
}

/* ---------- currency ---------- */
/* Show every price again, after the currency changed. */
function repaint() {
  const body = $('#cfg-body'), at = body.scrollTop;
  body.innerHTML = PANELS[STEPS[step].id]();
  syncPanel();
  body.scrollTop = at;
  renderSteps();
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
      onInteract: () => $('#cfg-hint').classList.add('gone')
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
  if (e.target.closest('#reserve')) {
    const act = e.target.closest('[data-act]');
    if (act && act.dataset.act === 'copy') copyBuild(act);
    else if (act && act.dataset.act === 'close') $('#reserve').close();
    else if (e.target.id === 'reserve') $('#reserve').close();   // a tap on the backdrop
    return;
  }
  if (e.target.closest('#cfg-total')) { toggleReceipt(); return; }
  if (!$('#cfg-receipt').hidden && !e.target.closest('#cfg-receipt')) toggleReceipt(false);
  const set = e.target.closest('[data-set]');
  if (set && !set.disabled) { choose(set.dataset.set, set.dataset.val); return; }
  const st = e.target.closest('[data-step]');
  if (st) { goStep(+st.dataset.step); return; }
  const vw = e.target.closest('.cfg-views button');   // not [data-view]: the stage itself carries that attribute
  if (vw) { setView(vw.dataset.view); return; }
  if (e.target.closest('#cfg-prev')) { goStep(step - 1); return; }
  if (e.target.closest('#cfg-drawers')) {
    frontsOpen = !frontsOpen;
    const b = e.target.closest('#cfg-drawers');
    b.setAttribute('aria-pressed', frontsOpen); b.textContent = frontsOpen ? 'Close all' : 'Open all';
    if (viewer) { viewer.set('open', frontsOpen); refresh(); }
    return;
  }
  const act = e.target.closest('[data-act]');
  if (!act) return;
  if (act.dataset.act === 'next') goStep(step + 1);
  else if (act.dataset.act === 'copy') copyBuild(act);
  else if (act.dataset.act === 'reserve') openReserve();
  else if (act.dataset.act === 'currency') switchCurrency();
  else if (act.dataset.act === 'reset') { build = validate({}); saveBuild(); pushToViewer(); goStep(0); showPrice(true); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'cfg-explode') { setSeparation(+e.target.value); refresh(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#cfg-receipt').hidden) { toggleReceipt(false); $('#cfg-total').focus(); } });

if (TEST && !MOTION) document.documentElement.classList.add('still');   // no motion, so test pictures are repeatable
if (matchMedia('(hover: hover) and (pointer: fine)').matches) $('#cfg-hint').textContent = 'Drag to turn, scroll to zoom, click a drawer';
renderSteps(); renderPanel(); showPrice();
/* Where the host can say which country a visitor is in, that decides, unless they have chosen for themselves. */
currencyByCountry().then((found) => { if (found && found !== currency()) { setCurrency(found); repaint(); } });
startViewer();

if (TEST) window.__site = { choose, goStep, setView, setSeparation, toggleReceipt, switchCurrency, openReserve, currency, buildText, quote: () => quote(build), get build() { return build; }, get step() { return step; }, get viewer() { return viewer; }, get settled() { return !!viewer || $('#stage').classList.contains('failed'); } };
