// Styling for the piece: an unbranded espresso machine, a pour-over kettle, cups, an iron teapot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rrPath, sweep, capFan, rbox, box, cyl, lathe, tube, mk } from './geom.js';

const sh = (g) => { g.userData.shared = true; return g; };
let G = null;
function geos() {
  if (G) return G;
  G = {};
  const bowl = lathe([[0, 0], [0.019, 0], [0.0205, 0.002], [0.024, 0.010], [0.030, 0.026], [0.0345, 0.043], [0.036, 0.057], [0.0352, 0.0584],
    [0.0340, 0.057], [0.0322, 0.043], [0.0275, 0.026], [0.0205, 0.013], [0.010, 0.0085], [0, 0.008]], 44);
  const ear = new THREE.TorusGeometry(0.0125, 0.0031, 10, 24, Math.PI * 1.25);
  ear.rotateZ(-Math.PI * 0.625); ear.translate(0.040, 0.031, 0);
  G.cup = sh(mergeGeometries([bowl, ear]));
  G.coffee = sh(new THREE.CircleGeometry(0.0322, 32).rotateX(-Math.PI / 2));
  G.canister = sh(cyl(0.034, 0.08, 36));
  { const uv = G.canister.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i)); }
  G.canLid = sh(lathe([[0, 0], [0.0352, 0], [0.0352, 0.012], [0.033, 0.014], [0.006, 0.0145], [0.006, 0.022], [0.009, 0.026], [0, 0.028]], 36));
  G.potBody = sh(lathe([[0, 0], [0.046, 0], [0.060, 0.006], [0.076, 0.030], [0.080, 0.052], [0.072, 0.078], [0.052, 0.094], [0.043, 0.097], [0, 0.097]], 48));
  G.potLid = sh(lathe([[0, 0.097], [0.040, 0.097], [0.040, 0.101], [0.020, 0.107], [0, 0.108]], 36));
  G.potKnob = sh(new THREE.SphereGeometry(0.008, 18, 12));
  G.potSpout = sh(cyl(0.011, 0.05, 18, { rTop: 0.0062 }));
  G.potHandle = sh(new THREE.TorusGeometry(0.060, 0.0038, 10, 32, Math.PI));
  return G;
}

function machine(M) {
  const g = new THREE.Group(); g.name = 'machine';
  const S = M.steel, SB = M.steelBrushed, K = M.black;
  for (const [x, z] of [[-0.1, -0.15], [0.1, -0.15], [-0.1, 0.14], [0.1, 0.14]]) mk(cyl(0.011, 0.016, 16), K, g, { p: [x, 0.008, z] });
  mk(rbox(0.25, 0.05, 0.36, 0.008, { grain: 'x' }), SB, g, { p: [0, 0.041, 0] });
  mk(box(0.212, 0.002, 0.122), M.blackDeep, g, { p: [0, 0.0665, 0.108], cast: false });
  for (let i = 0; i < 11; i++) mk(box(0.212, 0.003, 0.0042), S, g, { p: [0, 0.0685, 0.053 + i * 0.011], cast: false });
  mk(rbox(0.25, 0.285, 0.225, 0.014, { grain: 'y', seg: 3 }), S, g, { p: [0, 0.2085, -0.0675] });
  mk(rbox(0.236, 0.006, 0.212, 0.002, { grain: 'x', seg: 1 }), SB, g, { p: [0, 0.354, -0.0675] });
  // cup rail on the warming tray
  const ry = 0.376, rx = 0.108, rz0 = -0.165, rz1 = 0.03;
  mk(tube([[-rx, ry, rz1], [-rx, ry, rz0 + 0.01], [-rx + 0.01, ry, rz0], [rx - 0.01, ry, rz0], [rx, ry, rz0 + 0.01], [rx, ry, rz1]], 0.003, { step: 0.006, radial: 8 }), S, g);
  for (const [x, z] of [[-rx, rz1], [rx, rz1], [-rx, rz0 + 0.01], [rx, rz0 + 0.01]]) mk(cyl(0.0026, 0.02, 10), S, g, { p: [x, 0.366, z] });
  // group head, portafilter
  mk(rbox(0.088, 0.052, 0.07, 0.008), S, g, { p: [0, 0.287, 0.075] });
  mk(cyl(0.031, 0.034, 30), S, g, { p: [0, 0.246, 0.082] });
  mk(cyl(0.0355, 0.02, 30), S, g, { p: [0, 0.219, 0.082] });
  mk(rbox(0.024, 0.014, 0.03, 0.004, { seg: 1 }), S, g, { p: [0, 0.203, 0.082] });
  const pf = new THREE.Group(); pf.position.set(0, 0.217, 0.082); pf.rotation.y = 0.55; g.add(pf);
  mk(cyl(0.006, 0.03, 12, { axis: 'z' }), S, pf, { p: [0, 0, 0.048] });
  mk(cyl(0.0115, 0.012, 18, { axis: 'z' }), S, pf, { p: [0, 0, 0.068] });
  mk(cyl(0.0125, 0.1, 20, { axis: 'z', rTop: 0.0105 }), M.wood, pf, { p: [0, 0, 0.124] });
  mk(new THREE.SphereGeometry(0.0125, 16, 10), M.wood, pf, { p: [0, 0, 0.174], s: [1, 1, 0.5] });
  // steam wand and hot-water tap
  mk(tube([[0.098, 0.3, 0.035], [0.116, 0.3, 0.062], [0.121, 0.24, 0.092], [0.119, 0.125, 0.118]], 0.0036, { smooth: 26, radial: 8 }), S, g);
  mk(cyl(0.005, 0.016, 12), S, g, { p: [0.119, 0.118, 0.1195] });
  mk(tube([[-0.098, 0.3, 0.035], [-0.112, 0.3, 0.056], [-0.114, 0.255, 0.07], [-0.114, 0.214, 0.072]], 0.0036, { smooth: 18, radial: 8 }), S, g);
  // pressure gauge
  mk(cyl(0.022, 0.012, 30, { axis: 'z' }), S, g, { p: [-0.074, 0.166, 0.049] });
  mk(cyl(0.0185, 0.0124, 30, { axis: 'z' }), M.dial, g, { p: [-0.074, 0.166, 0.0492], cast: false });
  mk(box(0.0016, 0.014, 0.0006), M.blackDeep, g, { p: [-0.0715, 0.17, 0.0557], r: [0, 0, -0.6], cast: false });
  // walnut controls
  for (const sx of [-1, 1]) {
    mk(cyl(0.013, 0.02, 22, { axis: 'z' }), M.wood, g, { p: [sx * 0.092, 0.308, 0.054] });
    mk(cyl(0.0145, 0.004, 22, { axis: 'z' }), S, g, { p: [sx * 0.092, 0.308, 0.047] });
  }
  mk(rbox(0.013, 0.052, 0.013, 0.005, { grain: 'y', seg: 2 }), M.wood, g, { p: [0, 0.336, 0.092], r: [0.32, 0, 0] });
  return g;
}

function kettle(M) {
  const g = new THREE.Group(); g.name = 'kettle';
  mk(lathe([[0, 0], [0.064, 0], [0.067, 0.003], [0.066, 0.012], [0.058, 0.085], [0.052, 0.112], [0.047, 0.118], [0, 0.118]], 44), M.black, g);
  mk(lathe([[0, 0.118], [0.044, 0.118], [0.044, 0.122], [0.030, 0.127], [0, 0.128]], 36), M.black, g);
  mk(cyl(0.0105, 0.016, 18), M.wood, g, { p: [0, 0.137, 0] });
  mk(tube([[0.056, 0.034, 0], [0.085, 0.04, 0], [0.112, 0.075, 0], [0.122, 0.112, 0], [0.14, 0.131, 0], [0.161, 0.128, 0]], 0.0048, { smooth: 40, radial: 10 }), M.black, g);
  mk(tube([[-0.049, 0.112, 0], [-0.08, 0.123, 0], [-0.1, 0.119, 0]], 0.004, { smooth: 14, radial: 8 }), M.black, g);
  mk(cyl(0.0108, 0.086, 18, { rTop: 0.0115 }), M.wood, g, { p: [-0.106, 0.0765, 0], r: [0, 0, -0.144] });
  mk(tube([[-0.112, 0.035, 0], [-0.096, 0.021, 0], [-0.064, 0.02, 0]], 0.004, { smooth: 14, radial: 8 }), M.black, g);
  return g;
}

function tray(M) {
  const g = new THREE.Group(); g.name = 'tray';
  const rr = rrPath(0.27, 0.155, 0.022), loop = rr.samples(0, rr.P, 8);
  mk(sweep(loop, [[-0.0026, 0], [0, 0], [0, 0.011], [-0.0026, 0.011]], { closed: true }), M.metal, g);
  mk(capFan(loop, -0.002, 0.003, true), M.metal, g);
  const K = geos();
  [[-0.062, 0.006, 0.5], [0.058, -0.004, 2.3]].forEach(([x, z, r]) => {
    mk(K.cup, M.porcelain, g, { p: [x, 0.003, z], r: [0, r, 0] });
    mk(K.coffee, M.coffee, g, { p: [x, 0.003 + 0.047, z], cast: false });
  });
  return g;
}

/* Things that stand on the stone top. Built once; laid out again whenever the size changes. */
export function buildTopProps(M) {
  const g = new THREE.Group(); g.name = 'styling';
  const m = machine(M), k = kettle(M), t = tray(M);
  g.add(m, k, t);
  g.userData.layout = (W, D, H) => {
    g.position.set(0, H, 0);
    m.position.set(-W * 0.25, 0, -D / 2 + 0.06 + 0.18);
    k.position.set(W * 0.07, 0, -0.03); k.rotation.y = Math.PI + 0.5;
    k.visible = W >= 1.15;   // a narrow top takes the machine and the tray only
    t.position.set(W * 0.29, 0, 0.035); t.rotation.y = -0.06;
  };
  return g;
}

/* Things that live in the display niche. Rebuilt with the piece because they depend on the shelves. */
export function buildNicheProps(M, nb) {
  const g = new THREE.Group(); g.name = 'nicheStyling';
  if (!nb) return g;
  const K = geos(), w = nb.x1 - nb.x0, zb = nb.z0, zf = nb.z1, lv = nb.levels, top = lv.length - 2;
  const cupsAt = (y) => {
    [[-0.27, zb + 0.11, 0.4], [0, zb + 0.10, -0.5], [0.27, zb + 0.11, 2.6], [-0.135, zf - 0.13, 0.9], [0.14, zf - 0.125, 2.1]].forEach(([fx, z, r]) =>
      mk(K.cup, M.porcelain, g, { p: [fx * w, y, z], r: [0, r, 0] }));
  };
  const can = (x, y, z, s = 1) => {
    mk(K.canister, M.wood, g, { p: [x, y + 0.04 * s, z], s: [1, s, 1] });
    mk(K.canLid, M.metal, g, { p: [x, y + 0.08 * s, z] });
  };
  const pot = (x, y, z, room) => {
    const s = Math.min(1, (room - 0.014) / 0.152), t = new THREE.Group();
    t.position.set(x, y, z); t.scale.setScalar(s); t.rotation.y = 0.5;
    mk(K.potBody, M.castIron, t); mk(K.potLid, M.ironPlain, t); mk(K.potKnob, M.ironPlain, t, { p: [0, 0.114, 0] });
    mk(K.potSpout, M.ironPlain, t, { p: [0.088, 0.068, 0], r: [0, 0, -0.95] });
    mk(K.potHandle, M.ironPlain, t, { p: [0, 0.088, 0] });
    g.add(t);
  };
  const zm = (zb + zf) / 2 - 0.03;
  cupsAt(lv[top]);
  pot(-w * 0.1, lv[0], zm, lv[1] - lv[0] - 0.006);
  can(w * 0.3, lv[0], zb + 0.1, 1.1);
  if (lv.length === 4) { can(-w * 0.27, lv[1], zm, 1); can(-w * 0.04, lv[1], zm - 0.03, 0.8); can(w * 0.22, lv[1], zm + 0.01, 1.15); }
  return g;
}
