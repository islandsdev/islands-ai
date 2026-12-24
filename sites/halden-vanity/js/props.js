// Styling for the vanity: a faucet for each sink in the hardware finish, the plumbing behind the doors,
// and a few things on the counter. Not part of what is sold. Rebuilt with the vanity, because it follows
// the sinks.
import * as THREE from 'three';
import { rbox, cyl, lathe, tube, mk, mulberry } from './geom.js';

/* A single-lever faucet, standing on the counter at its origin, spout toward +z. tall: for a vessel bowl. */
function faucet(M, reach, tall) {
  const g = new THREE.Group(); g.name = 'faucet';
  const hb = tall ? 0.3 : 0.17, r = 0.0155;
  mk(cyl(0.027, 0.006, 32), M.metal, g, { p: [0, 0.003, 0] });
  mk(cyl(r, hb, 32), M.metal, g, { p: [0, 0.006 + hb / 2, 0] });
  const ys = 0.006 + hb - 0.016;
  mk(cyl(0.0115, reach, 28, { axis: 'z' }), M.metal, g, { p: [0, ys, reach / 2] });
  mk(cyl(0.0122, 0.012, 28), M.metal, g, { p: [0, ys - 0.004, reach - 0.006] });
  mk(cyl(0.0085, 0.002, 20), M.water, g, { p: [0, ys - 0.0105, reach - 0.006], cast: false });
  // a slim lever on top, pointing back toward the wall
  const lever = new THREE.Group(); lever.position.set(0, 0.006 + hb, 0); lever.rotation.x = -0.32; g.add(lever);
  mk(cyl(0.011, 0.012, 24), M.metal, lever, { p: [0, 0.006, 0] });
  mk(cyl(0.0045, 0.07, 14, { axis: 'z' }), M.metal, lever, { p: [0, 0.012, -0.035] });
  return g;
}

/* The drain under a sink: tailpiece, trap and the arm into the wall. */
function trap(M, at, zWall, yFloor, zRun) {
  const [x, y, z0] = at;
  const g = new THREE.Group();
  const yt = Math.max(yFloor + 0.08, y - 0.22), r = 0.016, z = zRun;
  // behind drawers the drain steps back at once, into the notch the drawers leave for it
  if (Math.abs(z0 - z) > 0.01) mk(tube([[x, y - 0.004, z0], [x, y - 0.03, z0], [x, y - 0.05, z0 - 0.02], [x, y - 0.06, z + 0.02], [x, y - 0.08, z]], r, { smooth: 24, radial: 14 }), M.chrome, g);
  mk(tube([[x, Math.abs(z0 - z) > 0.01 ? y - 0.08 : y - 0.004, z], [x, yt + 0.07, z]], r, { radial: 14 }), M.chrome, g);
  mk(tube([[x, yt + 0.07, z], [x, yt + 0.02, z], [x, yt - 0.01, z - 0.03], [x, yt + 0.02, z - 0.065], [x, yt + 0.06, z - 0.075]], r, { smooth: 30, radial: 14 }), M.chrome, g);
  mk(tube([[x, yt + 0.06, z - 0.075], [x, yt + 0.075, z - 0.09], [x, yt + 0.075, zWall]], r, { smooth: 16, radial: 14 }), M.chrome, g);
  mk(cyl(0.032, 0.012, 24, { axis: 'z' }), M.chrome, g, { p: [x, yt + 0.075, zWall + 0.006] });
  // two angle stops and their lines
  for (const sx of [-1, 1]) {
    const vx = x + sx * 0.11, vy = yt + 0.16;
    mk(cyl(0.012, 0.04, 16, { axis: 'z' }), M.chrome, g, { p: [vx, vy, zWall + 0.02] });
    mk(rbox(0.012, 0.026, 0.008, 0.002, { seg: 1 }), M.chrome, g, { p: [vx, vy, zWall + 0.045] });
  }
  return g;
}

/* Things on the counter, laid out round the sinks. */
function counter(M, L, sinkKind, rand) {
  const g = new THREE.Group(); g.name = 'counter';
  const H = L.H, s0 = L.sinks[0], right = L.W / 2;
  // a soap bottle by the first faucet
  const bottle = lathe([[0, 0], [0.032, 0], [0.034, 0.004], [0.034, 0.13], [0.03, 0.142], [0.012, 0.15], [0.012, 0.16], [0, 0.16]], 32);
  const bx = s0.x - Math.min(0.2, s0.bayW / 2 - 0.08) * (L.sinks.length > 1 ? 1 : 1);
  mk(bottle, M.amber, g, { p: [bx, H, s0.faucetZ + 0.03] });
  mk(cyl(0.008, 0.03, 16), M.metal, g, { p: [bx, H + 0.175, s0.faucetZ + 0.03] });
  mk(cyl(0.004, 0.035, 12, { axis: 'z' }), M.metal, g, { p: [bx, H + 0.186, s0.faucetZ + 0.047] });
  // a folded hand towel at the right end, where there is room
  const free = right - (L.sinks[L.sinks.length - 1].x + L.sinks[L.sinks.length - 1].bowl.w / 2);
  if (free > 0.2) {
    const tw = Math.min(0.24, free - 0.06);
    const tx = right - 0.03 - tw / 2;
    mk(rbox(tw, 0.035, 0.26, 0.012, { seg: 3 }), M.towel, g, { p: [tx, H + 0.0175, 0.02], r: [0, 0.04, 0] });
    mk(rbox(tw - 0.01, 0.03, 0.24, 0.011, { seg: 3 }), M.towel, g, { p: [tx, H + 0.051, 0.02], r: [0, -0.03, 0] });
  }
  // a tray with two jars between two sinks, or at the left end of a wide single
  const between = L.sinks.length > 1 ? (L.sinks[0].x + L.sinks[1].x) / 2 : null;
  const room = between !== null ? (L.sinks[1].x - L.sinks[1].bowl.w / 2) - (L.sinks[0].x + L.sinks[0].bowl.w / 2) : (s0.x - s0.bowl.w / 2) + L.W / 2;
  if (room > 0.3) {
    const x = between !== null ? between : -L.W / 2 + room / 2;
    mk(rbox(0.24, 0.012, 0.14, 0.004, { seg: 2 }), M.tray, g, { p: [x, H + 0.006, -0.02] });
    const jar = lathe([[0, 0], [0.034, 0], [0.036, 0.004], [0.036, 0.07], [0.034, 0.074], [0, 0.074]], 32);
    const lid = lathe([[0, 0], [0.037, 0], [0.037, 0.016], [0.03, 0.019], [0, 0.019]], 32);
    for (const dx of [-0.055, 0.055]) {
      mk(jar, M.stoneware, g, { p: [x + dx, H + 0.012, -0.02] });
      mk(lid, M.metal, g, { p: [x + dx, H + 0.086, -0.02] });
    }
  }
  return g;
}

export function buildProps(M, v) {
  const g = new THREE.Group(); g.name = 'styling';
  const L = v.plan, rand = mulberry(7);
  const tall = v.info.sink === 'vessel';
  for (const s of L.sinks) {
    const reach = tall ? Math.min(0.2, s.z + 0.02 - s.faucetZ) : Math.min(0.19, s.z - s.faucetZ - 0.01);
    const f = faucet(M, reach, tall);
    f.position.set(s.x, L.H, s.faucetZ);
    g.add(f);
  }
  g.add(counter(M, L, v.info.sink, rand));
  // the plumbing lives inside the carcass, seen with the doors or drawers open
  const pipes = new THREE.Group(); pipes.name = 'plumbing';
  const run = (d) => (v.info.layout === 'drawers' ? L.zBack + 0.1 : d[2]);
  for (const d of v.drains) pipes.add(trap(M, d, L.zBack + 0.01, L.yC0 + 0.018, run(d)));
  g.add(pipes);
  return g;
}

export function disposeProps(g) {
  g.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
}
