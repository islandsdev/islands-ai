// A "build" is one configured Salon. This module checks a build against the catalog, and reads and
// writes it as link parameters, so any page can link straight to a build in the configurator:
//   configure.html?size=standard&wood=walnut&stone=taj&metal=bronze&drawers=3
// A build code opens the same way, which is how the workshop looks up what a payment was for:
//   configure.html?code=SAL-128-WAL-TAJ-BRZ-3D-1S-C
import { MODELS, FRAMES, OAK_TOP, SIZES, RANGE, WOODS, STONES, METALS, DRAWERS, NICHES, BASES, DEFAULT_BUILD } from './catalog.js';

export const byId = (list, id) => list.find((x) => String(x.id) === String(id));

/* The worktops a model can have: every stone, plus solid oak on the straight models. */
export const topsFor = (model) => (model === 'curved' ? STONES : [...STONES, OAK_TOP]);
/* The metal list a model chooses from: the brass family for the cabinets, the frame finishes for the Open. */
export const metalsFor = (model) => (model === 'open' ? FRAMES : METALS);

/* Return a complete, valid build from whatever is passed in. Anything unknown falls back to the default. */
export function validate(b) {
  const out = { ...DEFAULT_BUILD, ...b };
  const preset = byId(SIZES, out.size);
  if (preset) { out.W = preset.W; out.D = preset.D; out.H = preset.H; }
  else {
    out.size = 'custom';
    for (const k of ['W', 'D', 'H']) {
      const [lo, hi, st] = RANGE[k];
      const v = Math.round((+out[k] || lo) / st) * st;
      out[k] = Math.min(hi, Math.max(lo, v));
    }
  }
  if (!byId(MODELS, out.model)) out.model = DEFAULT_BUILD.model;
  if (!byId(FRAMES, out.frame)) out.frame = DEFAULT_BUILD.frame;
  if (!byId(WOODS, out.wood)) out.wood = DEFAULT_BUILD.wood;
  if (!byId(topsFor(out.model), out.stone)) out.stone = DEFAULT_BUILD.stone;
  if (out.model === 'open') { out.casters = 'exposed'; out.niche = 'one'; }   // the Open stands on casters and has open shelves, not a niche
  if (!byId(METALS, out.metal)) out.metal = DEFAULT_BUILD.metal;
  if (!byId(NICHES, out.niche)) out.niche = DEFAULT_BUILD.niche;
  if (!byId(BASES, out.casters)) out.casters = DEFAULT_BUILD.casters;
  out.drawers = +out.drawers;
  const dr = byId(DRAWERS, out.drawers);
  if (!dr) out.drawers = DEFAULT_BUILD.drawers;
  else if (dr.minW && out.W < dr.minW) out.drawers = 3;
  return out;
}

const KEYS = ['model', 'size', 'W', 'D', 'H', 'wood', 'stone', 'metal', 'frame', 'drawers', 'niche', 'casters'];

/* The choices named in a link's parameters, or null when it names none. A named size brings its own
   number of drawers unless the link says otherwise. */
export function fromParams(search) {
  const p = new URLSearchParams(search), b = {};
  if (p.has('code')) { const named = fromCode(p.get('code')); if (named) return named; }
  for (const k of KEYS) if (p.has(k)) b[k] = p.get(k);
  if (!Object.keys(b).length) return null;
  const preset = byId(SIZES, b.size);
  if (preset && !('drawers' in b)) b.drawers = preset.drawers;
  return b;
}

/* The link parameters for a build, leaving out anything that matches the default. */
export function toParams(build) {
  const p = new URLSearchParams();
  const custom = build.size === 'custom';
  for (const k of KEYS) {
    if (!custom && (k === 'W' || k === 'D' || k === 'H')) continue;
    if (k !== 'size' && k !== 'drawers' && String(build[k]) === String(DEFAULT_BUILD[k])) continue;
    p.set(k, build[k]);
  }
  return p.toString();
}

/* A short code naming a build, for the message a customer sends: SAL-128-WAL-TAJ-BRZ-3D-1S-C.
   The first part names the model (SAL curved, SLL linear, SLO open); on the Open the metal part is the frame finish. */
export function buildCode(build) {
  const size = build.size === 'custom' ? `M${build.W}x${build.D}x${build.H}` : String(build.W / 10);
  const metal = build.model === 'open' ? byId(FRAMES, build.frame) : byId(METALS, build.metal);
  return [byId(MODELS, build.model).code, size, byId(WOODS, build.wood).code, byId(topsFor(build.model), build.stone).code, metal.code,
    byId(DRAWERS, build.drawers).code, byId(NICHES, build.niche).code, byId(BASES, build.casters).code].join('-');
}

/* The build a code names, or null when it is not one. The reverse of buildCode. A payment reference adds
   the amount after an underscore (SAL-128-WAL-TAJ-BRZ-3D-1S-C_4122CAD); that part is ignored here. */
export function fromCode(code) {
  const parts = String(code || '').trim().toUpperCase().split('_')[0].split('-');
  const named = (list, c) => list.find((x) => x.code === c);
  const model = named(MODELS, parts[0]);
  if (parts.length !== 8 || !model) return null;
  const open = model.id === 'open';
  const wood = named(WOODS, parts[2]), stone = named(topsFor(model.id), parts[3]), metal = named(open ? FRAMES : METALS, parts[4]);
  const drawers = named(DRAWERS, parts[5]), niche = named(NICHES, parts[6]), base = named(BASES, parts[7]);
  if (!wood || !stone || !metal || !drawers || !niche || !base) return null;
  const rest = { model: model.id, wood: wood.id, stone: stone.id, [open ? 'frame' : 'metal']: metal.id, drawers: drawers.id, niche: niche.id, casters: base.id };
  const measured = /^M(\d+)X(\d+)X(\d+)$/.exec(parts[1]);
  if (measured) return { size: 'custom', W: +measured[1], D: +measured[2], H: +measured[3], ...rest };
  const preset = SIZES.find((s) => String(s.W / 10) === parts[1]);
  return preset ? { size: preset.id, ...rest } : null;
}
