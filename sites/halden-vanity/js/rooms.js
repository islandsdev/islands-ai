// The settings: a bright bathroom, a photography cove with a short showroom wall, and a drafting ground.
// Each has a layout() that fits it to the vanity, because the vanity's width and sinks change.
import * as THREE from 'three';
import { box, rbox, cyl, lathe, tube, scaleUV, mk, mulberry, roundRect } from './geom.js';

function wall(w, h, mat, parent, p, ry = 0, rx = 0) {
  const g = scaleUV(new THREE.PlaneGeometry(w, h), w, h);
  const m = mk(g, mat, parent, { p, r: [rx, ry, 0], cast: true });
  m.userData.room = true;
  return m;
}

/* A mirror with rounded corners in a thin metal frame, its face on z = 0. */
function mirror(M, w, h, r) {
  const g = new THREE.Group();
  const outer = roundRect(new THREE.Shape(), 0, 0, w, h, r);
  const inner = roundRect(new THREE.Path(), 0, 0, w - 0.024, h - 0.024, Math.max(0.002, r - 0.012));
  outer.holes.push(inner);
  const fg = new THREE.ExtrudeGeometry(outer, { depth: 0.022, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 24 });
  mk(fg, M.metal, g, { p: [0, 0, -0.02] });
  const glass = new THREE.ShapeGeometry(roundRect(new THREE.Shape(), 0, 0, w - 0.02, h - 0.02, Math.max(0.002, r - 0.01)), 24);
  const uv = glass.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
  mk(glass, M.mirror, g, { p: [0, 0, -0.004], cast: false });
  // the bevelled edge of the glass catches the light: a hairline just inside the frame
  const rim = roundRect(new THREE.Shape(), 0, 0, w - 0.02, h - 0.02, Math.max(0.002, r - 0.01));
  rim.holes.push(roundRect(new THREE.Path(), 0, 0, w - 0.026, h - 0.026, Math.max(0.002, r - 0.013)));
  mk(new THREE.ShapeGeometry(rim, 24), M.mirrorEdge, g, { p: [0, 0, -0.003], cast: false, recv: false });
  return g;
}

/* A wall light: a round plate and an opal globe. */
function sconce(M) {
  const g = new THREE.Group();
  mk(cyl(0.05, 0.012, 32, { axis: 'z' }), M.metal, g, { p: [0, 0, 0.006] });
  mk(cyl(0.008, 0.07, 12, { axis: 'z' }), M.metal, g, { p: [0, 0, 0.045] });
  mk(new THREE.SphereGeometry(0.065, 32, 20), M.globe, g, { p: [0, 0, 0.12], cast: false, recv: false });
  return g;
}

export function buildBathroom(M) {
  const g = new THREE.Group(); g.name = 'bathroom';
  const xl = -2.3, xr = 2.6, zf = 4.6, hc = 2.7, zw = -0.28;
  const cx = (xl + xr) / 2, lw = xr - xl;
  const back = new THREE.Group(); g.add(back);    // the back wall moves with the vanity's depth

  wall(lw, zf - zw + 0.4, M.floor, g, [cx, 0, (zf + zw) / 2], 0, -Math.PI / 2).castShadow = false;
  wall(lw, zf - zw + 0.4, M.ceiling, g, [cx, hc, (zf + zw) / 2], 0, Math.PI / 2).receiveShadow = false;
  // back wall: glazed tile to 1.2 m, plaster above
  const tileH = 1.2;
  wall(lw, tileH, M.wallTile, back, [cx, tileH / 2, 0]);
  wall(lw, hc - tileH, M.plaster, back, [cx, tileH + (hc - tileH) / 2, 0]);
  mk(box(lw, 0.012, 0.012), M.sill, back, { p: [cx, tileH + 0.006, 0.006] });
  wall(lw, hc, M.plaster, g, [cx, hc / 2, zf], Math.PI);
  wall(zf - zw, hc, M.plaster, g, [xr, hc / 2, (zf + zw) / 2], -Math.PI / 2);

  // left wall with a tall window
  const wz0 = 0.25, wz1 = 1.75, wy0 = 0.85, wy1 = 2.35, lx = xl;
  const segs = [[zw, wz0, 0, hc], [wz1, zf, 0, hc], [wz0, wz1, 0, wy0], [wz0, wz1, wy1, hc]];
  for (const [a, b, y0, y1] of segs) wall(b - a, y1 - y0, M.plaster, g, [lx, (y0 + y1) / 2, (a + b) / 2], Math.PI / 2);
  const reveal = 0.16;
  mk(box(reveal, 0.03, wz1 - wz0 + 0.02), M.sill, g, { p: [lx - reveal / 2 + 0.02, wy0 - 0.015, (wz0 + wz1) / 2] });
  mk(box(reveal, wy1 - wy0, 0.02), M.plaster, g, { p: [lx - reveal / 2, (wy0 + wy1) / 2, wz0 - 0.01] });
  mk(box(reveal, wy1 - wy0, 0.02), M.plaster, g, { p: [lx - reveal / 2, (wy0 + wy1) / 2, wz1 + 0.01] });
  mk(box(reveal, 0.02, wz1 - wz0), M.plaster, g, { p: [lx - reveal / 2, wy1 + 0.01, (wz0 + wz1) / 2] });
  mk(box(0.04, wy1 - wy0, 0.04), M.frame, g, { p: [lx - reveal + 0.03, (wy0 + wy1) / 2, (wz0 + wz1) / 2] });
  mk(box(0.04, 0.04, wz1 - wz0), M.frame, g, { p: [lx - reveal + 0.03, wy0 + 0.02, (wz0 + wz1) / 2] });
  mk(box(0.04, 0.04, wz1 - wz0), M.frame, g, { p: [lx - reveal + 0.03, wy1 - 0.02, (wz0 + wz1) / 2] });
  const view = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), M.outdoor);
  view.rotation.y = Math.PI / 2; view.position.set(lx - 6, 3.2, 1.0); g.add(view);
  const terr = new THREE.Mesh(new THREE.PlaneGeometry(8, 18), M.terrace);
  terr.rotation.x = -Math.PI / 2; terr.position.set(lx - 4, -0.4, 1.0); g.add(terr);

  // the wall opposite the vanity, which the mirrors show: a door in an oak frame and a framed print
  const dx = 0.9, dw = 0.86, dh = 2.08;
  mk(box(dw, dh, 0.04), M.door, g, { p: [dx, dh / 2, zf - 0.02] });
  mk(box(dw + 0.1, 0.05, 0.03), M.sill, g, { p: [dx, dh + 0.025, zf - 0.015] });
  for (const sx of [-1, 1]) mk(box(0.05, dh, 0.03), M.sill, g, { p: [dx + sx * (dw / 2 + 0.025), dh / 2, zf - 0.015] });
  mk(cyl(0.008, 0.14, 12), M.frame, g, { p: [dx - dw / 2 + 0.07, 1.05, zf - 0.06] });
  mk(box(0.62, 0.82, 0.03), M.frame, g, { p: [-1.0, 1.5, zf - 0.015] });
  mk(box(0.54, 0.74, 0.004), M.sill, g, { p: [-1.0, 1.5, zf - 0.032] });

  // downlights
  for (const [x, z] of [[-0.6, 0.6], [0.8, 0.6], [0.1, 2.2]]) mk(cyl(0.045, 0.004, 24), M.downlight, g, { p: [x, hc - 0.002, z], cast: false, recv: false });

  // a plant in a stoneware pot, back right
  const plant = new THREE.Group(); g.add(plant);
  mk(lathe([[0, 0], [0.13, 0], [0.15, 0.04], [0.16, 0.3], [0.15, 0.32], [0, 0.32]], 40), M.pot, plant);
  {
    const R = mulberry(9), leaf = new THREE.CircleGeometry(1, 10); leaf.scale(0.05, 0.016, 1);
    const pts = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1);
    for (let b = 0; b < 9; b++) {
      const az = R() * 6.28, lean = 0.15 + R() * 0.45, len = 0.6 + R() * 0.7;
      const c = [];
      for (let i = 0; i <= 5; i++) { const f = i / 5, rad = Math.sin(lean) * len * f * (0.6 + 0.4 * f); c.push(new THREE.Vector3(Math.cos(az) * rad, 0.3 + Math.cos(lean) * len * f, Math.sin(az) * rad)); }
      mk(tube(c, 0.004, { smooth: 14, radial: 5 }), M.twig, plant, { recv: false });
      const curve = new THREE.CatmullRomCurve3(c);
      for (let i = 0; i < 16; i++) { const p = curve.getPoint(0.3 + 0.7 * R()); pts.push([p, R() * 6.28, R() * 3.1, R() * 6.28, 0.7 + R() * 0.8]); }
    }
    const im = new THREE.InstancedMesh(leaf, M.leaf, pts.length);
    pts.forEach(([p, a, b2, c2, sc], i) => { e.set(a, b2, c2); q.setFromEuler(e); v.copy(p); s1.setScalar(sc); m4.compose(v, q, s1); im.setMatrixAt(i, m4); });
    im.castShadow = true; plant.add(im);
  }

  // things fitted to the vanity: mirrors and lights over each sink, a towel ring beside it
  const fitted = new THREE.Group(); back.add(fitted);
  const ring = new THREE.Group(); back.add(ring);
  mk(cyl(0.022, 0.01, 24, { axis: 'z' }), M.metal, ring, { p: [0, 0, 0.005] });
  mk(cyl(0.006, 0.05, 12, { axis: 'z' }), M.metal, ring, { p: [0, -0.01, 0.03] });
  mk(new THREE.TorusGeometry(0.085, 0.005, 12, 48), M.metal, ring, { p: [0, -0.1, 0.055] });
  mk(rbox(0.22, 0.38, 0.03, 0.012, { seg: 3 }), M.towel, ring, { p: [0, -0.3, 0.06], r: [0.05, 0, 0.02] });

  const layout = (v) => {
    const L = v.plan;
    back.position.z = -L.D / 2 - 0.001;
    plant.position.set(Math.max(L.W / 2 + 0.7, 1.45), 0, -L.D / 2 + 0.3);
    fitted.children.slice().forEach((c) => { fitted.remove(c); c.traverse((o) => { if (o.geometry && o.isMesh) o.geometry.dispose(); }); });
    const two = L.sinks.length > 1;
    const mw = two ? Math.min(0.6, L.sinks[0].bayW - 0.04) : Math.min(0.76, L.W * 0.82), mh = 0.86;
    const my = L.H + 0.27 + mh / 2;
    for (const s of L.sinks) { const m = mirror(M, mw, mh, 0.09); m.position.set(s.x, my, 0.024); fitted.add(m); }   // the frame stands 24 mm off the wall
    const xs = two ? [L.sinks[0].x - mw / 2 - 0.14, (L.sinks[0].x + L.sinks[1].x) / 2, L.sinks[1].x + mw / 2 + 0.14] : [L.sinks[0].x - mw / 2 - 0.14, L.sinks[0].x + mw / 2 + 0.14];
    for (const x of xs) {
      if (two && Math.abs(x - (L.sinks[0].x + L.sinks[1].x) / 2) < 1e-6 && L.sinks[1].x - L.sinks[0].x - mw < 0.24) continue;   // no room between two mirrors
      const sc = sconce(M); sc.position.set(x, my + 0.12, 0); fitted.add(sc);
    }
    ring.position.set(L.W / 2 + 0.3, 1.05, 0);
  };
  return { group: g, layout, probe: [0.3, 1.3, 1.6] };
}

export function buildStudio(M) {
  const g = new THREE.Group(); g.name = 'studio';
  // seamless cove: floor sweeping up into the backdrop
  const prof = [[9, 0]], rc = 1.7, zc = -2.6;
  for (let i = 0; i <= 14; i++) { const a = Math.PI / 2 * i / 14; prof.push([zc - rc * Math.sin(a), rc - rc * Math.cos(a)]); }
  prof.push([zc - rc, 6.5]);
  const pos = [], uv = [], idx = [], half = 13;
  let len = 0;
  prof.forEach((p, i) => {
    if (i) len += Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]);
    pos.push(-half, p[1], p[0], half, p[1], p[0]); uv.push(0, len, 2 * half, len);
    if (i < prof.length - 1) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  });
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  cg.setIndex(idx); cg.computeVertexNormals();
  const cyc = mk(cg, M.cyc, g, { cast: false });
  if (cg.attributes.normal.getY(0) < 0) { cg.index.array.reverse(); cg.computeVertexNormals(); }
  cyc.userData.room = true;
  // a short showroom wall for the vanity to stand against
  const wallG = new THREE.Group(); g.add(wallG);
  const panel = mk(box(1, 1, 0.12), M.showWall, wallG, {});
  // softboxes: seen only as reflections and as the light they throw
  const over = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.2), M.softbox); over.rotation.x = Math.PI / 2; over.position.set(-0.4, 4.6, 1.2); g.add(over);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.4), M.softboxSide); side.rotation.y = Math.PI / 2; side.position.set(-5.2, 1.9, 1.0); g.add(side);
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), M.softboxSide); fill.rotation.y = -Math.PI / 2 - 0.5; fill.position.set(5.2, 1.7, 3.4); g.add(fill);
  const backL = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), M.softboxSide); backL.rotation.y = Math.PI; backL.position.set(0, 2.5, 9.5); g.add(backL);
  for (const m of [over, side, fill, backL]) m.layers.set(1);   // layer 1: lights the reflections, never seen by the main camera
  const setMood = () => {
    M.cyc.color.set(0xd8d3ca);
    M.softbox.color.set(0xffffff).multiplyScalar(2.4);
    M.softboxSide.color.set(0xfff6ea).multiplyScalar(1.1);
    return 0xd8d3ca;
  };
  const layout = (v) => {
    const L = v.plan, w = L.W + 1.3, h = 2.1;
    panel.scale.set(w, h, 1);
    panel.position.set(0, h / 2, -L.D / 2 - 0.061);
  };
  return { group: g, wall: wallG, setMood, layout, probe: [0, 1.0, 0.6] };
}

export function buildTechnical() {
  const g = new THREE.Group(); g.name = 'technical';
  const pos = [], col = [], ext = 3, minor = new THREE.Color(0xdcd8ce), major = new THREE.Color(0xbdb6a8);
  for (let i = -30; i <= 30; i++) {
    const v = i * 0.1, c = i % 5 === 0 ? major : minor;
    pos.push(-ext, 0, v, ext, 0, v, v, 0, -ext, v, 0, ext);
    for (let k = 0; k < 4; k++) col.push(c.r, c.g, c.b);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  lg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 })));
  return { group: g, probe: [0, 1.0, 0.4] };
}
