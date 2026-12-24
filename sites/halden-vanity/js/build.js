// A "build" is one configured vanity. This module checks a build against the catalog, and reads and
// writes it as link parameters, so any page can link straight to a build in the configurator:
//   configure.html?size=48&wood=walnut&top=nero&sink=vessel
// A build code opens the same way:
//   configure.html?code=HAL-48-WN-NM-V1-AD-S-L-MB
import { SIZES, WOODS, TOPS, SINKS, SINK_COUNTS, LAYOUTS, FRONTS, BASES, METALS, DEFAULT_BUILD } from './catalog.js';

export const byId = (list, id) => list.find((x) => String(x.id) === String(id));

const LISTS = { wood: WOODS, top: TOPS, sink: SINKS, layout: LAYOUTS, fronts: FRONTS, base: BASES, metal: METALS };

/* Return a complete, valid build from whatever is passed in. Anything unknown falls back to the default.
   The sink count follows the width: one up to 36 in, one or two at 48 and 60 in, two at 72 in. */
export function validate(b) {
  const out = { ...DEFAULT_BUILD, ...b };
  let size = byId(SIZES, out.size);
  if (!size) { size = byId(SIZES, DEFAULT_BUILD.size); out.size = size.id; }
  out.W = size.W; out.D = size.D; out.H = size.H;
  for (const k in LISTS) if (!byId(LISTS[k], out[k])) out[k] = DEFAULT_BUILD[k];
  out.sinks = +out.sinks;
  if (!size.sinks.includes(out.sinks)) out.sinks = size.sinks[0];
  return out;
}

const KEYS = ['size', 'wood', 'top', 'sink', 'sinks', 'layout', 'fronts', 'base', 'metal'];

/* The choices named in a link's parameters, or null when it names none. */
export function fromParams(search) {
  const p = new URLSearchParams(search), b = {};
  if (p.has('code')) { const named = fromCode(p.get('code')); if (named) return named; }
  for (const k of KEYS) if (p.has(k)) b[k] = p.get(k);
  if (!Object.keys(b).length) return null;
  const size = byId(SIZES, b.size);
  if (size && !('sinks' in b)) b.sinks = size.sinks[0];
  return b;
}

/* The link parameters for a build, leaving out anything that matches the default. */
export function toParams(build) {
  const p = new URLSearchParams();
  for (const k of KEYS) {
    if (k !== 'size' && k !== 'sinks' && String(build[k]) === String(DEFAULT_BUILD[k])) continue;
    p.set(k, build[k]);
  }
  return p.toString();
}

/* A short code naming a build: HAL-48-WN-NM-V1-AD-S-L-MB
   size, finish, top, sink type and count, layout, fronts, base, hardware. */
export function buildCode(b) {
  return ['HAL', b.size, byId(WOODS, b.wood).code, byId(TOPS, b.top).code, byId(SINKS, b.sink).code + byId(SINK_COUNTS, b.sinks).code,
    byId(LAYOUTS, b.layout).code, byId(FRONTS, b.fronts).code, byId(BASES, b.base).code, byId(METALS, b.metal).code].join('-');
}

/* The build a code names, or null when it is not one. The reverse of buildCode. */
export function fromCode(code) {
  const parts = String(code || '').trim().toUpperCase().split('_')[0].split('-');
  if (parts.length !== 9 || parts[0] !== 'HAL') return null;
  const named = (list, c) => list.find((x) => x.code === c);
  const size = byId(SIZES, parts[1]);
  const sinkPart = /^([A-Z])(\d)$/.exec(parts[4]);
  if (!size || !sinkPart) return null;
  const found = {
    wood: named(WOODS, parts[2]), top: named(TOPS, parts[3]), sink: named(SINKS, sinkPart[1]), sinks: named(SINK_COUNTS, sinkPart[2]),
    layout: named(LAYOUTS, parts[5]), fronts: named(FRONTS, parts[6]), base: named(BASES, parts[7]), metal: named(METALS, parts[8])
  };
  if (Object.values(found).some((v) => !v)) return null;
  const out = { size: size.id };
  for (const k in found) out[k] = found[k].id;
  return out;
}
