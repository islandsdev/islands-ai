// Material library: every finish on the vanity, its styling and its rooms.
import * as THREE from 'three';
import { WOODS, METALS, STONES } from './textures.js';

const V2 = (a, b = a) => new THREE.Vector2(a, b);
const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

export function makeMaterials(T) {
  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const B = (o) => new THREE.MeshBasicMaterial(o);
  const M = { T };

  // --- the vanity ---
  M.wood = P({ map: T.wood, normalMap: T.woodN, normalScale: V2(0.24), roughness: 0.5, clearcoat: 0.1, clearcoatRoughness: 0.4 });
  M.reed = P({ map: T.wood, normalMap: T.woodN, normalScale: V2(0.24), roughness: 0.52, clearcoat: 0.1, clearcoatRoughness: 0.4, vertexColors: true });
  M.carcass = S({ color: 0xd9c4a2, roughness: 0.7, envMapIntensity: 0.5 });          // the inside: maple veneer
  M.drawerBox = S({ color: 0xcfb48c, roughness: 0.62, envMapIntensity: 0.55 });      // solid white oak boxes
  M.shadow = S({ color: 0x0f0d0b, roughness: 0.95, envMapIntensity: 0.1 });
  M.plinth = S({ color: 0x262321, roughness: 0.8, envMapIntensity: 0.3 });
  M.cleat = S({ color: 0x55585b, metalness: 0.8, roughness: 0.45 });

  M.metal = P({ color: 0xc8a46a, metalness: 1, roughness: 0.3, normalMap: T.brushN, normalScale: V2(0.5), anisotropy: 0.5, anisotropyRotation: Math.PI / 2 });
  M.knurl = P({ color: 0xc8a46a, metalness: 1, roughness: 0.3, normalMap: T.knurlN, normalScale: V2(1.2) });

  M.stone = P({ map: T.stone, roughness: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.25, side: THREE.DoubleSide });
  M.basin = P({ color: 0xf5f3ee, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
  M.chrome = S({ color: 0xdfe1e4, metalness: 1, roughness: 0.12 });
  M.water = S({ color: 0x0b0b0b, roughness: 0.9 });

  // --- styling ---
  M.towel = P({ color: 0xf1ece2, roughness: 1, normalMap: T.weaveN, normalScale: V2(0.9), sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xffffff) });
  M.towelAlt = P({ color: 0xc9b9a0, roughness: 1, normalMap: T.weaveN, normalScale: V2(0.9), sheen: 0.5, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xfff4e0) });
  M.amber = P({ color: 0x6b3a12, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  M.ceramic = S({ color: 0x3a2f27, roughness: 0.55 });
  M.stoneware = S({ color: 0xe4ddd1, roughness: 0.75 });
  M.leaf = S({ color: 0x5f6e4a, roughness: 0.8, side: THREE.DoubleSide });
  M.twig = S({ color: 0x4a3c2e, roughness: 0.9 });
  M.tray = S({ color: 0x1e1c1a, roughness: 0.5 });
  M.pot = S({ color: 0x9a8f83, roughness: 0.8 });

  // --- drawing ---
  M.clay = S({ color: 0xf1ede5, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  M.clayMetal = S({ color: 0xb9b2a6, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  M.clayStone = S({ color: 0xdcd6cb, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide });
  M.edge = new THREE.LineBasicMaterial({ color: 0x2b2622, transparent: true, opacity: 0.78 });
  M.dim = new THREE.LineBasicMaterial({ color: 0x23343b });

  // --- rooms ---
  M.floor = S({ map: T.floor, roughness: 0.42 });
  M.wallTile = P({ map: T.wallTile, roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.12 });
  M.plaster = S({ color: 0xf2efea, roughness: 0.95, normalMap: T.plasterN, normalScale: V2(0.3) });
  M.ceiling = S({ color: 0xf7f5f1, roughness: 1 });
  M.frame = S({ color: 0x2a2826, metalness: 0.6, roughness: 0.45 });
  M.sill = S({ color: 0xe8e2d6, roughness: 0.6 });
  // a mirror reflects the room's own captured light (scene.environment), lifted by a faint sheen so it never reads as wall
  M.mirror = S({ color: 0xe9eeef, metalness: 1, roughness: 0.02, emissiveMap: mirrorSheen(), emissive: new THREE.Color(0x2a2f30) });
  M.mirrorEdge = B({ color: hdr(0xf4f7f7, 1.05), transparent: true, opacity: 0.85 });
  M.door = S({ color: 0x8a6a4a, roughness: 0.55 });
  M.globe = B({ color: hdr(0xfff3e2, 1.6) });
  M.downlight = B({ color: hdr(0xfff6ea, 2.2) });
  M.outdoor = B({ map: T.outdoor, color: hdr(0xffffff, 2.2) });
  M.terrace = B({ color: hdr(0xe9e4d8, 1.7) });
  M.cyc = S({ color: 0xd8d3ca, roughness: 0.96 });
  M.showWall = S({ color: 0xe9e5de, roughness: 0.92, normalMap: T.plasterN, normalScale: V2(0.2) });
  M.softbox = B({ color: hdr(0xffffff, 2.4) });
  M.softboxSide = B({ color: hdr(0xfff6ea, 1.1) });

  return M;
}

/* A mirror is drawn as soft daylight and a faint sheen, not as a true reflection. */
function mirrorSheen() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#9aa2a3'); g.addColorStop(1, '#5c6364');
  x.fillStyle = g; x.fillRect(0, 0, 256, 512);
  const s = x.createLinearGradient(0, 512, 256, 0);
  s.addColorStop(0.34, 'rgba(255,255,255,0)'); s.addColorStop(0.46, 'rgba(255,255,255,0.9)'); s.addColorStop(0.5, 'rgba(255,255,255,0.15)'); s.addColorStop(0.56, 'rgba(255,255,255,0.7)'); s.addColorStop(0.64, 'rgba(255,255,255,0)');
  x.fillStyle = s; x.fillRect(0, 0, 256, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function applyWood(M, lab, key) {
  const w = WOODS[key];
  lab.setWood(key);
  for (const m of [M.wood, M.reed]) {
    if (w.paint) { m.map = null; m.color.set(w.paint); m.normalScale.setScalar(0.04); }
    else { m.map = M.T.wood; m.color.set(0xffffff); m.normalScale.setScalar(0.24); }
    m.roughness = w.rough; m.clearcoat = w.coat;
    m.needsUpdate = true;
  }
}

export function applyMetal(M, key) {
  const f = METALS[key], c = new THREE.Color(f.color);
  for (const m of [M.metal, M.knurl]) { m.color.copy(c); m.metalness = f.metal; }
  M.metal.roughness = f.rough; M.metal.anisotropy = f.aniso; M.metal.normalScale.setScalar(f.brush);
  M.knurl.roughness = Math.max(0.12, f.rough - 0.04);
}

export function applyStone(M, lab, key) {
  const s = STONES[key];
  lab.setStone(key);
  M.stone.roughness = s.rough;
  M.stone.clearcoat = s.rough < 0.2 ? 0.6 : 0.25;
  M.stone.clearcoatRoughness = s.rough < 0.2 ? 0.08 : 0.25;
}
