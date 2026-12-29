// The Salon: parametric model of the mobile coffee and tea console.
// Every part is built from the same few datums, so width, height, depth and layout can change live.
import * as THREE from 'three';
import { rrPath, sweep, capFan, reedGeometry, rbox, box, cyl, lathe, tube, mk, mulberry } from './geom.js';

const chamferRect = (oi, oo, y0, y1, c) => [[oi, y0], [oo - c, y0], [oo, y0 + c], [oo, y1 - c], [oo - c, y1], [oi, y1]];
const shared = (g) => { g.userData.shared = true; return g; };

let CASTER = null;
function casterProto(M) {
  if (CASTER) return CASTER;
  const g = new THREE.Group();
  mk(shared(cyl(0.026, 0.004, 28)), M.metal, g, { p: [0, -0.002, 0] });
  mk(shared(lathe([[0, -0.026], [0.0125, -0.026], [0.018, -0.015], [0.018, -0.004], [0, -0.004]], 24)), M.metal, g);
  const s = new THREE.Shape();
  s.moveTo(-0.014, -0.020); s.lineTo(0.012, -0.020);
  s.quadraticCurveTo(0.036, -0.030, 0.034, -0.057);
  s.absarc(0.020, -0.057, 0.014, 0, -Math.PI, true);
  s.quadraticCurveTo(0.000, -0.040, -0.014, -0.020);
  const body = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2, curveSegments: 14 });
  body.translate(0, 0, -0.006); body.rotateY(Math.PI / 2);
  mk(shared(body), M.metal, g);
  const tire = shared(lathe([[0.0292, -0.0066], [0.0322, -0.0066], [0.0345, -0.0044], [0.035, 0], [0.0345, 0.0044], [0.0322, 0.0066], [0.0292, 0.0066]], 40));
  tire.rotateZ(Math.PI / 2);
  const hub = shared(lathe([[0, -0.0074], [0.0225, -0.0074], [0.0285, -0.0068], [0.0296, -0.006], [0.0296, 0.006], [0.0285, 0.0068], [0.0225, 0.0074], [0, 0.0074]], 40));
  hub.rotateZ(Math.PI / 2);
  const capR = shared(lathe([[0, 0], [0.0095, 0], [0.008, 0.002], [0, 0.0026]], 20)); capR.rotateZ(-Math.PI / 2);
  const capL = shared(lathe([[0, 0], [0.0095, 0], [0.008, 0.002], [0, 0.0026]], 20)); capL.rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) {
    mk(tire, M.rubber, g, { p: [sx * 0.0142, -0.057, -0.020] });
    mk(hub, M.metal, g, { p: [sx * 0.0142, -0.057, -0.020] });
    mk(sx > 0 ? capR : capL, M.metal, g, { p: [sx * 0.0214, -0.057, -0.020] });
  }
  mk(shared(rbox(0.016, 0.003, 0.022, 0.001, { seg: 1 })), M.metal, g, { p: [0, -0.025, 0.017], r: [0.45, 0, 0] });
  CASTER = g;
  return g;
}

let KIT = null;
function kit() {
  if (KIT) return KIT;
  const rosette = shared(lathe([[0, 0], [0.012, 0], [0.012, 0.003], [0.0085, 0.0062], [0, 0.0062]], 24)); rosette.rotateZ(-Math.PI / 2);
  const dome = shared(new THREE.SphereGeometry(0.012, 22, 12)); dome.scale(1, 1, 0.42);
  KIT = {
    collar: shared(lathe([[0, 0], [0.0092, 0], [0.0092, 0.003], [0.0056, 0.006], [0.0042, 0.011], [0, 0.011]], 20)),
    ball: shared(new THREE.SphereGeometry(0.0088, 22, 16)),
    rosette, dome,
    stitch: shared(rbox(0.0013, 0.0013, 0.0056, 0.0005, { seg: 1 }))
  };
  return KIT;
}

function pull(g, fw, M) {
  const L = Math.min(0.15, fw * 0.36), z = 0.024, r = 0.0045;
  mk(cyl(r, L - 0.016, 18, { axis: 'x' }), M.knurl, g, { p: [0, 0, z] });
  for (const sx of [-1, 1]) {
    mk(cyl(r + 0.0007, 0.008, 18, { axis: 'x' }), M.metal, g, { p: [sx * (L / 2 - 0.004), 0, z] });
    mk(cyl(0.003, z, 12, { axis: 'z' }), M.metal, g, { p: [sx * (L / 2 - 0.03), 0, z / 2] });
    mk(cyl(0.0058, 0.002, 18, { axis: 'z' }), M.metal, g, { p: [sx * (L / 2 - 0.03), 0, 0.001] });
  }
}

function fillDrawer(g, kind, w, h, d, yFloor, z0, M) {
  const t = 0.005, dh = h * 0.58, zc = z0 - d / 2;
  const div = (bw, bd, x, z) => mk(box(bw, dh, bd, { grain: bw > bd ? 'x' : 'z' }), M.oak, g, { p: [x, yFloor + dh / 2, z], cast: false });
  if (kind === 0) {
    // tea: lidded canisters in a grid
    const cols = Math.max(2, Math.round(w / 0.1)), cw = w / cols, rd = d / 2;
    div(w, t, 0, zc);
    for (let c = 1; c < cols; c++) div(t, d, -w / 2 + c * cw, zc);
    const r = Math.min(cw, rd) * 0.36, th = Math.min(dh * 1.2, h - 0.03);
    const body = cyl(r, th * 0.78, 24), lid = cyl(r * 1.03, th * 0.2, 24);
    for (let c = 0; c < cols; c++) for (let q = 0; q < 2; q++) {
      if ((c * 3 + q * 5) % 7 === 0) continue;
      const x = -w / 2 + (c + 0.5) * cw, z = z0 - (q + 0.5) * rd;
      mk(body, M.black, g, { p: [x, yFloor + th * 0.39, z], cast: false });
      mk(lid, M.metal, g, { p: [x, yFloor + th * 0.88, z], cast: false });
    }
  } else if (kind === 1) {
    // coffee: capsules in channels
    const n = Math.max(3, Math.round(w / 0.052)), cw = w / n;
    for (let c = 1; c < n; c++) div(t, d, -w / 2 + c * cw, zc);
    const dome = lathe([[0, 0], [0.0165, 0], [0.0185, 0.004], [0.015, 0.02], [0.009, 0.027], [0, 0.028]], 18);
    const rows = Math.floor((d - 0.02) / 0.041);
    const mats = [M.metal, M.black];
    for (let k = 0; k < 2; k++) {
      const list = [];
      for (let c = 0; c < n; c++) if (c % 2 === k) for (let q = 0; q < rows; q++) list.push([-w / 2 + (c + 0.5) * cw, z0 - 0.03 - q * 0.041]);
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(dome, mats[k], list.length), m4 = new THREE.Matrix4();
      list.forEach((p, i) => { m4.makeTranslation(p[0], yFloor, p[1]); im.setMatrixAt(i, m4); });
      im.userData.noEdge = true; im.receiveShadow = true;
      g.add(im);
    }
  } else {
    // service: rolled linen and leather coasters
    const xs = -w / 2 + w * 0.56;
    div(t, d, xs, zc);
    const lw = w * 0.56 - 0.02, roll = cyl(0.021, lw, 20, { axis: 'x' });
    const k = Math.max(2, Math.floor((d - 0.02) / 0.05));
    for (let i = 0; i < Math.min(k, 5); i++) mk(roll, M.linen, g, { p: [-w / 2 + w * 0.28, yFloor + 0.021, z0 - 0.035 - i * 0.05], cast: false });
    const rw = w * 0.44, cr = Math.min(0.046, rw * 0.4), coaster = cyl(cr, 0.004, 28);
    for (let sidx = 0; sidx < 2; sidx++) {
      const z = z0 - d * (0.28 + sidx * 0.44);
      if (sidx === 1 && d < 0.26) break;
      for (let i = 0; i < 5; i++) mk(coaster, M.leather, g, { p: [xs + rw / 2, yFloor + 0.002 + i * 0.0042, z], cast: false });
    }
  }
}

const inch = (m) => (m / 0.0254).toFixed(1);

export function buildSalon(p, M) {
  if (p.model === 'open') return buildOpen(p, M);
  const W = p.W, D = p.D, H = p.H;
  const linear = p.model === 'linear';   // The Salon Linear: square corners (a 6 mm eased arris), reeded front and back, flat oak ends
  const R = linear ? 0.006 : Math.min(0.11, D / 2 - 0.1);
  const exposed = p.casters === 'exposed';
  const root = new THREE.Group(); root.name = 'The Salon';
  const parts = {};
  // A part is one piece of the exploded view. explode: how far it travels when the piece comes apart.
  // label, anchor, side: its name there, the point the name is tied to, and the side the name starts on.
  // more.short: a shorter name for a narrow stage. more.minor: left out on a narrow stage.
  // more.also: other points the name may be tied to when the first is out of sight, each [key of the part
  // it is on (null: this one), point, the way that face looks (optional)]. The viewer takes the first one the
  // eye can reach. more.facing: the way the first point's face looks; a point with one is only used from in front.
  const part = (key, label, explode, anchor, side = 'r', more = {}) => {
    const g = new THREE.Group(); g.name = key;
    g.userData = { explode: new THREE.Vector3(explode[0], explode[1], explode[2]), label, short: more.short || null, minor: !!more.minor,
      anchor: anchor ? new THREE.Vector3(anchor[0], anchor[1], anchor[2]) : null, side,
      facing: more.facing ? new THREE.Vector3(more.facing[0], more.facing[1], more.facing[2]) : null,
      also: (more.also || []).map(([k, v, n]) => ({ key: k, at: new THREE.Vector3(v[0], v[1], v[2]), n: n ? new THREE.Vector3(n[0], n[1], n[2]) : null })) };
    root.add(g); parts[key] = g; return g;
  };

  // vertical datums
  const yCast = 0.092, yBase1 = 0.126, yBase0 = exposed ? yCast : 0.014;
  const yStone0 = H - 0.020, yRev0 = yStone0 - 0.006, yBand1 = yRev0, yBand0 = yBand1 - 0.142, yInlay0 = yBand0 - 0.008;
  const yLow0 = yBase1, yLow1 = yInlay0;
  const path = rrPath(W, D, R), P = path.P, a = path.a;
  const loop = path.samples(0, P);

  // reed layout: an even count so a valley sits on the centre line, front and back
  let n = Math.round(P / 0.018); if (n % 2) n++;
  const pitch = P / n, rr = pitch * 0.5 * 0.94;
  const hasNiche = p.niche !== 'closed';
  const nk = hasNiche ? Math.max(8, 2 * Math.round(W * 0.36 / pitch / 2)) : 0;
  const nicheHalf = nk * pitch / 2;
  const yN0 = yLow0 + 0.066, yN1 = yLow1 - 0.004;
  const rand = mulberry(2027);
  const grp = { front: [], right: [], back: [], left: [] };
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * pitch, s = t <= P / 2 ? t : t - P, as = Math.abs(s);
    const item = { t, y0: yLow0, y1: yLow1 };
    if (as < nicheHalf) { item.y1 = yN0 - 0.004; item.cap = true; }
    grp[as <= a ? 'front' : (as >= P / 2 - a ? 'back' : (s > 0 ? 'right' : 'left'))].push(item);
  }
  const yMid = (yLow0 + yLow1) / 2, yc = (yBand0 + yBand1) / 2;

  // --- casters ---
  const casters = part('casters', exposed ? 'Locking casters' : null, [0, 0, 0], [-(W / 2 - 0.082), 0.05, D / 2 - 0.076], 'l',
    { short: 'Casters', also: [[null, [W / 2 - 0.082, 0.05, D / 2 - 0.076]], [null, [W / 2 - 0.082, 0.05, -(D / 2 - 0.076)]], [null, [-(W / 2 - 0.082), 0.05, -(D / 2 - 0.076)]]] });
  if (exposed) {
    const proto = casterProto(M);
    const cx = W / 2 - 0.082, cz = D / 2 - 0.076;
    [[cx, cz, 0.5], [-cx, cz, -0.35], [cx, -cz, 2.6], [-cx, -cz, 3.5]].forEach(([x, z, ang]) => {
      const c = proto.clone(); c.position.set(x, yCast, z); c.rotation.y = ang; casters.add(c);
    });
  }

  // --- plinth frame ---
  const base = part('base', 'Plinth', [0, 0.10, 0], [W / 2, (yBase0 + yBase1) / 2, D / 2 - R], 'r',
    { also: [[null, [-W / 2, (yBase0 + yBase1) / 2, D / 2 - R]], [null, [-W / 2, (yBase0 + yBase1) / 2, -(D / 2 - R)]], [null, [W / 2, (yBase0 + yBase1) / 2, -(D / 2 - R)]]] });
  const oB = exposed ? 0.0015 : -0.032;
  mk(sweep(loop, chamferRect(oB - 0.03, oB, yBase0, yBase1, 0.0012), { closed: true }), M.metal, base);
  mk(capFan(loop, oB - 0.004, yBase0 + 0.0008, false), M.metalDark, base);
  if (!exposed) mk(capFan(loop, -rr - 0.002, yBase1 - 0.0008, false), M.metalDark, base);

  // --- lower carcass ---
  const core = part('core', 'Lower carcass', [0, 0.26, 0], [W / 2 - 0.07, yLow1 - 0.002, 0], 'r', { minor: true, also: [[null, [-(W / 2 - 0.07), yLow1 - 0.002, 0]]] });
  const oCore = -rr - 0.0006;
  mk(sweep(path.samples(nicheHalf, P - nicheHalf), [[oCore, yLow0], [oCore, yLow1]], { vMode: 'y' }), M.woodDark, core);
  if (hasNiche) mk(box(2 * nicheHalf, yN0 - yLow0, 0.004, { grain: 'x' }), M.woodDark, core, { p: [0, (yLow0 + yN0) / 2, D / 2 + oCore - 0.002] });
  mk(capFan(loop, oCore, yLow1 - 0.0005, true), M.woodDark, core, { cast: false });

  // --- reeded tambour ---
  const skins = {
    front: part('reedsFront', 'Reeded staves', [0, 0.26, 0.34], [a * 0.86, yMid + 0.1, D / 2], 'r',
      { facing: [0, 0, 1], also: [['reedsRight', [W / 2, yMid + 0.1, 0], [1, 0, 0]], ['reedsLeft', [-W / 2, yMid + 0.1, 0], [-1, 0, 0]], ['reedsBack', [-a * 0.86, yMid + 0.1, -D / 2], [0, 0, -1]]] }),
    right: part('reedsRight', linear ? 'Flat oak ends' : null, [0.36, 0.26, 0], linear ? [W / 2, yMid - 0.08, 0] : null, 'r', { short: 'Oak ends', minor: true }),
    back: part('reedsBack', null, [0, 0.26, -0.34]),
    left: part('reedsLeft', null, [-0.36, 0.26, 0])
  };
  for (const k of ['front', 'right', 'back', 'left']) {
    if (linear && (k === 'right' || k === 'left')) continue;
    mk(reedGeometry(path, grp[k], rr, rand), M.reed, skins[k]);
  }
  // The Linear's ends are flat oak panels, flush with the corners
  if (linear) for (const [k, sx] of [['right', 1], ['left', -1]]) {
    mk(box(0.018, yLow1 - yLow0, D - 0.002, { grain: 'y', uOff: sx * 0.37 }), M.wood, skins[k], { p: [sx * (W / 2 - 0.009), (yLow0 + yLow1) / 2, 0] });
  }
  // each tambour panel carries its own dark backing, which also reads as the shadow between staves
  const oBack = -rr + 0.0004;
  const backing = (t0, t1, y1, parent) => mk(sweep(path.samples(t0, t1), [[oBack, yLow0], [oBack, y1]]), M.tambourBack, parent, { noEdge: true });
  backing(nicheHalf, a, yLow1, skins.front); backing(-a, -nicheHalf, yLow1, skins.front);
  if (hasNiche) backing(-nicheHalf, nicheHalf, yN0 - 0.004, skins.front);
  if (!linear) { backing(a, P / 2 - a, yLow1, skins.right); backing(P / 2 + a, P - a, yLow1, skins.left); }
  backing(P / 2 - a, P / 2 + a, yLow1, skins.back);

  // --- display niche ---
  const info = { niche: null, lights: [] };
  let gaps = [];   // clear heights inside the niche, [from, to] in metres, for the drawing view
  if (hasNiche) {
    // Apart, the niche is seen through the opening in the front staves, which stand in front of it. Its name is
    // tied half way up a side wall, well clear of the opening's edge, or failing both walls to the middle.
    const niche = part('niche', `${p.led ? 'Lit niche' : 'Display niche'}, ${inch(yN1 - yN0)} in tall`, [0, 0.26, 0.17], [-nicheHalf, (yN0 + yN1) / 2, D / 2], 'l',
      { short: 'Niche', also: [[null, [nicheHalf, (yN0 + yN1) / 2, D / 2]], [null, [0, (yN0 + yN1) / 2, D / 2]]] });
    const zf = D / 2 - 0.0008, zb = -D / 2 + 0.075, dz = zf - zb, t = 0.004, w = 2 * nicheHalf, h = yN1 - yN0;
    const zc = (zf + zb) / 2, ycN = (yN0 + yN1) / 2;
    mk(box(w, t, dz, { grain: 'x' }), M.liner, niche, { p: [0, yN0 - t / 2, zc] });
    mk(box(w, t, dz, { grain: 'x' }), M.liner, niche, { p: [0, yN1 + t / 2, zc] });
    for (const sx of [-1, 1]) mk(box(t, h, dz, { grain: 'y' }), M.liner, niche, { p: [sx * (nicheHalf - t / 2), ycN, zc] });
    mk(box(w - 2 * t, h, t, { grain: 'y' }), M.liner, niche, { p: [0, ycN, zb + t / 2] });
    const fr = p.niche === 'two' ? [0.345, 0.675] : [0.555];
    const shelves = fr.map(f => yN0 + h * f);
    for (const y of shelves) mk(rbox(w - 2 * t - 0.001, 0.006, dz - 0.028, 0.001, { grain: 'x', seg: 1 }), M.metal, niche, { p: [0, y - 0.003, zc - 0.012] });
    const leds = [yN1, ...shelves.map(y => y - 0.006)];
    if (p.led) for (const y of leds) mk(box(w - 0.05, 0.003, 0.008), M.led, niche, { p: [0, y - 0.0016, zf - 0.022], cast: false, recv: false, noEdge: true });
    const levels = [yN0, ...shelves, yN1];
    gaps = levels.slice(1).map((y, i) => [levels[i], y - (i < shelves.length ? 0.006 : 0)]);
    info.niche = { x0: -nicheHalf + t, x1: nicheHalf - t, z0: zb + t, z1: zf, levels, group: niche };
    info.lights = [[0, yN1 - 0.035, zf - 0.08], [0, shelves[0] - 0.04, zf - 0.08]];
  }

  // --- inlay ---
  // Apart, the drawers hang in front of the inlay and above it: its front edge is what shows from the most views.
  const inlay = part('inlay', 'Metal inlay', [0, 0.42, 0], [-a * 0.8, yInlay0 + 0.004, D / 2], 'l',
    { short: 'Inlay', also: [[null, [a * 0.8, yInlay0 + 0.004, D / 2]], [null, [-W / 2, yInlay0 + 0.004, 0]], [null, [W / 2, yInlay0 + 0.004, 0]], [null, [0, yInlay0 + 0.004, -D / 2]]] });
  mk(sweep(loop, chamferRect(-0.014, 0.0016, yInlay0, yBand0, 0.0008), { closed: true }), M.metal, inlay);

  // --- upper carcass ---
  // tied to its top edge, which clears the drawers standing in front of it
  const band = part('band', 'Upper carcass', [0, 0.58, 0], [-W / 2, yBand1 - 0.004, 0], 'l', { minor: true, also: [[null, [W / 2, yBand1 - 0.004, 0]], [null, [0, yBand1 - 0.004, -D / 2]]] });
  mk(sweep(path.samples(a, P - a), chamferRect(-0.022, 0, yBand0, yBand1, 0.0012), { closed: true, caps: true, vMode: 'y' }), M.wood, band);
  const cavD = D - 0.07, cavH = yBand1 - yBand0 - 0.004;
  mk(box(2 * a - 0.002, cavH, cavD), M.woodInner, band, { p: [0, yc, D / 2 - 0.0212 - cavD / 2], cast: false, noEdge: true });
  mk(sweep(loop, [[-0.011, yRev0 - 0.001], [-0.011, yStone0 + 0.001]]), M.metalDark, band);
  mk(capFan(loop, -0.012, yBand0 + 0.0005, false), M.woodCore, band, { cast: false, noEdge: true });
  // shadow fillers so the joints beside the outer drawers read as dark lines
  for (const sx of [-1, 1]) mk(box(0.006, yBand1 - yBand0 - 0.004, 0.016), M.woodCore, band, { p: [sx * (a - 0.0015), yc, D / 2 - 0.013], cast: false, noEdge: true });

  // --- drawers ---
  const N = p.drawers, gap = 0.003;
  const fw = (2 * a - gap * (N + 1)) / N, fh = yBand1 - yBand0 - 2 * gap;
  const BOX_H = 0.090, FLOOR = 0.012;   // drawer sides 90 mm (the workshop cut list); floor, groove and liner take 12 mm
  const drawersPart = part('drawers', `Soft-close drawers, ${inch(BOX_H - FLOOR)} in deep inside`, [0, 0.58, 0.36], [a - 0.02, yc, D / 2], 'r', { short: 'Drawers' });
  const drawers = [];
  for (let i = 0; i < N; i++) {
    const xc = -a + gap + fw / 2 + i * (fw + gap);
    const g = new THREE.Group(); g.position.set(xc, yc, D / 2);
    g.userData = { index: i, open: 0, travel: Math.min(0.30, D * 0.56), z0: D / 2 };
    drawersPart.add(g);
    const front = mk(rbox(fw, fh, 0.020, 0.0014, { grain: 'x', uOff: xc, vOff: yc }), M.wood, g, { p: [0, 0, -0.010] });
    front.userData.drawer = g;
    const bd = Math.min(D - 0.13, 0.44), bh = Math.min(fh - 0.034, BOX_H), bw = fw - 0.030, bt = 0.011;
    for (const sx of [-1, 1]) mk(rbox(bt, bh, bd, 0.001, { grain: 'z', seg: 1 }), M.oak, g, { p: [sx * (bw / 2 - bt / 2), -0.004, -0.020 - bd / 2] });
    mk(rbox(bw - 2 * bt, bh, bt, 0.001, { grain: 'x', seg: 1 }), M.oak, g, { p: [0, -0.004, -0.020 - bd + bt / 2] });
    mk(box(bw - 2 * bt, 0.006, bd - bt), M.suede, g, { p: [0, -0.004 - bh / 2 + 0.006, -0.020 - (bd - bt) / 2], cast: false });
    fillDrawer(g, i % 3, bw - 2 * bt, bh, bd - bt, -0.004 - bh / 2 + 0.009, -0.020, M);
    pull(g, fw, M);
    drawers.push(g);
    if (i > 0) mk(box(0.012, cavH, cavD - 0.01), M.woodDark, band, { p: [xc - fw / 2 - gap / 2, yc, D / 2 - 0.0215 - cavD / 2], cast: false });
  }

  // --- stone top ---
  const oakTop = p.stone === 'oak';   // the Linear can have a solid oak worktop instead of stone
  const stone = part('stone', oakTop ? 'Solid wood top' : 'Stone top', [0, 0.80, 0], [-W / 2 - 0.012, H - 0.01, D / 2 - R], 'l');
  const topMat = oakTop ? M.wood : M.stone;
  const ov = 0.012, f1 = 0.0028;
  const sp = [[-0.02, yStone0], [ov - 0.0015, yStone0], [ov, yStone0 + 0.0015]];
  for (let i = 0; i <= 5; i++) { const th = i / 5 * Math.PI / 2; sp.push([ov - f1 + f1 * Math.cos(th), H - f1 + f1 * Math.sin(th)]); }
  mk(sweep(loop, sp, { uOff: 0.9, vOff: 0.3 }), topMat, stone);
  mk(capFan(loop, ov - f1, H, true, 0.9, 0.9), topMat, stone);
  const gx = a - 0.07, gz = -D / 2 + 0.1;
  mk(lathe([[0, H - 0.001], [0.028, H - 0.001], [0.028, H + 0.001], [0.0265, H + 0.0018], [0.0215, H + 0.0018], [0.0215, H + 0.0005], [0, H + 0.0005]], 40), M.metal, stone, { p: [gx, 0, gz] });
  mk(lathe([[0, H], [0.0204, H], [0.0204, H + 0.0015], [0.0194, H + 0.0021], [0, H + 0.0021]], 40), M.metal, stone, { p: [gx, 0, gz] });

  // --- gallery rail ---
  const rail = part('rail', 'Gallery rail', [0, 1.0, 0], [W / 2 - 0.02, H + 0.044, 0], 'r');
  const oR = ov - 0.026, yR = H + 0.044, tEnd = a + path.q * 0.5;
  const rs = path.samples(tEnd, P - tEnd, 16);
  mk(tube(rs.map(s => new THREE.Vector3(s.x + s.nx * oR, yR, s.z + s.nz * oR)), 0.005, { step: 0.008, radial: 12 }), M.metal, rail);
  const { collar, ball, rosette, dome, stitch: stitchGeo } = kit();
  const post = (t, finial) => {
    const s = path.at(t), x = s.x + s.nx * oR, z = s.z + s.nz * oR;
    mk(collar, M.metal, rail, { p: [x, H, z] });
    mk(cyl(0.0042, yR - H - 0.008, 14), M.metal, rail, { p: [x, H + 0.008 + (yR - H - 0.008) / 2, z] });
    if (finial) mk(ball, M.metal, rail, { p: [x, yR, z] });
  };
  post(tEnd, true); post(P - tEnd, true);
  const len = P - 2 * tEnd, kp = Math.max(3, Math.round(len / 0.27));
  for (let i = 1; i < kp; i++) post(tEnd + len * i / kp, false);

  // --- leather push bar (right-hand end) ---
  const yH = yc, Lh = Math.min(0.30, D - 2 * R - 0.03), xg = W / 2 + 0.058, zs = Lh / 2 - 0.03;
  const handle = part('handle', 'Leather push bar', [0.30, 0.58, 0], [xg, yH, 0], 'r', { short: 'Push bar' });
  for (const sz of [-1, 1]) {
    mk(cyl(0.0064, 0.062, 16, { axis: 'x' }), M.metal, handle, { p: [W / 2 + 0.029, yH, sz * zs] });
    mk(rosette, M.metal, handle, { p: [W / 2, yH, sz * zs] });
    mk(cyl(0.0152, 0.016, 28, { axis: 'z' }), M.metal, handle, { p: [xg, yH, sz * zs] });
    mk(cyl(0.012, 0.022, 22, { axis: 'z' }), M.metal, handle, { p: [xg, yH, sz * (zs + 0.019)] });
    mk(dome, M.metal, handle, { p: [xg, yH, sz * (zs + 0.030)] });
  }
  const gl = 2 * zs - 0.016, rL = 0.0136;
  mk(cyl(rL, gl, 32, { axis: 'z' }), M.leather, handle, { p: [xg, yH, 0] });
  const nst = Math.floor(gl / 0.0085), stitch = new THREE.InstancedMesh(stitchGeo, M.thread, nst);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  const phi = -0.95, radial = new THREE.Vector3(Math.cos(phi), Math.sin(phi), 0);
  for (let i = 0; i < nst; i++) {
    v.set(xg + Math.cos(phi) * (rL + 0.0003), yH + Math.sin(phi) * (rL + 0.0003), -gl / 2 + 0.006 + i * (gl - 0.012) / Math.max(nst - 1, 1));
    q.setFromAxisAngle(radial, 0.3);
    m4.compose(v, q, one); stitch.setMatrixAt(i, m4);
  }
  stitch.userData.noEdge = true; stitch.castShadow = false;
  handle.add(stitch);

  const mid = drawers[Math.floor((N - 1) / 2)];
  const fin = path.at(tEnd);
  // Inside sizes for the specs note (metres). Niche levels for one and for two shelves, whichever is chosen.
  const nicheLevels = (fr) => { const h = yN1 - yN0, ys = fr.map(f => yN0 + h * f), edges = [yN0, ...ys, yN1]; return edges.slice(1).map((y, i) => y - edges[i] - (i < ys.length ? 0.006 : 0)); };
  const dbw = fw - 0.030 - 0.022, dbd = Math.min(D - 0.13, 0.44) - 0.011;
  const drawerFor = (n) => ({ n, w: (2 * a - gap * (n + 1)) / n - 0.052, d: dbd, h: BOX_H - FLOOR });
  const specs = {
    model: linear ? 'linear' : 'curved', W, D, worktop: H, overall: yR + 0.005, top: oakTop ? 'oak' : 'stone',
    drawers: { n: N, w: dbw, d: dbd, h: BOX_H - FLOOR },
    drawerOptions: [2, 3, 4].filter((n) => n < 4 || W >= 1.2).map(drawerFor),
    gaps, gapX: nicheHalf - 0.045, gapZ: D / 2 + 0.004, drawerAt: [0, yc, D / 2 + 0.03],
    niche: hasNiche ? { w: 2 * nicheHalf - 0.008, d: D - 0.0758 - 0.004, h: yN1 - yN0, shelves: p.niche === 'two' ? 2 : 1, one: nicheLevels([0.555]), two: nicheLevels([0.345, 0.675]) } : null,
    shelves: null
  };
  return {
    root, parts, drawers, info, specs,
    dims: { W, D, H, R, a, yBand0, yBand1, yInlay0, yLow0, yLow1, yN0, yN1, nicheHalf, railTop: yR + 0.005, pitch, reeds: n },
    focus: {
      pull: [mid.position.x, yc, D / 2 + 0.02],
      rail: [fin.x + fin.nx * oR, H + 0.02, fin.z + fin.nz * oR],
      handle: [xg, yH, 0],
      caster: exposed ? [W / 2 - 0.082, 0.05, D / 2 - 0.076] : [W / 2 - 0.105, 0.07, D / 2 - 0.03],
      niche: hasNiche ? [0, (yN0 + yN1) / 2, D / 2 - 0.1] : [0, yMid, D / 2],
      fluting: [-(a + R * 0.55), yInlay0 - 0.02, D / 2 - R * 0.35]
    }
  };
}

/* The Salon Open: a welded 1.5 in square-tube frame from the caster plates to the worktop, three drawers hung
   under the top in an oak case, two open oak shelves, and a 38 mm top (20 mm stone on an 18 mm oak deck, or solid
   oak). Sizes follow the 29 Dec 2026 sourcing: frame 40 mm narrower and shallower than the top, 38.1 mm tube,
   6 mm caster plates. Same return shape as buildSalon, so the viewer treats both alike. */
function buildOpen(p, M) {
  const W = p.W, D = p.D, H = p.H, t = 0.0381, oakTop = p.stone === 'oak';
  const root = new THREE.Group(); root.name = 'The Salon Open';
  const parts = {};
  const part = (key, label, explode, anchor, side = 'r', more = {}) => {
    const g = new THREE.Group(); g.name = key;
    g.userData = { explode: new THREE.Vector3(explode[0], explode[1], explode[2]), label, short: more.short || null, minor: !!more.minor,
      anchor: anchor ? new THREE.Vector3(anchor[0], anchor[1], anchor[2]) : null, side,
      facing: more.facing ? new THREE.Vector3(more.facing[0], more.facing[1], more.facing[2]) : null,
      also: (more.also || []).map(([k, v, n]) => ({ key: k, at: new THREE.Vector3(v[0], v[1], v[2]), n: n ? new THREE.Vector3(n[0], n[1], n[2]) : null })) };
    root.add(g); parts[key] = g; return g;
  };

  // datums
  const yCast = 0.092, yPlate = yCast + 0.006, topT = 0.038, yTop0 = H - topT;
  const FW = W - 0.04, FD = D - 0.04;                      // frame outside
  const x1 = FW / 2 - t / 2, z1 = FD / 2 - t / 2;          // tube centre lines
  const inW = FW - 2 * t, inD = FD - 2 * t;                // inside the frame
  const yB = yPlate + t / 2, yT = yTop0 - t / 2;           // bottom and top rail centres
  const gap = 0.003, fh = 0.146, yD1 = yTop0 - t - 0.004, yD0 = yD1 - fh, yc = (yD0 + yD1) / 2;
  const caseT = 0.018, caseBottom = yD0 - 0.006 - caseT;   // underside of the drawer case floor
  const shelfT = 0.018, yLow = yPlate + t + shelfT;        // top of the bottom shelf
  const lvl = (caseBottom - yLow - (t + shelfT)) / 2;     // the two open levels share what is left
  const yM = yLow + lvl + t / 2, yMidTop = yLow + lvl + t + shelfT;

  // --- casters ---
  const casters = part('casters', 'Locking twin-wheel casters', [0, 0, 0], [-x1, 0.05, z1], 'l',
    { short: 'Casters', also: [[null, [x1, 0.05, z1]], [null, [x1, 0.05, -z1]], [null, [-x1, 0.05, -z1]]] });
  const proto = casterProto(M);
  [[x1, z1, 0.5], [-x1, z1, -0.35], [x1, -z1, 2.6], [-x1, -z1, 3.5]].forEach(([x, z, ang]) => {
    const c = proto.clone(); c.position.set(x, yCast, z); c.rotation.y = ang; casters.add(c);
  });

  // --- the welded frame ---
  const frame = part('frame', 'Welded frame, 1.5 in square tube', [0, 0.10, 0], [x1 + t / 2, yM, z1 + t / 2], 'r',
    { short: 'Frame', also: [[null, [-(x1 + t / 2), yM, z1 + t / 2]], [null, [x1 + t / 2, yM, -(z1 + t / 2)]]] });
  const tube = (w, h, d, x, y, z, grain) => mk(rbox(w, h, d, 0.0025, { seg: 2, grain }), M.metal, frame, { p: [x, y, z] });
  const postH = yTop0 - yPlate;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    tube(t, postH, t, sx * x1, yPlate + postH / 2, sz * z1, 'y');
    mk(rbox(0.09, 0.006, 0.09, 0.0015, { seg: 1 }), M.metal, frame, { p: [sx * x1, yCast + 0.003, sz * z1] });   // caster plate
  }
  for (const y of [yB, yM, yT]) for (const sz of [-1, 1]) tube(inW, t, t, 0, y, sz * z1, 'x');      // long rails
  for (const y of [yB, yM, yT]) for (const sx of [-1, 1]) tube(t, t, inD, sx * x1, y, 0, 'z');      // side returns
  for (const f of [-0.25, 0, 0.25]) tube(t, t, inD, f * FW, yT, 0, 'z');                            // worktop crossbars
  for (const y of [yB, yM]) for (const f of [-1 / 6, 1 / 6]) tube(t * 0.75, t * 0.75, inD, f * FW, y + t * 0.125, 0, 'z');   // shelf crossbars

  // --- open oak shelves ---
  const shelfD = inD + 0.04;   // notched round the posts, resting on the front and back rails
  const shelves = part('shelves', `Open oak shelves, 2 levels of ${inch(lvl)} in`, [0, 0.10, 0.42], [-(inW / 2 - 0.12), yMidTop, shelfD / 2], 'l',
    { short: 'Shelves', also: [[null, [inW / 2 - 0.12, yMidTop, shelfD / 2]], [null, [0, yLow, shelfD / 2]]] });
  for (const y of [yLow, yMidTop]) mk(rbox(inW - 0.002, shelfT, shelfD, 0.002, { grain: 'x', seg: 1 }), M.wood, shelves, { p: [0, y - shelfT / 2, 0] });

  // --- oak drawer case, hung from the top rails ---
  const caseG = part('case', 'Oak drawer case', [0, 0.34, 0], [-(inW / 2), caseBottom + 0.009, -inD / 2 + 0.02], 'l', { minor: true });
  const caseD = inD - 0.004, caseH = yTop0 - t - caseBottom;
  mk(box(inW - 0.002, caseT, caseD, { grain: 'x' }), M.woodDark, caseG, { p: [0, caseBottom + caseT / 2, 0] });
  mk(box(inW - 0.002, caseH, 0.012, { grain: 'x' }), M.woodDark, caseG, { p: [0, caseBottom + caseH / 2, -caseD / 2 + 0.006] });
  for (const sx of [-1, 1]) mk(box(0.012, caseH, caseD, { grain: 'z' }), M.woodDark, caseG, { p: [sx * (inW / 2 - 0.007), caseBottom + caseH / 2, 0] });

  // --- drawers ---
  const N = p.drawers, fw = (inW - gap * (N + 1)) / N, zF = FD / 2 - 0.002;
  const BOX_H = 0.090, FLOOR = 0.012, bd = Math.min(inD - 0.05, 0.44), bw = fw - 0.030, bt = 0.011;
  const drawersPart = part('drawers', `Soft-close drawers, ${inch(BOX_H - FLOOR)} in deep inside`, [0, 0.34, 0.40], [inW / 2 - fw / 2, yc, zF], 'r', { short: 'Drawers' });
  const drawers = [];
  for (let i = 0; i < N; i++) {
    const xc = -inW / 2 + gap + fw / 2 + i * (fw + gap);
    const g = new THREE.Group(); g.position.set(xc, yc, zF);
    g.userData = { index: i, open: 0, travel: Math.min(0.30, D * 0.56), z0: zF };
    drawersPart.add(g);
    const front = mk(rbox(fw, fh, 0.020, 0.0014, { grain: 'x', uOff: xc, vOff: yc }), M.wood, g, { p: [0, 0, -0.010] });
    front.userData.drawer = g;
    const bh = BOX_H;
    for (const sx of [-1, 1]) mk(rbox(bt, bh, bd, 0.001, { grain: 'z', seg: 1 }), M.oak, g, { p: [sx * (bw / 2 - bt / 2), -0.004, -0.020 - bd / 2] });
    mk(rbox(bw - 2 * bt, bh, bt, 0.001, { grain: 'x', seg: 1 }), M.oak, g, { p: [0, -0.004, -0.020 - bd + bt / 2] });
    mk(box(bw - 2 * bt, 0.006, bd - bt), M.suede, g, { p: [0, -0.004 - bh / 2 + 0.006, -0.020 - (bd - bt) / 2], cast: false });
    fillDrawer(g, i % 3, bw - 2 * bt, bh, bd - bt, -0.004 - bh / 2 + 0.009, -0.020, M);
    pull(g, fw, M);
    drawers.push(g);
  }

  // --- worktop ---
  const top = part('stone', oakTop ? 'Solid wood top, 38 mm' : 'Stone top on an oak deck', [0, 0.66, 0], [-W / 2, H - 0.012, D / 2 - 0.05], 'l',
    { short: 'Top', also: [[null, [W / 2, H - 0.012, D / 2 - 0.05]]] });
  if (oakTop) mk(rbox(W, topT, D, 0.003, { grain: 'x', seg: 2 }), M.wood, top, { p: [0, H - topT / 2, 0] });
  else {
    mk(rbox(W, 0.020, D, 0.002, { seg: 2, uOff: 0.9, vOff: 0.3 }), M.stone, top, { p: [0, H - 0.010, 0] });
    mk(rbox(W - 0.006, 0.018, D - 0.006, 0.0015, { grain: 'x', seg: 1 }), M.wood, top, { p: [0, H - 0.029, 0] });
  }

  const mid = drawers[Math.floor((N - 1) / 2)];
  const info = { niche: { x0: -inW / 2 + 0.02, x1: inW / 2 - 0.02, z0: -inD / 2 + 0.01, z1: inD / 2, levels: [yLow, yMidTop, caseBottom], group: shelves }, lights: [] };
  const specs = {
    model: 'open', W, D, worktop: H, overall: H, top: oakTop ? 'oak' : 'stone',
    drawers: { n: N, w: bw - 2 * bt, d: bd - bt, h: BOX_H - FLOOR },
    drawerOptions: [2, 3, 4].filter((n) => n < 4 || W >= 1.2).map((n) => ({ n, w: (inW - gap * (n + 1)) / n - 0.052, d: bd - bt, h: BOX_H - FLOOR })),
    gaps: [[yLow, yLow + lvl], [yMidTop, yMidTop + lvl]], gapX: inW / 2 - 0.09, gapZ: FD / 2 + 0.004, drawerAt: [0, yc, zF + 0.03],
    niche: null,
    shelves: { n: 2, w: inW, d: shelfD, levels: [lvl, lvl] }
  };
  return {
    root, parts, drawers, info, specs,
    dims: { W, D, H, R: 0, a: inW / 2, yBand0: yD0, yBand1: yD1, yInlay0: yD0, yLow0: yLow, yLow1: caseBottom, yN0: yLow, yN1: caseBottom, nicheHalf: inW / 2, railTop: H, pitch: 0.018, reeds: 0 },
    focus: {
      pull: [mid.position.x, yc, zF + 0.02],
      rail: [x1, H - 0.02, z1],
      handle: [x1 + t / 2, yM, 0],
      caster: [x1, 0.05, z1],
      niche: [0, (yLow + yMidTop) / 2, z1],
      fluting: [x1, yM, z1]
    }
  };
}

/* Free GPU memory held by a retired build (shared prototype geometry is kept). */
export function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
}
