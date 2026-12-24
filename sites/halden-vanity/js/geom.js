// Geometry helpers for the Halden vanity. All dimensions are metres.
// UV convention: uv.x runs along the grain (wood) or the brushing (metal), uv.y across it, both in metres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const TAU = Math.PI * 2;

/* Rounded-rectangle plan. t is arc length from the front centre, running to the right,
   round the back and home again. s is the signed version (seam at the back centre). */
export function rrPath(W, D, R) {
  const a = W / 2 - R, b = D - 2 * R, q = Math.PI * R / 2;
  const P = 4 * a + 2 * b + 4 * q;
  const half = (s) => {
    if (s <= a) return { x: s, z: D / 2, nx: 0, nz: 1 };
    s -= a;
    if (s <= q) { const f = s / R; return { x: a + R * Math.sin(f), z: D / 2 - R + R * Math.cos(f), nx: Math.sin(f), nz: Math.cos(f) }; }
    s -= q;
    if (s <= b) return { x: W / 2, z: D / 2 - R - s, nx: 1, nz: 0 };
    s -= b;
    if (s <= q) { const f = s / R; return { x: a + R * Math.cos(f), z: -D / 2 + R - R * Math.sin(f), nx: Math.cos(f), nz: -Math.sin(f) }; }
    s -= q;
    return { x: a - s, z: -D / 2, nx: 0, nz: -1 };
  };
  const at = (t) => {
    const m = ((t % P) + P) % P;
    const u = m <= P / 2 ? m : m - P;
    const h = half(Math.abs(u));
    if (u < 0) { h.x = -h.x; h.nx = -h.nx; }
    h.s = u; h.t = t;
    return h;
  };
  const arcs = [a, a + q + b, P - (a + 2 * q + b), P - (a + q)];
  const samples = (t0, t1, arcSegs = 14) => {
    const KN = [0, P / 2];
    for (const st of arcs) for (let i = 0; i <= arcSegs; i++) KN.push(st + q * i / arcSegs);
    const eps = 1e-7, ts = [t0, t1];
    for (let k = Math.floor(t0 / P); k <= Math.floor(t1 / P); k++)
      for (const kn of KN) { const t = kn + k * P; if (t > t0 + eps && t < t1 - eps) ts.push(t); }
    ts.sort((x, y) => x - y);
    const out = [];
    let last = -1e9;
    for (const t of ts) {
      if (t - last < 1e-6) continue;
      last = t;
      const m = ((t % P) + P) % P;
      if (Math.abs(m - P / 2) < 1e-6) {
        if (t > t0 + eps) { const p = at(P / 2); p.s = P / 2; p.t = t; out.push(p); }
        if (t < t1 - eps) { const p = at(P / 2); p.s = -P / 2; p.t = t; out.push(p); }
      } else out.push(at(t));
    }
    return out;
  };
  return { W, D, R, a, b, q, P, at, samples };
}

/* Samples along a circular arc in plan (for sofas, trays and the like). */
export function arcSamples(cx, cz, r, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = a0 + (a1 - a0) * i / n;
    out.push({ x: cx + r * Math.sin(f), z: cz - r * Math.cos(f), nx: -Math.sin(f), nz: Math.cos(f), s: r * (f - a0), t: r * (f - a0) });
  }
  return out;
}

function fixWinding(pos, nor, idx) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < idx.length; i += 3) {
    const i0 = idx[i] * 3, i1 = idx[i + 1] * 3, i2 = idx[i + 2] * 3;
    a.set(pos[i0], pos[i0 + 1], pos[i0 + 2]); b.set(pos[i1], pos[i1 + 1], pos[i1 + 2]); c.set(pos[i2], pos[i2 + 1], pos[i2 + 2]);
    n.subVectors(b, a).cross(m.subVectors(c, a));
    m.set(nor[i0] + nor[i1] + nor[i2], nor[i0 + 1] + nor[i1 + 1] + nor[i2 + 1], nor[i0 + 2] + nor[i1 + 2] + nor[i2 + 2]);
    if (n.dot(m) < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  }
}

function toGeometry(pos, nor, uv, idx, col) {
  fixWinding(pos, nor, idx);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/* Sweep a profile round a plan path.
   profile: [[o, y], ...] where o is the offset along the outward normal.
   Open profiles: list points so the visible side is on the right of travel.
   opt: { closed, caps, crease, uOff, vOff, vMode: 'len' | 'y' } */
export function sweep(samples, profile, opt = {}) {
  const closed = !!opt.closed, crease = Math.cos((opt.crease ?? 38) * Math.PI / 180);
  const m = profile.length;
  let sign = 1;
  if (closed) {
    let ar = 0;
    for (let j = 0; j < m; j++) { const p = profile[j], q = profile[(j + 1) % m]; ar += p[0] * q[1] - q[0] * p[1]; }
    sign = ar >= 0 ? 1 : -1;
  }
  const nseg = closed ? m : m - 1;
  const segN = [];
  for (let j = 0; j < nseg; j++) {
    const p = profile[j], q = profile[(j + 1) % m];
    const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1;
    segN.push([sign * dy / l, -sign * dx / l]);
  }
  // cumulative length for v
  const cum = [0];
  for (let j = 0; j < nseg; j++) { const p = profile[j], q = profile[(j + 1) % m]; cum.push(cum[j] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  // profile vertices (split at creases)
  const pv = [];           // {o, y, n:[no,ny], v}
  const segA = [], segB = [];
  for (let j = 0; j < m; j++) {
    const prev = closed ? segN[(j - 1 + nseg) % nseg] : (j > 0 ? segN[j - 1] : null);
    const next = closed ? segN[j % nseg] : (j < nseg ? segN[j] : null);
    const o = profile[j][0], y = profile[j][1];
    if (prev && next && prev[0] * next[0] + prev[1] * next[1] >= crease) {
      const nx = prev[0] + next[0], ny = prev[1] + next[1], l = Math.hypot(nx, ny) || 1;
      pv.push({ o, y, n: [nx / l, ny / l], v: cum[j] });
      const id = pv.length - 1;
      if (closed) { segB[(j - 1 + nseg) % nseg] = id; segA[j % nseg] = id; }
      else { if (j > 0) segB[j - 1] = id; if (j < nseg) segA[j] = id; }
    } else {
      if (prev) { pv.push({ o, y, n: prev, v: closed && j === 0 ? cum[nseg] : cum[j] }); const id = pv.length - 1; if (closed) segB[(j - 1 + nseg) % nseg] = id; else segB[j - 1] = id; }
      if (next) { pv.push({ o, y, n: next, v: cum[j] }); const id = pv.length - 1; if (closed) segA[j % nseg] = id; else segA[j] = id; }
    }
  }
  const S = samples.length, V = pv.length;
  const pos = [], nor = [], uv = [], idx = [];
  const uOff = opt.uOff || 0, vOff = opt.vOff || 0, vy = opt.vMode === 'y';
  for (let i = 0; i < S; i++) {
    const sp = samples[i];
    for (let k = 0; k < V; k++) {
      const p = pv[k];
      pos.push(sp.x + sp.nx * p.o, p.y, sp.z + sp.nz * p.o);
      nor.push(sp.nx * p.n[0], p.n[1], sp.nz * p.n[0]);
      uv.push(sp.s + uOff, (vy ? p.y : p.v) + vOff);
    }
  }
  for (let i = 0; i < S - 1; i++) for (let j = 0; j < nseg; j++) {
    const a0 = i * V + segA[j], b0 = i * V + segB[j], a1 = (i + 1) * V + segA[j], b1 = (i + 1) * V + segB[j];
    idx.push(a0, b0, b1, a0, b1, a1);
  }
  if (closed && opt.caps) {
    const contour = profile.map(p => new THREE.Vector2(p[0], p[1]));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const end of [0, S - 1]) {
      const sp = samples[end], dir = end === 0 ? -1 : 1, base = pos.length / 3;
      for (const p of profile) {
        pos.push(sp.x + sp.nx * p[0], p[1], sp.z + sp.nz * p[0]);
        nor.push(dir * sp.nz, 0, -dir * sp.nx);
        uv.push(sp.s + uOff + p[0] * dir, p[1] + vOff);
      }
      for (const t of tris) idx.push(base + t[0], base + t[1], base + t[2]);
    }
  }
  return toGeometry(pos, nor, uv, idx);
}

/* Flat cap inside a closed loop of samples (convex plans only). */
export function capFan(samples, o, y, up = true, uOff = 0, vOff = 0) {
  const pos = [], nor = [], uv = [], idx = [];
  let cx = 0, cz = 0;
  for (const s of samples) { cx += s.x; cz += s.z; }
  cx /= samples.length; cz /= samples.length;
  const ny = up ? 1 : -1;
  pos.push(cx, y, cz); nor.push(0, ny, 0); uv.push(cx + uOff, cz + vOff);
  for (const s of samples) {
    const x = s.x + s.nx * o, z = s.z + s.nz * o;
    pos.push(x, y, z); nor.push(0, ny, 0); uv.push(x + uOff, z + vOff);
  }
  for (let i = 1; i < samples.length; i++) idx.push(0, i, i + 1);
  return toGeometry(pos, nor, uv, idx);
}

/* Half-round reeds standing on a plan path. Returns one merged geometry with vertex colours
   (per-stave tone plus a darkened valley, which reads as ambient occlusion). */
export function reedGeometry(path, list, rr, rand) {
  const K = 7, pos = [], nor = [], uv = [], col = [], idx = [];
  for (const r of list) {
    const p = path.at(r.t), tx = p.nz, tz = -p.nx;
    const cx = p.x - p.nx * rr, cz = p.z - p.nz * rr;
    const tone = 0.86 + rand() * 0.22, warm = (rand() - 0.5) * 0.06;
    const uo = rand() * 1.4, vo = rand() * 0.55;
    const base = pos.length / 3;
    for (let k = 0; k <= K; k++) {
      const th = -Math.PI / 2 + Math.PI * k / K, c = Math.cos(th), s = Math.sin(th);
      const dx = p.nx * c + tx * s, dz = p.nz * c + tz * s;
      const ao = 0.34 + 0.66 * Math.pow(Math.max(c, 0), 0.7);
      for (const y of [r.y0, r.y1]) {
        pos.push(cx + dx * rr, y, cz + dz * rr);
        nor.push(dx, 0, dz);
        uv.push(y + uo, (k / K) * Math.PI * rr + vo);
        col.push(tone * ao * (1 + warm), tone * ao, tone * ao * (1 - warm));
      }
    }
    for (let k = 0; k < K; k++) { const a = base + k * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    if (r.cap) { // flat top where a stave is cut short (seen from above)
      const b2 = pos.length / 3;
      for (let k = 0; k <= K; k++) {
        const th = -Math.PI / 2 + Math.PI * k / K, c = Math.cos(th), s = Math.sin(th);
        pos.push(cx + (p.nx * c + tx * s) * rr, r.y1, cz + (p.nz * c + tz * s) * rr);
        nor.push(0, 1, 0); uv.push(uo + k * 0.002, vo); col.push(tone * 0.8, tone * 0.8, tone * 0.8);
      }
      for (let k = 1; k < K; k++) idx.push(b2, b2 + k, b2 + k + 1);
    }
  }
  return toGeometry(pos, nor, uv, idx, col);
}

/* Planar UVs in metres chosen per face, so grain keeps its true scale on any box. */
export function boxUV(geo, opt = {}) {
  const grain = opt.grain || 'x', uOff = opt.uOff || 0, vOff = opt.vOff || 0;
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  const ax = { x: 0, y: 1, z: 2 }[grain];
  for (let i = 0; i < p.count; i++) {
    const P = [p.getX(i), p.getY(i), p.getZ(i)];
    const N = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const d = N[0] >= N[1] && N[0] >= N[2] ? 0 : (N[1] >= N[2] ? 1 : 2);
    const o = [0, 1, 2].filter(k => k !== d);
    let u, v;
    if (o[0] === ax) { u = P[o[0]]; v = P[o[1]]; }
    else if (o[1] === ax) { u = P[o[1]]; v = P[o[0]]; }
    else { u = P[o[0]]; v = P[o[1]]; }
    uv.setXY(i, u + uOff, v + vOff);
  }
  uv.needsUpdate = true;
  return geo;
}

export function rbox(w, h, d, r = 0.002, opt = {}) {
  const rad = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const g = new RoundedBoxGeometry(w, h, d, opt.seg ?? 2, Math.max(rad, 1e-4));
  return boxUV(g, opt);
}

export function box(w, h, d, opt = {}) { return boxUV(new THREE.BoxGeometry(w, h, d), opt); }

export function cyl(r, h, seg = 24, opt = {}) {
  const r2 = opt.rTop ?? r;
  const g = new THREE.CylinderGeometry(r2, r, h, seg, 1, !!opt.open);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TAU * r, uv.getY(i) * h);
  if (opt.axis === 'x') g.rotateZ(-Math.PI / 2);
  if (opt.axis === 'z') g.rotateX(Math.PI / 2);
  return g;
}

export function lathe(pts, seg = 32) {
  const v = pts.map(p => new THREE.Vector2(Math.max(p[0], 0), p[1]));
  const g = new THREE.LatheGeometry(v, seg);
  let len = 0, rmax = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  for (const p of pts) rmax = Math.max(rmax, p[0]);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TAU * rmax, uv.getY(i) * len);
  return g;
}

class PolyCurve extends THREE.Curve {
  constructor(pts) {
    super();
    this.pts = pts; this.cum = [0];
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    this.total = this.cum[this.cum.length - 1];
  }
  getPoint(t, target = new THREE.Vector3()) {
    const d = Math.min(Math.max(t, 0), 1) * this.total, c = this.cum;
    let lo = 0, hi = c.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (c[mid] <= d) lo = mid; else hi = mid; }
    const f = (d - c[lo]) / Math.max(c[hi] - c[lo], 1e-9);
    return target.lerpVectors(this.pts[lo], this.pts[hi], f);
  }
  getPointAt(u, target) { return this.getPoint(u, target); }
  getUtoTmapping(u) { return u; }
  getLength() { return this.total; }
}

/* Round bar through a list of points. smooth: run a Catmull-Rom through them first. */
export function tube(points, radius, opt = {}) {
  let pts = points.map(p => p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2]));
  if (opt.smooth) pts = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(opt.smooth);
  const curve = new PolyCurve(pts);
  const seg = opt.seg || Math.max(8, Math.ceil(curve.total / (opt.step || 0.012)));
  const g = new THREE.TubeGeometry(curve, seg, radius, opt.radial || 10, false);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * curve.total, uv.getY(i) * TAU * radius);
  g.userData.length = curve.total;
  return g;
}

export function scaleUV(g, su, sv) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return g;
}

/* Mesh factory. */
export function mk(geo, mat, parent, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  if (o.p) m.position.set(o.p[0], o.p[1], o.p[2]);
  if (o.r) m.rotation.set(o.r[0], o.r[1], o.r[2]);
  if (o.s) { if (typeof o.s === 'number') m.scale.setScalar(o.s); else m.scale.set(o.s[0], o.s[1], o.s[2]); }
  m.castShadow = o.cast !== false;
  m.receiveShadow = o.recv !== false;
  if (o.name) m.name = o.name;
  if (o.noEdge) m.userData.noEdge = true;
  if (parent) parent.add(m);
  return m;
}

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/* A reeded face: n half-round reeds standing side by side across width w, from -h/2 to h/2, their centres on
   the plane z = 0 and bulging toward +z. Vertex colours darken the valleys, which reads as ambient occlusion.
   uv.x runs up the reeds (the grain), uv.y round them, both in metres. */
export function reedPanel(w, h, n, rand, uOff = 0) {
  const K = 8, pitch = w / n, rr = pitch * 0.5 * 0.96;
  const pos = [], nor = [], uv = [], col = [], idx = [];
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + (i + 0.5) * pitch;
    const tone = 0.9 + rand() * 0.16, uo = uOff + rand() * 1.3, vo = rand() * 0.4;
    const base = pos.length / 3;
    for (let k = 0; k <= K; k++) {
      const th = -Math.PI / 2 + Math.PI * k / K, c = Math.cos(th), s = Math.sin(th);
      const ao = 0.42 + 0.58 * Math.pow(Math.max(c, 0), 0.6);
      for (const y of [-h / 2, h / 2]) {
        pos.push(cx + s * rr, y, c * rr);
        nor.push(s, 0, c);
        uv.push(y + uo, (k / K) * Math.PI * rr + vo);
        col.push(tone * ao, tone * ao, tone * ao);
      }
    }
    for (let k = 0; k < K; k++) { const a = base + k * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    for (const [y, ny] of [[-h / 2, -1], [h / 2, 1]]) {   // flat caps where the reeds end
      const b2 = pos.length / 3;
      pos.push(cx, y, 0); nor.push(0, ny, 0); uv.push(uo, vo); col.push(tone * 0.7, tone * 0.7, tone * 0.7);
      for (let k = 0; k <= K; k++) {
        const th = -Math.PI / 2 + Math.PI * k / K;
        pos.push(cx + Math.sin(th) * rr, y, Math.cos(th) * rr); nor.push(0, ny, 0); uv.push(uo + k * 0.002, vo + 0.004); col.push(tone * 0.85, tone * 0.85, tone * 0.85);
      }
      for (let k = 1; k <= K; k++) idx.push(b2, b2 + k, b2 + k + 1);
    }
  }
  return toGeometry(pos, nor, uv, idx, col);
}

/* A rounded rectangle as a THREE.Path or Shape, centred on (cx, cy). */
export function roundRect(target, cx, cy, w, h, r) {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
  target.moveTo(x0 + r, y0);
  target.lineTo(x1 - r, y0); target.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  target.lineTo(x1, y1 - r); target.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  target.lineTo(x0 + r, y1); target.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  target.lineTo(x0, y0 + r); target.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return target;
}
