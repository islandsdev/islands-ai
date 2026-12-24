// The Halden vanity: a parametric model built from named parts, so it can change size and layout live
// and come apart in the exploded view. Where everything goes is worked out in plan.js.
import * as THREE from 'three';
import { rrPath, sweep, capFan, rbox, box, cyl, lathe, mk, mulberry, reedPanel, roundRect } from './geom.js';
import { plan, TOP_T, FRONT_T, PANEL, GAP } from './plan.js';

const shared = (g) => { g.userData.shared = true; return g; };

/* A round bar pull on two standoffs. Laid along x; the group's origin is on the face it is fixed to. */
function pullBar(len, M) {
  const g = new THREE.Group();
  const z = 0.026, r = 0.0055;
  mk(cyl(r, len - 0.012, 20, { axis: 'x' }), M.knurl, g, { p: [0, 0, z] });
  for (const sx of [-1, 1]) {
    mk(cyl(r + 0.0004, 0.006, 20, { axis: 'x' }), M.metal, g, { p: [sx * (len / 2 - 0.003), 0, z] });
    const at = sx * (len / 2 - 0.018);
    mk(cyl(0.0034, z, 12, { axis: 'z' }), M.metal, g, { p: [at, 0, z / 2] });
    mk(cyl(0.0062, 0.002, 18, { axis: 'z' }), M.metal, g, { p: [at, 0, 0.001] });
  }
  return g;
}

/* A front: slab or reeded, w by h, its face on z = 0 and its back on z = -FRONT_T. */
function frontPanel(w, h, M, reeded, rand, grain) {
  const g = new THREE.Group();
  if (reeded) {
    const n = Math.max(4, Math.round(w / 0.0127));
    const rr = (w / n) * 0.5 * 0.96;
    mk(rbox(w, h, FRONT_T - rr, 0.0015, { grain: 'y', uOff: grain[0] }), M.wood, g, { p: [0, 0, -(FRONT_T - rr) / 2 - rr] });
    mk(reedPanel(w, h, n, rand, grain[1]), M.reed, g, { p: [0, 0, -rr] });
  } else {
    mk(rbox(w, h, FRONT_T, 0.0025, { grain: 'x', uOff: grain[0], vOff: grain[1] }), M.wood, g, { p: [0, 0, -FRONT_T / 2] });
  }
  return g;
}

/* A folded towel, for the drawers. */
function towel(w, d, h) { return rbox(w, h, d, Math.min(0.012, h / 2 - 0.001), { seg: 3 }); }

/* The box of a drawer, hanging behind its front. u: shaped round the drain, with a notch at the back. */
function drawerBox(g, fw, fh, dc, M, u, contents, rand) {
  const bw = fw - 0.036, bh = Math.max(0.06, fh - 0.05), bd = Math.min(dc - 0.05, 0.46), t = 0.012;
  const z0 = -FRONT_T - 0.003, zb = z0 - bd, yb = -fh / 2 + 0.022, yc = yb + bh / 2;
  const side = (x, d, zc) => mk(rbox(t, bh, d, 0.001, { grain: 'z', seg: 1 }), M.drawerBox, g, { p: [x, yc, zc] });
  const across = (x0, x1, z) => mk(rbox(x1 - x0, bh, t, 0.001, { grain: 'x', seg: 1 }), M.drawerBox, g, { p: [(x0 + x1) / 2, yc, z] });
  const floor = (x0, x1, za, zb2) => mk(box(x1 - x0, 0.006, za - zb2, { grain: 'x' }), M.drawerBox, g, { p: [(x0 + x1) / 2, yb + 0.003, (za + zb2) / 2], cast: false });
  side(-bw / 2 + t / 2, bd, z0 - bd / 2); side(bw / 2 - t / 2, bd, z0 - bd / 2);
  across(-bw / 2 + t, bw / 2 - t, z0 - t / 2);
  if (u) {
    const nw = Math.min(0.22, bw * 0.4), nd = Math.min(0.2, bd * 0.45), zn = zb + nd;
    across(-bw / 2 + t, -nw / 2, zb + t / 2); across(nw / 2, bw / 2 - t, zb + t / 2);
    side(-nw / 2 + t / 2, nd, zb + nd / 2); side(nw / 2 - t / 2, nd, zb + nd / 2);
    across(-nw / 2, nw / 2, zn + t / 2);
    floor(-bw / 2 + t, -nw / 2, z0 - t, zb + t); floor(nw / 2, bw / 2 - t, z0 - t, zb + t); floor(-nw / 2, nw / 2, z0 - t, zn + t);
  } else {
    across(-bw / 2 + t, bw / 2 - t, zb + t / 2);
    floor(-bw / 2 + t, bw / 2 - t, z0 - t, zb + t);
  }
  if (!contents) return;
  // a few things inside, so an open drawer looks lived in
  const yF = yb + 0.006, room = bh - 0.01;
  if (contents === 'towels') {
    const tw = Math.min(0.2, (u ? (bw - Math.min(0.22, bw * 0.4)) / 2 : bw / 2) - 0.03), th = Math.min(0.045, room / 3);
    const xs = u ? [-bw / 2 + t + 0.012 + tw / 2, bw / 2 - t - 0.012 - tw / 2] : [-bw / 4, bw / 4];
    xs.forEach((x, i) => {
      for (let k = 0; k < 2; k++) mk(towel(tw, 0.2, th), i ? M.towelAlt : M.towel, g, { p: [x, yF + th / 2 + k * th, z0 - 0.04 - 0.1], r: [0, (rand() - 0.5) * 0.05, 0], cast: false });
    });
  } else {
    const n = Math.max(2, Math.floor((bw - 0.06) / 0.07));
    const jar = lathe([[0, 0], [0.024, 0], [0.026, 0.004], [0.026, 0.07], [0.012, 0.078], [0.012, 0.09], [0, 0.09]], 20);
    for (let i = 0; i < Math.min(n, 6); i++) {
      if ((i * 5) % 3 === 1) continue;
      const s = Math.min(1, (room - 0.004) / 0.09);
      mk(jar, i % 2 ? M.amber : M.stoneware, g, { p: [-bw / 2 + 0.05 + i * 0.07, yF, z0 - 0.06 - (i % 2) * 0.07], s: [1, s, 1], cast: false });
    }
  }
}

/* The stone top: one slab with a cut-out for each sink that hangs under it. */
function topGeometry(L, sinkKind) {
  const bs = 0.0025, bt = 0.0025;
  const shape = roundRect(new THREE.Shape(), 0, 0, L.W - 2 * bs, L.D - 2 * bs, 0.002);
  if (sinkKind !== 'vessel') for (const s of L.sinks) {
    const b = s.bowl, h = new THREE.Path();
    roundRect(h, s.x, -s.z, b.w + 2 * bs, b.d + 2 * bs, b.r + bs);
    shape.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: TOP_T - 2 * bt, bevelEnabled: true, bevelSize: bs, bevelThickness: bt, bevelSegments: 3, curveSegments: 18 });
  // move the pattern off its mirror line (the stone texture repeats mirrored), so the middle of a top is not a reflection
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + 0.43, uv.getY(i) + 0.61);
  g.rotateX(-Math.PI / 2);
  g.translate(0, L.yTop0 + bt, 0);
  return g;
}

/* A bowl hanging under the top, swept round its rounded-rectangle rim. */
function bowlGeometry(b, yRim, outward, uvOff = [0.43, 0.61]) {
  const R = Math.min(b.r, b.w / 2 - 0.001, b.d / 2 - 0.001);
  const path = rrPath(b.w + 2 * outward, b.d + 2 * outward, R + outward), loop = path.samples(0, path.P, 10);
  const drop = b.drop, k = 6, rb = Math.min(0.035, drop * 0.4), lean = 0.018;
  const prof = [[0, yRim], [-lean * 0.3, yRim - drop * 0.3], [-lean, yRim - drop + rb]];
  for (let i = 1; i <= k; i++) { const a = (Math.PI / 2) * i / k; prof.push([-lean - rb + rb * Math.cos(a), yRim - drop + rb - rb * Math.sin(a)]); }
  const wall = sweep(loop, prof, { uOff: uvOff[0] + 0.2, vOff: uvOff[1] });
  const floor = capFan(loop, -lean - rb, yRim - drop, true, uvOff[0], uvOff[1]);
  return { wall, floor, floorY: yRim - drop };
}

export function buildVanity(p, M) {
  const L = plan(p);
  const { W, D, H, Wc, zBack, zF, zCf, yTop0, yC0, yC1, dc } = L;
  const reeded = p.fronts === 'reeded';
  const rand = mulberry(1959);
  const root = new THREE.Group(); root.name = 'Halden vanity';
  const parts = {};
  // A part is one piece of the exploded view. explode: how far it travels when the piece comes apart.
  // label, anchor, side: its name there, the point the name is tied to, and the side the name starts on.
  // more.short: a shorter name for a narrow stage. more.minor: left out on a narrow stage.
  // more.also: other points the name may be tied to when the first is out of sight, each [key of the part
  // it is on (null: this one), point, the way that face looks (optional)]. more.facing: the way the first point's face looks.
  const part = (key, label, explode, anchor, side = 'r', more = {}) => {
    const g = new THREE.Group(); g.name = key;
    g.userData = { explode: new THREE.Vector3(explode[0], explode[1], explode[2]), label, short: more.short || null, minor: !!more.minor,
      anchor: anchor ? new THREE.Vector3(anchor[0], anchor[1], anchor[2]) : null, side,
      facing: more.facing ? new THREE.Vector3(more.facing[0], more.facing[1], more.facing[2]) : null,
      also: (more.also || []).map(([k, v, n]) => ({ key: k, at: new THREE.Vector3(v[0], v[1], v[2]), n: n ? new THREE.Vector3(n[0], n[1], n[2]) : null })) };
    root.add(g); parts[key] = g; return g;
  };
  const yMid = (yC0 + yC1) / 2, hC = yC1 - yC0, UP = 0.3;

  // --- base ---
  if (p.base === 'plinth') {
    const zf = zCf - 0.055, zb = zBack + 0.03, pw = Wc - 0.05;
    const base = part('base', 'Toe-kick plinth', [0, 0, 0], [pw / 2 - 0.06, yC0 * 0.5, zf], 'r', { short: 'Plinth', also: [[null, [-(pw / 2 - 0.06), yC0 * 0.5, zf]]] });
    mk(box(pw, yC0 - 0.002, zf - zb), M.plinth, base, { p: [0, (yC0 - 0.002) / 2, (zf + zb) / 2] });
  } else if (p.base === 'legs') {
    const lx = Wc / 2 - 0.035, zs = [zCf - 0.035, zBack + 0.04], xs = Wc > 1.4 ? [-lx, 0, lx] : [-lx, lx];
    const base = part('base', 'Metal legs', [0, 0, 0], [lx, yC0 * 0.55, zs[0]], 'r', { short: 'Legs', also: [[null, [-lx, yC0 * 0.55, zs[0]]]] });
    const leg = rbox(0.026, yC0 - 0.012, 0.026, 0.002, { grain: 'y', seg: 1 });
    const foot = cyl(0.016, 0.01, 20), plate = rbox(0.07, 0.006, 0.07, 0.0015, { seg: 1 });
    for (const x of xs) for (const z of zs) {
      mk(leg, M.metal, base, { p: [x, 0.012 + (yC0 - 0.012) / 2, z] });
      mk(foot, M.metal, base, { p: [x, 0.005, z] });
      mk(plate, M.metal, base, { p: [x, yC0 - 0.003, z] });
    }
  } else {
    const y = yC1 - 0.07, z = zBack + 0.012 + 0.008;
    const base = part('base', 'Wall cleat', [0, UP + 0.1, -0.42], [Wc / 2 - 0.12, y, z], 'r', { short: 'Cleat', also: [[null, [-(Wc / 2 - 0.12), y, z]]] });
    mk(rbox(Wc - 2 * PANEL - 0.01, 0.06, 0.016, 0.002, { seg: 1 }), M.cleat, base, { p: [0, y, z] });
  }

  // --- carcass: sides, bottom, rails, dividers ---
  const sideL = part('sideL', 'Side panels', [-0.26, UP, 0], [-Wc / 2, yMid + hC * 0.2, (zBack + zCf) / 2], 'l',
    { short: 'Sides', facing: [-1, 0, 0], also: [['sideR', [Wc / 2, yMid + hC * 0.2, (zBack + zCf) / 2], [1, 0, 0]]] });
  const sideR = part('sideR', null, [0.26, UP, 0]);
  for (const [g, sx] of [[sideL, -1], [sideR, 1]]) {
    mk(rbox(PANEL, hC, dc, 0.003, { grain: 'y', uOff: sx * 0.7 }), M.wood, g, { p: [sx * (Wc / 2 - PANEL / 2), yMid, (zBack + zCf) / 2] });
  }
  const iw = Wc - 2 * PANEL;
  const carcass = part('carcass', 'Carcass', [0, UP, 0], [iw / 2 - 0.08, yC1 - 0.045, zCf], 'r', { minor: true, also: [[null, [-(iw / 2 - 0.08), yC1 - 0.045, zCf]]] });
  mk(box(iw, PANEL, dc, { grain: 'x' }), p.base === 'plinth' ? M.carcass : M.wood, carcass, { p: [0, yC0 + PANEL / 2, (zBack + zCf) / 2] });
  mk(box(iw, 0.09, PANEL, { grain: 'x' }), M.carcass, carcass, { p: [0, yC1 - 0.045, zCf - PANEL / 2] });
  mk(box(iw, 0.09, PANEL, { grain: 'x' }), M.carcass, carcass, { p: [0, yC1 - 0.045, zBack + 0.012 + PANEL / 2] });
  for (let i = 1; i < L.bays.length; i++) {
    const x = L.bays[i].x0;
    mk(box(PANEL, hC - PANEL, dc - 0.012, { grain: 'y' }), M.carcass, carcass, { p: [x, yMid + PANEL / 2, (zBack + 0.012 + zCf) / 2] });
  }

  const back = part('back', 'Back panel', [0, UP, -0.3], [-(iw / 2 - 0.1), yC1 - 0.12, zBack], 'l', { short: 'Back', minor: true, facing: [0, 0, -1] });
  mk(box(iw, hC - PANEL, 0.006, { grain: 'y' }), M.carcass, back, { p: [0, yMid + PANEL / 2, zBack + 0.006] });

  // --- fronts ---
  const drawerFronts = L.fronts.filter((f) => f.kind !== 'door'), doorFronts = L.fronts.filter((f) => f.kind === 'door');
  const firstDrawer = drawerFronts.find((f) => f.kind === 'drawer') || drawerFronts[0];
  const ax = (f) => (f.x0 + f.x1) / 2, ay = (f) => (f.y0 + f.y1) / 2;
  const FWD = [0, UP, 0.4], PULL_OUT = 0.13;
  const drawersPart = part('drawers', drawerFronts.some((f) => f.kind === 'drawer') ? 'Soft-close drawers' : 'Tip-out tray', FWD,
    [firstDrawer.x1 - 0.03, ay(firstDrawer) - 0.03, zF], 'r', { short: drawerFronts.some((f) => f.kind === 'drawer') ? 'Drawers' : 'Tray', facing: [0, 0, 1] });
  const doorsPart = part('doors', doorFronts.length ? (doorFronts.length > 1 ? 'Doors' : 'Door') : null, FWD,
    doorFronts.length ? [doorFronts[0].x0 + 0.04, ay(doorFronts[0]) - 0.08, zF] : null, 'l', { facing: [0, 0, 1] });
  const moving = [], pulls = [];
  let firstPull = null;
  const addPull = (parent, len, at, vertical) => {
    const pg = pullBar(len, M);
    pg.position.set(at[0], at[1], 0);
    if (vertical) pg.rotation.z = Math.PI / 2;
    pg.userData.z0 = 0; pg.userData.xo = PULL_OUT;
    parent.add(pg); pulls.push(pg);
    return pg;
  };
  for (const f of L.fronts) {
    const w = f.x1 - f.x0, h = f.y1 - f.y0, xc = ax(f), yc = ay(f);
    const g = new THREE.Group();
    const panel = frontPanel(w, h, M, reeded, rand, [xc, yc]);
    if (f.kind === 'door') {
      const sign = f.hinge === 'l' ? 1 : -1;            // the hinge edge
      const hx = f.hinge === 'l' ? f.x0 : f.x1;
      g.position.set(hx, yc, zF);
      panel.position.x = sign * w / 2;
      g.add(panel);
      g.userData = { movable: true, kind: 'door', open: 0, swing: 1.3, sign: -sign };   // about 75 degrees: still seen from the front when open
      const at = [sign * (w - 0.045), h / 2 - 0.13];
      const pg = addPull(g, 0.16, at, true);
      if (!firstPull) firstPull = { g, pg };
      doorsPart.add(g);
      // shelf and back of the bay, seen with the doors open
    } else if (f.kind === 'tip') {
      g.position.set(xc, f.y0, zF);                     // hinged along its bottom edge
      panel.position.y = h / 2;
      g.add(panel);
      // a shallow tray behind it, for a toothbrush and the like
      mk(rbox(w - 0.1, 0.05, 0.06, 0.002, { seg: 1 }), M.drawerBox, g, { p: [0, 0.04, -FRONT_T - 0.03], cast: false });
      g.userData = { movable: true, kind: 'tip', open: 0, swing: 0.42 };
      addPull(g, Math.min(0.2, Math.max(0.1, w * 0.34)), [0, h / 2], false);
      drawersPart.add(g);
    } else {
      g.position.set(xc, yc, zF);
      g.add(panel);
      g.userData = { movable: true, kind: 'drawer', open: 0, z0: zF, travel: Math.min(0.36, dc * 0.72) };
      drawerBox(g, w, h, dc, M, f.u, f.row === 0 ? 'jars' : 'towels', rand);
      const pg = addPull(g, Math.min(0.2, Math.max(0.1, w * 0.34)), [0, f.row === 0 ? 0 : h / 2 - 0.07], false);
      if (!firstPull || firstPull.g.userData.kind !== 'drawer') firstPull = { g, pg };
      drawersPart.add(g);
    }
    panel.children.forEach((m) => { m.userData.front = g; });
    moving.push(g);
  }
  // The pulls stand out in front of their fronts when the piece comes apart. Their name is tied to one of them.
  const fp = firstPull.pg, fpAt = new THREE.Vector3();
  root.updateMatrixWorld(true); fp.updateMatrixWorld(true); fp.localToWorld(fpAt.set(0, 0, 0.026));
  const owner = firstPull.g.parent.userData.explode;
  part('pulls', 'Pulls', [owner.x, owner.y, owner.z + PULL_OUT], [fpAt.x, fpAt.y, fpAt.z], 'r', { facing: [0, 0, 1] });

  // --- sinks ---
  const sinkName = { undermount: 'Undermount sink', vessel: 'Vessel sink', integrated: 'Integrated sink' }[p.sink];
  const s0 = L.sinks[0];
  const sinkAnchor = p.sink === 'vessel' ? [s0.x - s0.bowl.w / 2, H + 0.07, s0.z] : [s0.x - s0.bowl.w / 2 - 0.01, yTop0 - 0.03, s0.z];
  const sinks = part('sinks', L.sinks.length > 1 ? sinkName + 's' : sinkName, p.sink === 'vessel' ? [0, 1.12, 0] : [0, UP + 0.3, 0], sinkAnchor, 'l',
    { short: 'Sink', also: L.sinks.length > 1 ? [[null, [L.sinks[1].x + L.sinks[1].bowl.w / 2, sinkAnchor[1], L.sinks[1].z]]] : [] });
  const drains = [];
  for (const s of L.sinks) {
    const b = s.bowl;
    if (p.sink === 'vessel') {
      const R = b.w / 2, hh = b.h;
      mk(lathe([[0, 0], [0.06, 0], [0.075, 0.004], [R * 0.72, 0.03], [R * 0.95, 0.075], [R, hh - 0.004], [R - 0.002, hh], [R - 0.009, hh], [R - 0.011, hh - 0.006],
        [R * 0.93 - 0.01, 0.075], [R * 0.68 - 0.01, 0.033], [0.05, 0.016], [0, 0.014]], 64), M.basin, sinks, { p: [s.x, H, s.z] });
      mk(cyl(0.021, 0.003, 24), M.metal, sinks, { p: [s.x, H + 0.0155, s.z] });
      drains.push([s.x, H, s.z]);
    } else {
      const mat = p.sink === 'integrated' ? M.stone : M.basin;
      const bg = bowlGeometry(b, p.sink === 'integrated' ? yTop0 + 0.0002 : yTop0 - 0.0006, p.sink === 'integrated' ? 0 : 0.006, [0.43 + s.x, 0.61 - s.z]);
      mk(bg.wall, mat, sinks, { p: [s.x, 0, s.z] });
      mk(bg.floor, mat, sinks, { p: [s.x, 0, s.z] });
      if (p.sink === 'integrated') mk(rbox(Math.min(0.16, b.w * 0.4), 0.003, 0.022, 0.001, { seg: 1 }), M.metal, sinks, { p: [s.x, bg.floorY + 0.0016, s.z - b.d / 2 + 0.05] });
      else mk(cyl(0.021, 0.003, 24), M.metal, sinks, { p: [s.x, bg.floorY + 0.0016, s.z] });
      // the underside of the bowl, so it reads as solid from below
      if (p.sink === 'undermount') mk(rbox(b.w * 0.7, 0.012, b.d * 0.6, 0.004, { seg: 1 }), M.basin, sinks, { p: [s.x, bg.floorY - 0.008, s.z] });
      drains.push([s.x, bg.floorY, p.sink === 'integrated' ? s.z - b.d / 2 + 0.05 : s.z]);
    }
  }

  // --- top ---
  const top = part('top', 'Stone top', [0, UP + 0.62, 0], [-W / 2, H - TOP_T / 2, D / 2 - 0.12], 'l', { short: 'Top', also: [[null, [W / 2, H - TOP_T / 2, D / 2 - 0.12]]] });
  mk(topGeometry(L, p.sink), M.stone, top);

  // where the camera looks for the steps that show a detail
  const pullAt = new THREE.Vector3(); fp.localToWorld(pullAt.set(0, 0, 0.03));
  return {
    root, parts, drawers: moving, pulls, plan: L, drains,
    info: { sinks: L.sinks, sink: p.sink, base: p.base, layout: p.layout, plan: L },
    dims: { W, D, H, Wc, yC0 },
    focus: {
      pull: pullAt.toArray(),
      sink: [s0.x, H - 0.02, s0.z],
      base: [Wc / 2 - 0.1, yC0 * 0.6, zCf]
    }
  };
}

/* Free GPU memory held by a retired build (shared prototype geometry is kept). */
export function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
}
