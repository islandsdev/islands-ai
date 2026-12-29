// The settings: an architect's living room, a photography cove, and a drafting ground.
import * as THREE from 'three';
import { arcSamples, sweep, rbox, box, cyl, lathe, tube, scaleUV, mk, mulberry } from './geom.js';

function wall(w, h, mat, parent, p, ry = 0, rx = 0) {
  const g = scaleUV(new THREE.PlaneGeometry(w, h), w, h);
  const m = mk(g, mat, parent, { p, r: [rx, ry, 0], cast: true });
  m.userData.room = true;
  return m;
}

function roundProfile(o0, o1, y0, y1, r, k = 5) {
  const pts = [], add = (cx, cy, a0) => { for (let i = 0; i <= k; i++) { const a = a0 + Math.PI / 2 * i / k; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  add(o1 - r, y0 + r, -Math.PI / 2); add(o1 - r, y1 - r, 0); add(o0 + r, y1 - r, Math.PI / 2); add(o0 + r, y0 + r, Math.PI);
  return pts;
}

export function buildResidence(M) {
  const g = new THREE.Group(); g.name = 'residence';
  const xw = -3.2, zb = -3.4, zf = 6.4, xr = 7.0, hc = 3.4, hd = 3.18;
  const cx = (xw + xr) / 2, cz = (zb + zf) / 2, lw = xr - xw, ld = zf - zb;

  wall(lw, ld, M.floor, g, [cx, 0, cz], 0, -Math.PI / 2).castShadow = false;
  wall(lw + 0.4, ld, M.ceiling, g, [cx - 0.2, hc, cz], 0, Math.PI / 2).receiveShadow = false;
  wall(lw, hc, M.plaster, g, [cx, hc / 2, zb]);
  wall(lw, hc, M.plaster, g, [cx, hc / 2, zf], Math.PI);
  wall(ld, hc, M.plaster, g, [xr, hc / 2, cz], -Math.PI / 2);

  // glazed wall on the left: header, slim mullions, tracks
  mk(box(0.24, hc - hd, ld), M.plaster, g, { p: [xw - 0.12, (hc + hd) / 2, cz] });
  mk(box(0.06, 0.03, ld), M.frame, g, { p: [xw - 0.03, 0.015, cz], cast: false });
  mk(box(0.06, 0.04, ld), M.frame, g, { p: [xw - 0.03, hd - 0.02, cz] });
  for (let z = zb + 0.03; z <= zf; z += 1.48) mk(box(0.05, hd, 0.055), M.frame, g, { p: [xw - 0.03, hd / 2, z] });

  // outside: sunlit terrace and a soft tree line
  const terr = new THREE.Mesh(new THREE.PlaneGeometry(13, 34), M.terrace);
  terr.rotation.x = -Math.PI / 2; terr.position.set(xw - 6.5, -0.012, cz); g.add(terr);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(46, 15), M.outdoor);
  view.rotation.y = Math.PI / 2; view.position.set(xw - 12.5, 5.2, cz); g.add(view);

  // sheer curtain gathered toward the back of the glazing
  {
    const z0 = zb + 0.04, L = 2.3, n = 150, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const z = z0 + L * i / n, f = i / n * L;
      const x = xw + 0.17 + 0.034 * Math.sin(f * 44) + 0.014 * Math.sin(f * 101 + 1.3);
      pos.push(x, 0.03, z, x, hd - 0.05, z); uv.push(z * 4, 0, z * 4, (hd - 0.08) * 4);
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    cg.setIndex(idx); cg.computeVertexNormals();
    mk(cg, M.curtain, g, { cast: false, recv: false });
  }

  // recessed ceiling slots
  mk(box(5.6, 0.012, 0.07), M.cove, g, { p: [1.3, hc - 0.007, 1.0], cast: false, recv: false });
  mk(box(5.6, 0.012, 0.07), M.cove, g, { p: [1.3, hc - 0.007, -1.5], cast: false, recv: false });

  // seating group, back right
  mk(rbox(3.9, 0.014, 2.5, 0.006, { grain: 'x', seg: 1 }), M.rug, g, { p: [1.9, 0.007, -1.95], cast: false });
  const arc = arcSamples(1.9, 1.15, 3.9, -0.4, 0.4, 30);
  mk(sweep(arc, roundProfile(-0.42, 0.42, 0, 0.075, 0.01, 2), { closed: true, caps: true }), M.frame, g);
  mk(sweep(arc, roundProfile(-0.48, 0.48, 0.075, 0.43, 0.1), { closed: true, caps: true }), M.boucle, g);
  mk(sweep(arc, roundProfile(-0.5, -0.2, 0.36, 0.78, 0.12), { closed: true, caps: true }), M.boucle, g);
  mk(rbox(0.52, 0.4, 0.15, 0.07, { seg: 3 }), M.boucleDeep, g, { p: [0.73, 0.62, -2.65], r: [-0.25, 0.3, 0.06] });
  mk(rbox(0.5, 0.38, 0.15, 0.07, { seg: 3 }), M.boucleDeep, g, { p: [3.07, 0.61, -2.65], r: [-0.25, -0.3, -0.05] });
  // travertine table, books, a branch in a dark vase
  const tb = new THREE.Group(); tb.position.set(2.15, 0, -1.6); tb.rotation.y = 0.07; g.add(tb);
  mk(rbox(1.3, 0.32, 0.78, 0.012, { grain: 'x' }), M.travBlock, tb, { p: [0, 0.16, 0] });
  mk(rbox(0.3, 0.032, 0.22, 0.004, { seg: 1 }), M.bookA, tb, { p: [-0.3, 0.336, 0.05], r: [0, 0.2, 0] });
  mk(rbox(0.27, 0.028, 0.2, 0.004, { seg: 1 }), M.bookB, tb, { p: [-0.3, 0.366, 0.05], r: [0, -0.1, 0] });
  mk(lathe([[0, 0], [0.05, 0], [0.085, 0.05], [0.09, 0.14], [0.06, 0.24], [0.034, 0.275], [0.04, 0.29], [0.03, 0.29], [0.026, 0.275], [0, 0.27]], 32), M.ceramic, tb, { p: [0.32, 0.32, -0.08] });
  {
    const R = mulberry(9), leaf = new THREE.CircleGeometry(1, 8); leaf.scale(0.03, 0.009, 1);
    const pts = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1);
    for (let b = 0; b < 6; b++) {
      const az = R() * 6.28, lean = 0.25 + R() * 0.5, len = 0.45 + R() * 0.4;
      const c = [];
      for (let i = 0; i <= 5; i++) {
        const f = i / 5, rad = Math.sin(lean) * len * f * (0.7 + 0.3 * f);
        c.push(new THREE.Vector3(0.32 + Math.cos(az) * rad, 0.6 + Math.cos(lean) * len * f, -0.08 + Math.sin(az) * rad));
      }
      mk(tube(c, 0.0028, { smooth: 14, radial: 5 }), M.twig, tb, { recv: false });
      const curve = new THREE.CatmullRomCurve3(c);
      for (let i = 0; i < 14; i++) { const p = curve.getPoint(0.25 + 0.75 * R()); pts.push([p, R() * 6.28, R() * 3.1, R() * 6.28, 0.7 + R() * 0.7]); }
    }
    const im = new THREE.InstancedMesh(leaf, M.leaf, pts.length);
    pts.forEach(([p, a, b2, c2, sc], i) => { e.set(a, b2, c2); q.setFromEuler(e); v.copy(p); s1.setScalar(sc); m4.compose(v, q, s1); im.setMatrixAt(i, m4); });
    im.castShadow = true; tb.add(im);
  }

  // canvas on the back wall
  mk(box(2.36, 1.56, 0.04), M.frame, g, { p: [1.9, 1.98, zb + 0.022] });
  const art = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.5), M.art); art.position.set(1.9, 1.98, zb + 0.044); art.receiveShadow = true; g.add(art);

  // floor lamp, back left
  const lamp = new THREE.Group(); lamp.position.set(4.15, 0, -2.85); g.add(lamp);
  mk(cyl(0.15, 0.018, 36), M.frame, lamp, { p: [0, 0.009, 0] });
  mk(cyl(0.009, 1.42, 12), M.frame, lamp, { p: [0, 0.72, 0] });
  mk(cyl(0.2, 0.27, 40, { open: true, rTop: 0.17 }), M.shade, lamp, { p: [0, 1.52, 0], cast: false });
  const lampLight = new THREE.PointLight(0xffc890, 0, 7, 2); lampLight.position.set(0, 1.5, 0); lamp.add(lampLight);

  const moods = {
    morning: { cove: 1.0, shade: 0.35, lamp: 0, curtain: 0.9, out: [2.3, 2.3, 2.3], terr: [1.75, 1.66, 1.48], bg: 0xcfd9e2 },
    golden: { cove: 1.2, shade: 0.6, lamp: 0.6, curtain: 0.8, out: [2.3, 1.7, 1.15], terr: [1.9, 1.3, 0.8], bg: 0xe2c9a6 },
    evening: { cove: 1.1, shade: 1.6, lamp: 2.2, curtain: 0.02, out: [0.10, 0.14, 0.26], terr: [0.03, 0.04, 0.07], bg: 0x1b2230 }
  };
  const setMood = (k) => {
    const m = moods[k];
    M.cove.color.set(0xfff0dc).multiplyScalar(m.cove);
    M.shade.emissiveIntensity = m.shade; lampLight.intensity = m.lamp;
    M.curtain.emissiveIntensity = m.curtain;
    M.outdoor.color.setRGB(m.out[0], m.out[1], m.out[2]);
    M.terrace.color.setRGB(m.terr[0], m.terr[1], m.terr[2]);
    return m.bg;
  };
  return { group: g, setMood, probe: [0.1, 1.05, 0.5] };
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
  // softboxes: seen only as reflections and as the light they throw
  const over = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.2), M.softbox); over.rotation.x = Math.PI / 2; over.position.set(-0.4, 4.6, 1.2); g.add(over);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.4), M.softboxSide); side.rotation.y = Math.PI / 2; side.position.set(-5.2, 1.9, 1.0); g.add(side);
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), M.softboxSide); fill.rotation.y = -Math.PI / 2 - 0.5; fill.position.set(5.2, 1.7, 3.4); g.add(fill);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), M.softboxSide); back.rotation.y = Math.PI; back.position.set(0, 2.5, 9.5); g.add(back);
  for (const m of [over, side, fill, back]) m.layers.set(1);   // layer 1: lights the reflections, never seen by the main camera
  const moods = {
    morning: { cyc: 0xd3cdc3, over: 2.4, side: 1.1, bg: 0xd3cdc3 },
    golden: { cyc: 0xc9b89f, over: 2.0, side: 1.2, bg: 0xc9b89f },
    evening: { cyc: 0x24201d, over: 1.5, side: 0.5, bg: 0x1a1715 }
  };
  const setMood = (k) => {
    const m = moods[k];
    M.cyc.color.set(m.cyc);
    M.softbox.color.set(k === 'golden' ? 0xffe9cf : 0xffffff).multiplyScalar(m.over);
    M.softboxSide.color.set(k === 'golden' ? 0xffdcb4 : 0xfff6ea).multiplyScalar(m.side);
    return m.bg;
  };
  return { group: g, setMood, probe: [0, 1.0, 0.4] };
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
