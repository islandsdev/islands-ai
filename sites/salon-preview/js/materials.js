// Material library: every finish on the piece, its styling and its rooms.
import * as THREE from 'three';
import { WOODS, METALS, STONES } from './textures.js';

const V2 = (a, b = a) => new THREE.Vector2(a, b);
const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

export function makeMaterials(T) {
  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const B = (o) => new THREE.MeshBasicMaterial(o);
  const M = {};

  // --- the piece ---
  M.wood = P({ map: T.wood, normalMap: T.woodN, normalScale: V2(0.26), roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  M.reed = P({ map: T.wood, normalMap: T.woodN, normalScale: V2(0.26), roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.34, vertexColors: true });
  M.woodCore = S({ color: 0x0d0906, roughness: 0.95, envMapIntensity: 0.1 });
  M.tambourBack = S({ color: 0x150e09, roughness: 0.95, envMapIntensity: 0.12, side: THREE.DoubleSide });
  M.woodInner = S({ map: T.wood, color: 0x57483e, roughness: 0.75, envMapIntensity: 0.12, side: THREE.BackSide });
  M.woodDark = S({ map: T.wood, color: 0x6a5a4e, roughness: 0.7, envMapIntensity: 0.2 });
  M.oak = S({ color: 0xb89468, roughness: 0.62, envMapIntensity: 0.6 });
  M.suede = P({ color: 0x4d3f33, roughness: 1, sheen: 0.8, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xb8a48c), envMapIntensity: 0.4 });

  M.metal = P({ color: 0xa8834f, metalness: 1, roughness: 0.36, normalMap: T.brushN, normalScale: V2(0.55), anisotropy: 0.55, anisotropyRotation: Math.PI / 2 });
  M.knurl = P({ color: 0xa8834f, metalness: 1, roughness: 0.34, normalMap: T.knurlN, normalScale: V2(1.3) });
  M.metalDark = S({ color: 0x3a2c1c, metalness: 1, roughness: 0.55, envMapIntensity: 0.5 });
  M.liner = P({ color: 0xa8834f, metalness: 1, roughness: 0.44, normalMap: T.brushN, normalScale: V2(0.3), envMapIntensity: 0.3 });

  M.stone = P({ map: T.stone, roughness: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.25 });
  M.leather = P({ color: 0x8a4c25, roughness: 0.5, normalMap: T.leatherN, normalScale: V2(0.7), sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xe2aa7a) });
  M.thread = S({ color: 0xdcc7a2, roughness: 0.85 });
  M.rubber = S({ color: 0x1a1918, roughness: 0.72 });
  M.led = B({ color: hdr(0xffc089, 5) });

  // --- styling ---
  M.porcelain = P({ color: 0xf3efe6, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 });
  M.castIron = S({ color: 0x1b1b1c, roughness: 0.6, metalness: 0.55, normalMap: T.hobnailN, normalScale: V2(1.0) });
  M.ironPlain = S({ color: 0x1b1b1c, roughness: 0.55, metalness: 0.55 });
  M.steel = S({ color: 0xd9dbde, metalness: 1, roughness: 0.13 });
  M.steelBrushed = S({ color: 0xc9cbce, metalness: 1, roughness: 0.3, normalMap: T.brushN, normalScale: V2(0.35) });
  M.black = S({ color: 0x141414, roughness: 0.48, metalness: 0.25 });
  M.blackDeep = S({ color: 0x050505, roughness: 0.9, envMapIntensity: 0.2 });
  M.coffee = S({ color: 0x2a160b, roughness: 0.12 });
  M.linen = S({ color: 0xe6dccb, roughness: 1, normalMap: T.weaveN, normalScale: V2(0.8) });
  M.dial = S({ color: 0xf5f2ea, roughness: 0.4 });

  // --- drawing ---
  M.clay = S({ color: 0xf1ede5, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  M.clayMetal = S({ color: 0xb9b2a6, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  M.clayStone = S({ color: 0xdcd6cb, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  M.edge = new THREE.LineBasicMaterial({ color: 0x2b2622, transparent: true, opacity: 0.78 });
  M.dim = new THREE.LineBasicMaterial({ color: 0x14342a });

  // --- rooms ---
  M.floor = S({ map: T.floor, roughness: 0.36 });
  M.plaster = S({ color: 0xd3c8b7, roughness: 0.95, normalMap: T.plasterN, normalScale: V2(0.35) });
  M.ceiling = S({ color: 0xece6da, roughness: 1 });
  M.frame = S({ color: 0x4a3a2a, metalness: 0.9, roughness: 0.42 });
  M.curtain = S({ color: 0xf4eee2, roughness: 1, transparent: true, opacity: 0.62, side: THREE.DoubleSide, emissive: new THREE.Color(0xfff1dc), emissiveIntensity: 0.4, depthWrite: false });
  M.boucle = P({ color: 0xe9e2d5, roughness: 1, normalMap: T.boucleN, normalScale: V2(1.5), sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xffffff) });
  M.boucleDeep = P({ color: 0xcfc2ab, roughness: 1, normalMap: T.boucleN, normalScale: V2(1.5), sheen: 0.5, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xfff4e0) });
  M.rug = S({ color: 0xd7ccb9, roughness: 1, normalMap: T.weaveN, normalScale: V2(1.1) });
  M.travBlock = S({ map: T.travertine, roughness: 0.5 });
  M.art = S({ map: T.art, roughness: 0.92 });
  M.outdoor = B({ map: T.outdoor, color: hdr(0xffffff, 2.2) });
  M.terrace = B({ color: hdr(0xe9dcc4, 1.7) });
  M.shade = S({ color: 0xefe3cf, roughness: 1, emissive: new THREE.Color(0xffd3a0), emissiveIntensity: 0.5, side: THREE.DoubleSide });
  M.cove = B({ color: hdr(0xfff0dc, 1.2) });
  M.ceramic = S({ color: 0x3a2f27, roughness: 0.55 });
  M.leaf = S({ color: 0x6d7a55, roughness: 0.8, side: THREE.DoubleSide });
  M.twig = S({ color: 0x4a3c2e, roughness: 0.9 });
  M.bookA = S({ color: 0xe7dfd0, roughness: 0.8 });
  M.bookB = S({ color: 0x2f2a26, roughness: 0.7 });
  M.cyc = S({ color: 0xcfc9bf, roughness: 0.96 });
  M.softbox = B({ color: hdr(0xffffff, 2.4) });
  M.softboxSide = B({ color: hdr(0xfff6ea, 1.1) });

  return M;
}

export function applyWood(M, lab, key) {
  const w = WOODS[key];
  lab.setWood(key);
  for (const m of [M.wood, M.reed]) { m.roughness = w.rough; m.clearcoat = w.coat; m.clearcoatRoughness = key === 'macassar' ? 0.12 : 0.3; }
}

export function applyMetal(M, key) {
  const f = METALS[key], c = new THREE.Color(f.color);
  for (const m of [M.metal, M.knurl, M.liner]) { m.color.copy(c); m.metalness = f.metal ?? 1; }
  M.metal.roughness = f.rough; M.metal.anisotropy = f.aniso; M.metal.normalScale.setScalar(f.brush);
  M.knurl.roughness = Math.max(0.2, f.rough - 0.04);
  M.liner.roughness = f.rough + 0.08; M.liner.normalScale.setScalar(f.brush * 0.55); M.liner.color.multiplyScalar(0.86);
  M.metalDark.color.copy(c).multiplyScalar(0.3);
}

export function applyStone(M, lab, key) {
  const s = STONES[key];
  if (!s) return;   // a solid oak top is wood, not stone
  lab.setStone(key);
  M.stone.roughness = s.rough;
  M.stone.clearcoat = s.rough < 0.2 ? 0.6 : 0.25;
  M.stone.clearcoatRoughness = s.rough < 0.2 ? 0.08 : 0.25;
}
