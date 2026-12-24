// Procedural textures, baked once on the GPU. Nothing is downloaded.\n// Wood, stone and metal libraries for the Halden vanity, and the tiles of its bathroom.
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
uniform float veinScale, veinAmt, veinWidth, veinSharp, cloudAmt, dir, stretch, speck, crisp, capAmt;
// A vein is where a noise field crosses its middle value. Each vein has a soft halo (veinWidth, veinSharp)
// and, as crisp rises, a sharp core with anti-aliased edges, so close views stay sharp.
void main(){
  vec2 p = vUv * 1.6 + 3.0;
  vec2 q = rot(dir) * p;
  vec2 wq = q + 0.32 * vec2(fbm(q * 1.5 + 10.0, ivec2(0), 5, 60u), fbm(q * 1.5 + 30.0, ivec2(0), 5, 59u));
  float n1 = fbm(vec2(wq.x * veinScale * stretch, wq.y * veinScale) + 5.0, ivec2(0), 7, 61u);
  float d1 = abs(n1 * 2.0 - 1.0);
  float halo = pow(1.0 - smoothstep(0.0, veinWidth, d1), veinSharp);
  float cw = veinWidth * mix(0.16, 0.55, crisp), aa = max(fwidth(d1) * 1.2, 1e-4);
  float core = 1.0 - smoothstep(cw - aa, cw + aa, d1);
  float vary = clamp(fbm(wq * 3.0 + 40.0, ivec2(0), 4, 67u) * 1.5 - 0.1, 0.7, 1.0);   // a vein fades and strengthens along its length
  float v1 = mix(halo, max(core * vary, halo * 0.35), crisp);
  float n2 = fbm(wq * veinScale * 2.3 + 50.0, ivec2(0), 6, 62u);
  float d2 = abs(n2 * 2.0 - 1.0), aa2 = max(fwidth(d2) * 1.2, 1e-4);
  float v2 = mix(pow(1.0 - smoothstep(0.0, veinWidth * 0.6, d2), 2.0) * 0.55, (1.0 - smoothstep(cw * 0.5 - aa2, cw * 0.5 + aa2, d2)) * 0.6, crisp);
  // fine capillary veins
  float n3 = fbm(wq * veinScale * 5.5 + 20.0, ivec2(0), 6, 65u);
  float d3 = abs(n3 * 2.0 - 1.0), aa3 = max(fwidth(d3) * 1.2, 1e-4);
  float cap = (1.0 - smoothstep(0.012 - aa3, 0.012 + aa3, d3)) * smoothstep(0.35, 0.7, fbm(wq * 2.0 + 90.0, ivec2(0), 3, 66u));
  float cloud = fbm(wq * 1.2 + 80.0, ivec2(0), 5, 63u);
  vec3 col = mix(cBase, cBase2, smoothstep(0.3, 0.75, cloud) * cloudAmt);
  col = mix(col, cVein2, clamp(cap * capAmt, 0.0, 1.0));
  col = mix(col, cVein2, clamp(v2 * veinAmt, 0.0, 1.0));
  col = mix(col, cVein, clamp(v1 * veinAmt, 0.0, 1.0));
  col *= 1.0 - speck * 0.5 + speck * vn(p * 700.0, ivec2(0), 64u);
  gl_FragColor = vec4(col, 1.0);
}`;


/* Glazed or stone tiles in a stack bond: count tiles across and up per texture repeat. */
const TILE = /* glsl */`
uniform vec3 cA, cB, cJoint; uniform vec2 count; uniform float joint, glaze;
void main(){
  vec2 p = vUv * count;
  ivec2 tid = ivec2(floor(p)); vec2 tf = fract(p);
  float tr = h2(tid, 81u);
  vec2 q = vUv * 6.0 + vec2(tr * 17.0, tr * 5.0);
  float cloud = fbm(q * 2.0, ivec2(0), 4, 82u);
  vec3 col = mix(cA, cB, clamp(tr * 0.8 + cloud * 0.4 - 0.2, 0.0, 1.0));
  col *= 1.0 + (fbm(q * 9.0, ivec2(0), 3, 83u) - 0.5) * glaze;
  vec2 e = min(tf, 1.0 - tf) / count;
  float j = smoothstep(joint * 0.5, joint, min(e.x, e.y));
  col = mix(cJoint, col, j);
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
const H_PLASTER = /* glsl */`
float H(vec2 uv){
  return fbm(vec2(uv.x * 5.0, uv.y * 9.0), ivec2(5, 9), 5, 51u) + 0.25 * fbm(uv * 48.0, ivec2(48), 2, 52u);
}`;
const H_WEAVE = /* glsl */`
float H(vec2 uv){
  float n = 24.0;
  float a = sin(uv.x * 6.2831853 * n), b = sin(uv.y * 6.2831853 * n);
  float slub = fbm(vec2(uv.x * 4.0, uv.y * 60.0), ivec2(4, 60), 2, 57u);
  return a * b * 0.5 + 0.5 + slub * 0.5;
}`;

/* ---------- finish libraries ---------- */

export const WOODS = {
  oak:     { name: 'Natural White Oak', cDark: '#9c7d58', cMid: '#c4a57c', cLight: '#dcc39c', cStreak: '#a5835c', ringMM: 2.0, taper: 0.002, contrast: 0.5, streakAmt: 0.12, pith: 0.7, fiberAmt: 0.2, figureAmt: 0.05, rayAmt: 0.5, rough: 0.58, coat: 0.06, seed: 41 },
  smoked:  { name: 'Smoked Rift Oak',   cDark: '#2a2019', cMid: '#57463a', cLight: '#74604e', cStreak: '#2e231c', ringMM: 2.0, taper: 0.002, contrast: 0.8, streakAmt: 0.2, pith: 0.7, fiberAmt: 0.28, figureAmt: 0.05, rayAmt: 0.32, rough: 0.6, coat: 0.08, seed: 37 },
  walnut:  { name: 'Black Walnut',      cDark: '#2a1a11', cMid: '#563624', cLight: '#774e31', cStreak: '#2b1c17', ringMM: 4.2, taper: 0.016, contrast: 0.85, streakAmt: 0.7, pith: 0.05, fiberAmt: 0.22, figureAmt: 0.1, rayAmt: 0, rough: 0.46, coat: 0.28, seed: 11 },
  plaster: { name: 'Painted Plaster',   paint: '#e7e0d3', rough: 0.5, coat: 0.12 },
  sage:    { name: 'Painted Sage',      paint: '#8f9a86', rough: 0.5, coat: 0.12 },
  ink:     { name: 'Painted Ink',       paint: '#1f2630', rough: 0.48, coat: 0.14 }
};

export const METALS = {
  brass:  { name: 'Brushed Brass',   color: '#c8a46a', rough: 0.3,  aniso: 0.5,  brush: 0.5, metal: 1 },
  black:  { name: 'Matte Black',     color: '#1b1b1c', rough: 0.62, aniso: 0,    brush: 0.05, metal: 0.3 },
  nickel: { name: 'Polished Nickel', color: '#d9d3c7', rough: 0.07, aniso: 0,    brush: 0.03, metal: 1 },
  bronze: { name: 'Dark Bronze',     color: '#5a4431', rough: 0.42, aniso: 0.45, brush: 0.5, metal: 1 }
};

export const STONES = {
  quartz:  { name: 'White Quartz',    cBase: '#f1efea', cBase2: '#e9e6e0', cVein: '#d9d5cd', cVein2: '#e2ded7', veinScale: 2.0, veinAmt: 0.25, veinWidth: 0.05, veinSharp: 2.0, cloudAmt: 0.5, dir: 0.4, stretch: 0.5, speck: 0.08, crisp: 0, capAmt: 0.08, rough: 0.34 },
  carrara: { name: 'Carrara',         cBase: '#eeede9', cBase2: '#dedcd8', cVein: '#8d9196', cVein2: '#c3c5c7', veinScale: 2.4, veinAmt: 0.6, veinWidth: 0.16, veinSharp: 1.0, cloudAmt: 1.0, dir: 0.55, stretch: 0.55, speck: 0.03, crisp: 0.35, capAmt: 0.3, rough: 0.28 },
  nero:    { name: 'Nero Marquina',   cBase: '#121212', cBase2: '#1e1d1c', cVein: '#e6e2da', cVein2: '#6f6b66', veinScale: 2.6, veinAmt: 0.85, veinWidth: 0.09, veinSharp: 1.5, cloudAmt: 0.6, dir: 0.6, stretch: 0.6, speck: 0.02, crisp: 0.6, capAmt: 0.35, rough: 0.12 },
  viola:   { name: 'Calacatta Viola', cBase: '#f2eee8', cBase2: '#e6ded7', cVein: '#5a1f31', cVein2: '#a07d88', veinScale: 1.8, veinAmt: 0.97, veinWidth: 0.16, veinSharp: 2.0, cloudAmt: 0.45, dir: 0.9, stretch: 0.55, speck: 0.025, crisp: 0.85, capAmt: 0.4, rough: 0.26 }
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
    // a sharp stone close up needs a large texture; phones and small GPUs keep 2048
    const lowMem = typeof navigator !== 'undefined' && ((navigator.deviceMemory && navigator.deviceMemory < 6) || /iPhone|iPad|Android/.test(navigator.userAgent || ''));
    this.huge = renderer.capabilities.maxTextureSize >= 8192 && !lowMem;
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
    const sr = this.huge ? 4096 : (this.big ? 2048 : 1024);
    this.stoneRT = this.target(sr, sr, { srgb: true, wrap: THREE.MirroredRepeatWrapping, repeat: [1 / 1.8, 1 / 1.8] });
    T.wood = this.woodRT.texture; T.stone = this.stoneRT.texture;
    T.woodN = this.normal(512, H_WOOD, [1.5, 5.0], [1 / 0.25, 1 / 0.125], 3);
    T.brushN = this.normal(1024, H_BRUSH, [0.6, 7.0], [1 / 0.12, 1 / 0.06], 5);
    T.knurlN = this.normal(256, H_KNURL, [5.0, 5.0], [1 / 0.016, 1 / 0.016], 7);
    T.plasterN = this.normal(512, H_PLASTER, [6.0, 6.0], [1 / 2.2, 1 / 2.2], 13);
    T.weaveN = this.normal(512, H_WEAVE, [2.5, 2.5], [1 / 0.05, 1 / 0.05], 17);
    // floor: 600 mm limestone tiles. Wall: 75 x 300 mm glazed tiles, stacked upright.
    const fl = this.target(this.big ? 2048 : 1024, this.big ? 2048 : 1024, { srgb: true, repeat: [1 / 2.4, 1 / 2.4] });
    T.floor = this.bake(fl, TILE, { cA: lin('#ebe6dd'), cB: lin('#ddd6ca'), cJoint: lin('#c4bcae'), count: new THREE.Vector2(4, 4), joint: 0.0016, glaze: 0.12, uSeed: 4 });
    const wt = this.target(1024, 1024, { srgb: true, repeat: [1 / 1.2, 1 / 1.2] });
    T.wallTile = this.bake(wt, TILE, { cA: lin('#f6f4ef'), cB: lin('#e9e5dd'), cJoint: lin('#d9d4ca'), count: new THREE.Vector2(16, 4), joint: 0.0012, glaze: 0.16, uSeed: 9 });
    T.outdoor = outdoor();
    return T;
  }
  setWood(key) {
    const w = WOODS[key];
    if (w.paint) return;   // a painted finish has no grain to draw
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
      cloudAmt: s.cloudAmt, dir: s.dir, stretch: s.stretch, speck: s.speck, crisp: s.crisp, capAmt: s.capAmt, uSeed: 6
    });
  }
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
