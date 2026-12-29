// Procedural textures, baked once on the GPU. Nothing is downloaded.
import * as THREE from 'three';
import { mulberry } from './geom.js';

const VS = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const NOISE = /* glsl */`
precision highp float; precision highp int;
varying vec2 vUv;
uniform float uSeed;
uint hu(uint x){ x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float h2(ivec2 p, uint salt){
  uint h = hu(uint(p.x) + 0x9e3779b9u * hu(uint(p.y) + hu(salt + uint(uSeed))));
  return float(h >> 8) * (1.0 / 16777216.0);
}
vec2 h22(ivec2 p, uint salt){
  uint h = hu(uint(p.x) + 0x9e3779b9u * hu(uint(p.y) + hu(salt + uint(uSeed))));
  uint g = hu(h + 0x68bc21ebu);
  return vec2(float(h >> 8), float(g >> 8)) * (1.0 / 16777216.0);
}
ivec2 wrapi(ivec2 p, ivec2 per){
  if(per.x > 0) p.x = (p.x + per.x * 64) % per.x;
  if(per.y > 0) p.y = (p.y + per.y * 64) % per.y;
  return p;
}
float vn(vec2 p, ivec2 per, uint salt){
  vec2 i = floor(p); vec2 f = p - i; ivec2 ip = ivec2(i);
  vec2 w = f*f*f*(f*(f*6.0-15.0)+10.0);
  float a = h2(wrapi(ip, per), salt), b = h2(wrapi(ip + ivec2(1,0), per), salt);
  float c = h2(wrapi(ip + ivec2(0,1), per), salt), d = h2(wrapi(ip + ivec2(1,1), per), salt);
  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
}
float fbm(vec2 p, ivec2 per, int oct, uint salt){
  float s = 0.0, a = 0.5, n = 0.0;
  for(int i = 0; i < 8; i++){
    if(i >= oct) break;
    s += a * vn(p, per, salt + uint(i) * 17u); n += a;
    p *= 2.0; per *= 2; a *= 0.5;
  }
  return s / n;
}
vec2 worley(vec2 p, ivec2 per, uint salt){
  vec2 i = floor(p); vec2 f = p - i; ivec2 ip = ivec2(i);
  float d1 = 9.0, d2 = 9.0;
  for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){
    ivec2 o = ivec2(x, y);
    vec2 r = vec2(o) + h22(wrapi(ip + o, per), salt) - f;
    float d = dot(r, r);
    if(d < d1){ d2 = d1; d1 = d; } else if(d < d2){ d2 = d; }
  }
  return sqrt(vec2(d1, d2));
}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
`;

const NORMAL_MAIN = /* glsl */`
uniform vec2 uStr; uniform float uTexel;
void main(){
  float h = H(vUv), hx = H(vUv + vec2(uTexel, 0.0)), hy = H(vUv + vec2(0.0, uTexel));
  vec3 n = normalize(vec3((h - hx) * uStr.x, (h - hy) * uStr.y, 1.0));
  gl_FragColor = vec4(n * 0.5 + 0.5, 1.0);
}`;

/* ---------- colour shaders ---------- */

const WOOD = /* glsl */`
uniform vec3 cDark, cMid, cLight, cStreak;
uniform float ringMM, taper, contrast, streakAmt, pith, fiberAmt, figureAmt, rayAmt, sizeL, sizeW;
void main(){
  float z = vUv.x * sizeL + 4.0;
  float y = (vUv.y - 0.5) * sizeW;
  float wander = (fbm(vec2(z * 0.8, 2.0), ivec2(0), 3, 1u) - 0.5) * 0.10;
  float yy = y + wander;
  float r = sqrt(pith * pith + yy * yy);
  r += (fbm(vec2(z * 1.6, yy * 9.0 + 40.0), ivec2(0), 4, 2u) - 0.5) * 0.030;
  r += (fbm(vec2(z * 6.0, yy * 30.0 + 70.0), ivec2(0), 3, 3u) - 0.5) * 0.006;
  r -= taper * z;
  float rm = r * 1000.0 / ringMM + 400.0;
  rm += (vn(vec2(rm * 0.35, 0.5), ivec2(0), 4u) - 0.5) * 1.6;
  float ri = floor(rm), rf = rm - ri;
  float rnd = h2(ivec2(int(ri), 7), 5u);
  float late = smoothstep(0.22, 0.9, rf) * (1.0 - smoothstep(0.9, 1.0, rf));
  late = pow(late, 1.35);
  float strength = mix(0.22, 1.0, rnd) * contrast;
  float tone = fbm(vec2(z * 0.9, yy * 6.0 + 20.0), ivec2(0), 4, 7u);
  float fib = vn(vec2(z * 38.0, (y + 2.0) * 1400.0), ivec2(0), 8u) * 0.6
            + vn(vec2(z * 120.0, (y + 2.0) * 2600.0), ivec2(0), 9u) * 0.4;
  vec3 col = mix(cMid, cLight, smoothstep(0.25, 0.8, tone * 0.75 + fib * 0.35));
  col *= 1.0 + (fib - 0.5) * fiberAmt;
  col = mix(col, cDark, clamp(late * strength, 0.0, 1.0));
  float st = fbm(vec2(z * 0.45, rm * 0.11), ivec2(0), 3, 10u);
  st = smoothstep(0.56, 0.74, st) * streakAmt;
  col = mix(col, cStreak, clamp(st * (0.45 + 0.55 * late), 0.0, 1.0));
  float ray = smoothstep(0.80, 0.96, vn(vec2(z * 45.0, (y + 2.0) * 260.0), ivec2(0), 12u));
  col = mix(col, cLight * 1.12, ray * rayAmt);
  float fig = fbm(vec2(z * 9.0, yy * 3.0 + 50.0), ivec2(0), 2, 11u);
  col *= 1.0 + (fig - 0.5) * figureAmt;
  gl_FragColor = vec4(col, 1.0);
}`;

const STONE = /* glsl */`
uniform vec3 cBase, cBase2, cVein, cVein2;
uniform float veinScale, veinAmt, veinWidth, veinSharp, cloudAmt, dir, stretch, speck;
void main(){
  vec2 p = vUv * 1.6 + 3.0;
  vec2 q = rot(dir) * p;
  vec2 wq = q + 0.30 * vec2(fbm(q * 1.5 + 10.0, ivec2(0), 4, 60u), fbm(q * 1.5 + 30.0, ivec2(0), 4, 59u));
  float n1 = fbm(vec2(wq.x * veinScale * stretch, wq.y * veinScale) + 5.0, ivec2(0), 5, 61u);
  float v1 = 1.0 - abs(n1 * 2.0 - 1.0);
  v1 = pow(smoothstep(1.0 - veinWidth, 1.0, v1), veinSharp);
  float n2 = fbm(wq * veinScale * 2.3 + 50.0, ivec2(0), 4, 62u);
  float v2 = pow(smoothstep(1.0 - veinWidth * 0.6, 1.0, 1.0 - abs(n2 * 2.0 - 1.0)), 2.0) * 0.55;
  float cloud = fbm(wq * 1.2 + 80.0, ivec2(0), 4, 63u);
  vec3 col = mix(cBase, cBase2, smoothstep(0.3, 0.75, cloud) * cloudAmt);
  col = mix(col, cVein2, clamp(v2 * veinAmt, 0.0, 1.0));
  col = mix(col, cVein, clamp(v1 * veinAmt, 0.0, 1.0));
  col *= 1.0 - speck * 0.5 + speck * vn(p * 700.0, ivec2(0), 64u);
  gl_FragColor = vec4(col, 1.0);
}`;

const TRAVERTINE = /* glsl */`
uniform vec3 cA, cB, cPit, cJoint; uniform float joints, tiles;
void main(){
  vec2 p = vUv * tiles;
  ivec2 tid = ivec2(floor(p)); vec2 tf = fract(p);
  float tr = h2(tid, 71u);
  vec2 q = tf + vec2(tr * 13.0, tr * 7.0) + 2.0;
  float bands = fbm(vec2(q.x * 1.2, q.y * 22.0), ivec2(0), 4, 72u);
  float cloud = fbm(q * 3.0, ivec2(0), 4, 73u);
  vec3 col = mix(cA, cB, smoothstep(0.25, 0.75, bands * 0.7 + cloud * 0.3));
  col *= mix(0.95, 1.04, tr);
  float pit = smoothstep(0.78, 0.9, vn(vec2(q.x * 70.0, q.y * 260.0), ivec2(0), 74u)) * smoothstep(0.45, 0.7, fbm(q * 9.0, ivec2(0), 2, 75u));
  col = mix(col, cPit, pit * 0.55);
  vec2 e = min(tf, 1.0 - tf);
  float j = smoothstep(0.0009, 0.0024, min(e.x, e.y));
  col = mix(col, mix(cJoint, col, j), joints);
  gl_FragColor = vec4(col, 1.0);
}`;

/* ---------- height fields for normal maps (all periodic) ---------- */

const H_WOOD = /* glsl */`
float H(vec2 uv){
  float f1 = fbm(vec2(uv.x * 6.0, uv.y * 96.0), ivec2(6, 96), 3, 21u);
  float pores = smoothstep(0.78, 0.97, vn(vec2(uv.x * 40.0, uv.y * 256.0), ivec2(40, 256), 22u));
  return f1 * 0.6 - pores * 0.4;
}`;
const H_BRUSH = /* glsl */`
float H(vec2 uv){
  return fbm(vec2(uv.x * 3.0, uv.y * 128.0), ivec2(3, 128), 3, 31u) * 0.7
       + vn(vec2(uv.x * 9.0, uv.y * 340.0), ivec2(9, 340), 32u) * 0.3;
}`;
const H_KNURL = /* glsl */`
float H(vec2 uv){
  vec2 p = uv * 16.0;
  float a = fract(p.x + p.y), b = fract(p.x - p.y + 64.0);
  return min(1.0 - abs(a * 2.0 - 1.0), 1.0 - abs(b * 2.0 - 1.0));
}`;
const H_LEATHER = /* glsl */`
float H(vec2 uv){
  vec2 w = worley(uv * 26.0, ivec2(26), 41u);
  float cells = smoothstep(0.0, 0.42, w.y - w.x);
  return cells * 0.8 + fbm(uv * 64.0, ivec2(64), 2, 42u) * 0.25;
}`;
const H_PLASTER = /* glsl */`
float H(vec2 uv){
  return fbm(vec2(uv.x * 5.0, uv.y * 9.0), ivec2(5, 9), 5, 51u) + 0.25 * fbm(uv * 48.0, ivec2(48), 2, 52u);
}`;
const H_BOUCLE = /* glsl */`
float H(vec2 uv){
  vec2 w = worley(uv * 22.0, ivec2(22), 55u);
  vec2 w2 = worley(uv * 47.0 + 3.0, ivec2(47), 56u);
  return (1.0 - w.x) * 0.7 + (1.0 - w2.x) * 0.4;
}`;
const H_WEAVE = /* glsl */`
float H(vec2 uv){
  float n = 24.0;
  float a = sin(uv.x * 6.2831853 * n), b = sin(uv.y * 6.2831853 * n);
  float slub = fbm(vec2(uv.x * 4.0, uv.y * 60.0), ivec2(4, 60), 2, 57u);
  return a * b * 0.5 + 0.5 + slub * 0.5;
}`;
const H_HOBNAIL = /* glsl */`
float H(vec2 uv){
  vec2 p = uv * vec2(20.0, 10.0);
  p.x += mod(floor(p.y), 2.0) * 0.5;
  float d = length(fract(p) - 0.5);
  return smoothstep(0.40, 0.12, d) + fbm(uv * 80.0, ivec2(80), 2, 58u) * 0.15;
}`;

/* ---------- finish libraries ---------- */

export const WOODS = {
  walnut:    { name: 'Black Walnut',    note: 'American, flat cut',   cDark: '#27170f', cMid: '#523321', cLight: '#724b2e', cStreak: '#281a17', ringMM: 4.2, taper: 0.016, contrast: 0.85, streakAmt: 0.7,  pith: 0.05, fiberAmt: 0.22, figureAmt: 0.10, rayAmt: 0.0,  rough: 0.46, coat: 0.30, seed: 11 },
  canaletto: { name: 'Canaletto Walnut', note: 'European, quarter cut', cDark: '#3c281b', cMid: '#7d5839', cLight: '#a07a52', cStreak: '#3a2a21', ringMM: 5.0, taper: 0.006, contrast: 0.80, streakAmt: 0.9,  pith: 0.16, fiberAmt: 0.20, figureAmt: 0.12, rayAmt: 0.0,  rough: 0.48, coat: 0.25, seed: 23 },
  smoked:    { name: 'Smoked Oak',      note: 'Fumed, open pore',     cDark: '#1e1611', cMid: '#43342a', cLight: '#5e4b3c', cStreak: '#221915', ringMM: 2.6, taper: 0.010, contrast: 0.90, streakAmt: 0.25, pith: 0.10, fiberAmt: 0.30, figureAmt: 0.06, rayAmt: 0.30, rough: 0.58, coat: 0.10, seed: 37 },
  oak:       { name: 'Natural Oak',     note: 'Rift cut, matt oil',   cDark: '#8c6b48', cMid: '#b9976b', cLight: '#d3b68a', cStreak: '#96744f', ringMM: 2.6, taper: 0.008, contrast: 0.60, streakAmt: 0.15, pith: 0.14, fiberAmt: 0.22, figureAmt: 0.06, rayAmt: 0.45, rough: 0.60, coat: 0.05, seed: 41 },
  macassar:  { name: 'Macassar Ebony',  note: 'Striped, high gloss',  cDark: '#120d0b', cMid: '#4b3223', cLight: '#82593a', cStreak: '#0f0b0a', ringMM: 9.0, taper: 0.003, contrast: 1.0,  streakAmt: 1.0,  pith: 0.30, fiberAmt: 0.16, figureAmt: 0.05, rayAmt: 0.0,  rough: 0.30, coat: 0.70, seed: 53 }
};

export const METALS = {
  bronze:    { name: 'Brushed Bronze',   color: '#a8834f', rough: 0.36, aniso: 0.55, brush: 0.55 },
  burnished: { name: 'Burnished Bronze', color: '#6b543c', rough: 0.44, aniso: 0.45, brush: 0.50 },
  brass:     { name: 'Aged Brass',       color: '#c0a05a', rough: 0.40, aniso: 0.50, brush: 0.50 },
  champagne: { name: 'Champagne Gold',   color: '#dcc69a', rough: 0.16, aniso: 0.15, brush: 0.12 },
  nickel:    { name: 'Black Nickel',     color: '#55514d', rough: 0.28, aniso: 0.45, brush: 0.40 },
  // The Salon Open: structural frame finishes. metal is metalness (powder coat is paint, so near 0).
  stainless:  { name: 'Brushed Stainless', color: '#c9ccd0', rough: 0.30, aniso: 0.60, brush: 0.60, metal: 1 },
  mirror:     { name: 'Mirror Stainless',  color: '#e6e8ea', rough: 0.05, aniso: 0.00, brush: 0.02, metal: 1 },
  black:      { name: 'Matte Black',       color: '#1a1b1d', rough: 0.62, aniso: 0.00, brush: 0.00, metal: 0.05 },
  anthracite: { name: 'Anthracite',        color: '#33393d', rough: 0.58, aniso: 0.00, brush: 0.00, metal: 0.05 },
  white:      { name: 'Pure White',        color: '#efeae0', rough: 0.45, aniso: 0.00, brush: 0.00, metal: 0.0 },
  pcbronze:   { name: 'Champagne Bronze',  color: '#b39a72', rough: 0.40, aniso: 0.10, brush: 0.05, metal: 0.65 },
  darkbronze: { name: 'Dark Bronze',       color: '#4d3d2e', rough: 0.45, aniso: 0.10, brush: 0.05, metal: 0.6 }
};

export const STONES = {
  taj:    { name: 'Taj Mahal',       note: 'Quartzite, honed', cBase: '#eadfcb', cBase2: '#d8c7a8', cVein: '#b28b55', cVein2: '#9a8468', veinScale: 2.6, veinAmt: 0.7, veinWidth: 0.16, veinSharp: 1.3, cloudAmt: 0.9, dir: 0.45, stretch: 0.35, speck: 0.05, rough: 0.30 },
  viola:  { name: 'Calacatta Viola', note: 'Marble, honed',    cBase: '#efeae3', cBase2: '#e2d9d2', cVein: '#5b2334', cVein2: '#a88690', veinScale: 2.2, veinAmt: 0.90, veinWidth: 0.13, veinSharp: 1.6, cloudAmt: 0.5, dir: 0.9,  stretch: 0.55, speck: 0.03, rough: 0.26 },
  nero:   { name: 'Nero Marquina',   note: 'Marble, polished', cBase: '#131313', cBase2: '#1d1c1b', cVein: '#ebe8e1', cVein2: '#8f8b84', veinScale: 3.2, veinAmt: 0.95, veinWidth: 0.05, veinSharp: 2.4, cloudAmt: 0.6, dir: 0.6,  stretch: 0.6,  speck: 0.02, rough: 0.12 },
  verde:  { name: 'Verde Alpi',      note: 'Marble, polished', cBase: '#173a2d', cBase2: '#0c221a', cVein: '#cfe0cf', cVein2: '#3f7a5c', veinScale: 4.6, veinAmt: 0.85, veinWidth: 0.07, veinSharp: 1.8, cloudAmt: 0.9, dir: 0.2,  stretch: 0.8,  speck: 0.03, rough: 0.14 }
};

const lin = (hex) => new THREE.Color(hex);

export class TextureLab {
  constructor(renderer) {
    this.r = renderer;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.big = renderer.capabilities.maxTextureSize >= 4096;
  }
  target(w, h, { srgb = false, wrap = THREE.RepeatWrapping, repeat = [1, 1] } = {}) {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      depthBuffer: false, stencilBuffer: false, generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: wrap, wrapT: wrap, anisotropy: this.aniso,
      colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
    });
    rt.texture.repeat.set(repeat[0], repeat[1]);
    return rt;
  }
  bake(rt, frag, uniforms = {}) {
    const u = { uSeed: { value: 1 } };
    for (const k in uniforms) u[k] = { value: uniforms[k] };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: NOISE + frag, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    this.quad.material = mat;
    const prev = this.r.getRenderTarget();
    this.r.setRenderTarget(rt);
    this.r.render(this.scene, this.cam);
    this.r.setRenderTarget(prev);
    mat.dispose();
    return rt.texture;
  }
  normal(size, H, str, repeat, seed = 1) {
    const rt = this.target(size, size, { repeat });
    return this.bake(rt, H + NORMAL_MAIN, { uStr: new THREE.Vector2(str[0], str[1]), uTexel: 1 / size, uSeed: seed });
  }
  init() {
    const T = this.T = {};
    this.woodRT = this.target(this.big ? 2048 : 1024, 1024, { srgb: true, wrap: THREE.MirroredRepeatWrapping, repeat: [1 / 1.6, 1 / 0.6] });
    this.stoneRT = this.target(1024, 1024, { srgb: true, wrap: THREE.MirroredRepeatWrapping, repeat: [1 / 1.8, 1 / 1.8] });
    T.wood = this.woodRT.texture; T.stone = this.stoneRT.texture;
    T.woodN = this.normal(512, H_WOOD, [1.5, 5.0], [1 / 0.25, 1 / 0.125], 3);
    T.brushN = this.normal(1024, H_BRUSH, [0.6, 7.0], [1 / 0.12, 1 / 0.06], 5);
    T.knurlN = this.normal(256, H_KNURL, [5.0, 5.0], [1 / 0.016, 1 / 0.016], 7);
    T.leatherN = this.normal(512, H_LEATHER, [3.0, 3.0], [1 / 0.045, 1 / 0.045], 9);
    T.plasterN = this.normal(512, H_PLASTER, [6.0, 6.0], [1 / 2.2, 1 / 2.2], 13);
    T.boucleN = this.normal(512, H_BOUCLE, [3.5, 3.5], [1 / 0.14, 1 / 0.14], 15);
    T.weaveN = this.normal(512, H_WEAVE, [2.5, 2.5], [1 / 0.05, 1 / 0.05], 17);
    T.hobnailN = this.normal(512, H_HOBNAIL, [5.0, 5.0], [1 / 0.12, 1 / 0.12], 19);
    const fl = this.target(this.big ? 2048 : 1024, this.big ? 2048 : 1024, { srgb: true, repeat: [1 / 2.4, 1 / 2.4] });
    T.floor = this.bake(fl, TRAVERTINE, { cA: lin('#d8cbb3'), cB: lin('#c6b596'), cPit: lin('#a8946f'), cJoint: lin('#9d8f78'), joints: 1, tiles: 2, uSeed: 4 });
    const tv = this.target(1024, 1024, { srgb: true, wrap: THREE.MirroredRepeatWrapping, repeat: [1 / 1.4, 1 / 1.4] });
    T.travertine = this.bake(tv, TRAVERTINE, { cA: lin('#dccfb6'), cB: lin('#c3b08e'), cPit: lin('#a08a66'), cJoint: lin('#000000'), joints: 0, tiles: 1, uSeed: 8 });
    T.art = artwork();
    T.outdoor = outdoor();
    return T;
  }
  setWood(key) {
    const w = WOODS[key];
    this.bake(this.woodRT, WOOD, {
      cDark: lin(w.cDark), cMid: lin(w.cMid), cLight: lin(w.cLight), cStreak: lin(w.cStreak),
      ringMM: w.ringMM, taper: w.taper, contrast: w.contrast, streakAmt: w.streakAmt, pith: w.pith,
      fiberAmt: w.fiberAmt, figureAmt: w.figureAmt, rayAmt: w.rayAmt, sizeL: 1.6, sizeW: 0.6, uSeed: w.seed
    });
  }
  setStone(key) {
    const s = STONES[key];
    this.bake(this.stoneRT, STONE, {
      cBase: lin(s.cBase), cBase2: lin(s.cBase2), cVein: lin(s.cVein), cVein2: lin(s.cVein2),
      veinScale: s.veinScale, veinAmt: s.veinAmt, veinWidth: s.veinWidth, veinSharp: s.veinSharp,
      cloudAmt: s.cloudAmt, dir: s.dir, stretch: s.stretch, speck: s.speck, uSeed: 6
    });
  }
}

/* An original abstract canvas for the wall: layered fields of plaster, ochre and umber. */
function artwork() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 512;
  const x = c.getContext('2d'), R = mulberry(77);
  x.fillStyle = '#e4dac8'; x.fillRect(0, 0, 768, 512);
  const pal = ['#d7c7ab', '#bfa57c', '#8d6e49', '#3a322b', '#f1eadc', '#a98e69', '#5e5347', '#c9b592', '#efe6d6'];
  for (let i = 0; i < 26; i++) {
    const w = 80 + R() * 260, h = 60 + R() * 220, px = R() * 768 - w * 0.3, py = R() * 512 - h * 0.3;
    x.fillStyle = pal[Math.floor(R() * pal.length)];
    for (let k = 0; k < 7; k++) {
      x.globalAlpha = 0.16 + R() * 0.16;
      x.fillRect(px + (R() - 0.5) * 14, py + (R() - 0.5) * 14, w + (R() - 0.5) * 20, h + (R() - 0.5) * 20);
    }
  }
  x.globalAlpha = 0.9; x.fillStyle = '#2c2621'; x.fillRect(420, 250, 150, 120);
  x.globalAlpha = 0.85; x.fillStyle = '#efe7d8'; x.fillRect(120, 70, 210, 150);
  x.globalAlpha = 0.8; x.fillStyle = '#b3935f'; x.fillRect(60, 300, 240, 130);
  for (let i = 0; i < 5000; i++) {
    x.globalAlpha = 0.05 + R() * 0.06; x.fillStyle = R() > 0.5 ? '#ffffff' : '#3a2f25';
    x.fillRect(R() * 768, R() * 512, 1 + R() * 14, 1);
  }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/* A soft, bright view for beyond the glazing: sky, haze and a line of trees. */
function outdoor() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d'), R = mulberry(5);
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#cfe0ee'); g.addColorStop(0.42, '#f1efe6'); g.addColorStop(0.58, '#e6e3d0'); g.addColorStop(1, '#e9dfca');
  x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) {
    const px = R() * 512, py = 118 + R() * 44, rad = 14 + R() * 34;
    const gr = x.createRadialGradient(px, py, 0, px, py, rad);
    const cols = ['120,138,96', '146,158,112', '98,120,88', '168,176,132'];
    const cc = cols[Math.floor(R() * cols.length)];
    gr.addColorStop(0, `rgba(${cc},0.55)`); gr.addColorStop(1, `rgba(${cc},0)`);
    x.fillStyle = gr; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
