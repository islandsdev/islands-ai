// Halden: the 3D viewer. It has no page UI of its own; the page drives it through the object this returns.
// It draws only when something changes, so it is gentle on a phone.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TextureLab } from './textures.js';
import { makeMaterials, applyWood, applyMetal, applyStone } from './materials.js';
import { buildVanity, disposeTree } from './vanity.js';
import { buildProps, disposeProps } from './props.js';
import { buildBathroom, buildStudio, buildTechnical } from './rooms.js';

const DEFAULTS = {
  view: 'studio', wood: 'oak', metal: 'brass', top: 'quartz',
  W: 610, H: 864, D: 533, sinks: 1, sink: 'undermount', layout: 'mixed', fronts: 'slab', base: 'plinth',
  styling: true, mood: 'morning', explode: 1, open: false, spin: false, cam: 'hero'
};

/* createViewer({ canvas, stage, labels, initial, test, motion, dpr, onInfo, onInteract })
   canvas: the <canvas> to draw on.   stage: the element whose size the canvas follows.
   labels: an element laid over the canvas for dimension labels and the names of the parts.
   test: for the checks. Nothing moves by itself and each picture is drawn on request, unless motion is also set,
   in which case everything animates as it does for a visitor and the checks can still look inside.
   Returns { state, set, flyTo, setActive, test }. Throws if WebGL 2 is not available. */
export function createViewer({ canvas, stage: stageEl, labels: labelsEl, initial = {}, test = false, motion = false, dpr = null, onInfo = () => {}, onInteract = () => {} }) {
  const TEST = !!test, STILL = TEST && !motion;
  const state = { ...DEFAULTS, ...initial };

  let renderer, scene, camera, controls, lab, M, key, hemi, pmrem, cubeRT, cubeCam, envRT = null;
  let rooms, stage, piece = null, props = null;
  let cw = 2, ch = 2, dirty = true, shadowsDirty = true, userMoved = false, active = true, raf = 0;
  let explodeNow = 0, explodeTarget = 0, sunReach = 5.2;
  const MAX_DIST = 7.5, MAX_DIST_APART = 13;   // how far the camera may pull back; further when the piece is taken apart
  const viewMax = () => (state.view === 'exploded' ? MAX_DIST_APART : MAX_DIST);
  const invalidate = () => { dirty = true; };

  /* ---------- tweens ---------- */
  const tweens = new Set();
  const ease = (k) => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tween(dur, fn, done) {
    if (STILL || dur <= 0 || calm()) { fn(1); if (done) done(); return null; }   // no travel for a visitor who asked for less motion
    const t = { t0: performance.now(), dur, fn, done }; tweens.add(t); return t;
  }
  function runTweens(now) {
    let any = false;
    for (const t of [...tweens]) {
      const k = Math.min(1, Math.max(0, (now - t.t0) / t.dur));
      t.fn(ease(k)); any = true;
      if (k >= 1) { tweens.delete(t); if (t.done) t.done(); }
    }
    return any;
  }

  /* ---------- boot ---------- */
  function boot() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
    if (!renderer.capabilities.isWebGL2) throw new Error('WebGL 2 is not available');
    renderer.setPixelRatio(dpr || Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(30, 1, 0.03, 90);
    camera.position.set(3, 1.6, 4);
    controls = new OrbitControls(camera, canvas);
    Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, rotateSpeed: 0.7, zoomSpeed: 0.9, panSpeed: 0.7,
      minDistance: 0.28, maxDistance: MAX_DIST, minPolarAngle: 0.04, maxPolarAngle: Math.PI * 0.497, autoRotateSpeed: 0.7 });
    controls.target.set(0, 0.5, 0);
    controls.addEventListener('start', () => { userMoved = true; if (camTw) { tweens.delete(camTw); camTw = null; } capDistance(); onInteract(); });
    controls.addEventListener('end', capDistance);

    lab = new TextureLab(renderer);
    const T = lab.init();
    M = makeMaterials(T);
    applyWood(M, lab, state.wood); applyMetal(M, state.metal); applyStone(M, lab, state.top);

    // one shadow-casting key light serves as the sun, a ceiling spot or a studio key
    key = new THREE.SpotLight(0xffffff, 8, 0, 0.12, 0.1, 0);
    key.castShadow = true;
    const roomy = renderer.capabilities.maxTextureSize >= 16384 && !(navigator.deviceMemory && navigator.deviceMemory < 6);
    const sm = roomy ? 4096 : 2048;
    sunReach = sm === 4096 ? 5.2 : 4.5;
    key.shadow.mapSize.set(sm, sm);
    key.shadow.bias = -0.00015; key.shadow.normalBias = 0.012;
    hemi = new THREE.HemisphereLight(0xfff4e6, 0xb9a88f, 0.22);
    scene.add(key, key.target, hemi);

    rooms = { residence: buildBathroom(M), studio: buildStudio(M), technical: buildTechnical() };
    scene.add(rooms.residence.group, rooms.studio.group, rooms.technical.group);

    stage = new THREE.Group(); scene.add(stage);

    pmrem = new THREE.PMREMGenerator(renderer);
    cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
    cubeCam = new THREE.CubeCamera(0.05, 80, cubeRT);
    cubeCam.children.forEach((c) => c.layers.enable(1));   // the reflection probe also sees the studio softboxes on layer 1
    scene.add(cubeCam);

    initContact();
    scene.add(dimGroup);
    resize();
    rebuild();
    applyView(true);
    new ResizeObserver(resize).observe(stageEl);
    bindTap();
    // the names are measured in the page's own typeface: measure again once it has arrived
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { for (const k in partLabels) partLabels[k].w = 0; invalidate(); });
  }

  /* ---------- size, lens ---------- */
  function setFov() {
    const h = THREE.MathUtils.degToRad({ residence: 30, studio: 27, technical: 15, exploded: 27 }[state.view]);
    const v = camera.aspect < 1.25 ? 2 * Math.atan(Math.tan(h / 2) / camera.aspect) : h * (camera.aspect < 1.7 ? 1.05 : 0.95);
    camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(v), 8, 46);
    camera.updateProjectionMatrix();
  }
  function resize() {
    const r = stageEl.getBoundingClientRect();
    const w = Math.max(2, Math.round(r.width)), h = Math.max(2, Math.round(r.height));
    if (w === cw && h === ch) return;
    cw = w; ch = h;
    for (const k in partLabels) partLabels[k].w = 0;   // the names change size with the stage
    stageEl.toggleAttribute('data-low', lowStage());   // the page moves the slider to the side on a stage this short
    renderer.setSize(w, h, false);
    camera.aspect = w / h; setFov();
    setLens(lens[0], lens[1]);   // the shift is counted in pixels of the stage as it now is
    if (piece) {
      applyExplode(explodeNow);
      if (!userMoved) flyTo(state.cam, 0);
      else if (state.view === 'exploded') { const sh = explodedPose().shift; lensTo(sh[0], sh[1], 0); }   // the visitor's own view is kept, moved to the middle of the new free area
      controls.update(); dirty = false; render();
    }
  }
  function fitDist(rad) {
    const v = THREE.MathUtils.degToRad(camera.fov), h = 2 * Math.atan(Math.tan(v / 2) * camera.aspect);
    return rad / Math.sin(Math.min(v, h) / 2);
  }

  /* ---------- the piece ---------- */
  let rebuildQueued = false;
  function queueRebuild() {
    if (STILL) { rebuild(); return; }
    if (rebuildQueued) return;
    rebuildQueued = true;
    requestAnimationFrame(() => { rebuildQueued = false; rebuild(); });
  }
  function rebuild() {
    // a drawer or door caught mid-move carries on to where it was going
    const open = piece ? piece.drawers.map(d => d.userData.goal ?? d.userData.open) : [];
    if (piece) {
      piece.drawers.forEach((d) => { if (d.userData.tw) tweens.delete(d.userData.tw); });
      stage.remove(piece.root); disposeTree(piece.root);
    }
    if (props) { stage.remove(props); disposeProps(props); }
    piece = buildVanity({ W: state.W / 1000, D: state.D / 1000, H: state.H / 1000, sinks: state.sinks, sink: state.sink, layout: state.layout, fronts: state.fronts, base: state.base }, M);
    stage.add(piece.root);
    props = buildProps(M, piece); stage.add(props);
    rooms.residence.layout(piece); rooms.studio.layout(piece);
    measureParts();
    piece.drawers.forEach((d, i) => { d.userData.open = d.userData.goal = open[i] ?? (state.open ? 1 : 0); place(d); });
    applyExplode(explodeNow);
    if (state.view === 'technical') tech(true);
    showProps(); buildDims(); buildLabels();
    onInfo({ W: state.W, D: state.D, H: state.H });
    if (!userMoved && !STILL) flyTo(state.cam, 0);
    shadowsDirty = true; invalidate();
  }
  function showProps() {
    // not in the drawing, not while the piece is apart, and not until it has come back together
    const on = state.styling && state.view !== 'technical' && state.view !== 'exploded' && explodeNow < 0.001;
    if (props) props.visible = on;
    rooms.studio.wall.visible = state.view === 'studio';
  }
  /* ---------- taking the piece apart ---------- */
  const spread = () => (camera.aspect < 1 ? 0.6 : 1);   // a tall stage has less room sideways
  function applyExplode(f) {
    explodeNow = f;
    const lat = spread();
    for (const k in piece.parts) { const p = piece.parts[k], e = p.userData.explode; p.position.set(e.x * f * lat, e.y * f, e.z * f * lat); }
    for (const p of piece.pulls) p.position.z = p.userData.z0 + p.userData.xo * f * lat;   // the pulls stand off their fronts
    key.shadow.intensity = 1 - 0.7 * f;   // parts in mid-air throw shadows far across the floor: let them fade as the piece opens
  }
  let expTw = null;
  function explodeTo(to, dur) {
    if (expTw) { tweens.delete(expTw); expTw = null; }   // one move at a time, or two would fight over the parts
    const from = explodeNow;
    if (from === to) return;
    expTw = tween(dur, (k) => { applyExplode(from + (to - from) * k); shadowsDirty = true; invalidate(); }, () => { expTw = null; showProps(); shadowsDirty = true; invalidate(); });
  }
  /* The box each part fills when the piece is whole and its drawers are shut. The exploded framing is worked out from these. */
  const partBoxes = {};
  function measureParts() {
    for (const k in partBoxes) delete partBoxes[k];
    for (const k in piece.parts) piece.parts[k].position.set(0, 0, 0);
    piece.root.updateMatrixWorld(true);
    for (const k in piece.parts) { const b = new THREE.Box3().setFromObject(piece.parts[k]); if (!b.isEmpty()) partBoxes[k] = b; }
  }

  /* ---------- drawing mode: clay and edges ---------- */
  function tech(on) {
    piece.root.traverse(o => {
      if (!o.isMesh) return;
      if (on) {
        if (!o.userData.mat) o.userData.mat = o.material;
        const om = o.userData.mat;
        o.material = (om === M.metal || om === M.knurl || om === M.cleat) ? M.clayMetal : (om === M.stone || om === M.basin ? M.clayStone : M.clay);
        if (!o.isInstancedMesh && !o.userData.noEdge && !o.userData.edge) {
          const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 32), M.edge);
          o.add(e); o.userData.edge = e;
        }
      } else {
        if (o.userData.mat) { o.material = o.userData.mat; o.userData.mat = null; }
        if (o.userData.edge) { o.remove(o.userData.edge); o.userData.edge.geometry.dispose(); o.userData.edge = null; }
      }
    });
  }

  /* ---------- dimensions (drawing view) ---------- */
  const dimGroup = new THREE.Group(); dimGroup.name = 'dimensions';
  const dimLabels = [];
  function buildDims() {
    dimGroup.children.forEach(c => c.geometry.dispose()); dimGroup.clear();
    const { W, D, H } = piece.dims, pos = [], y = 0.003, off = 0.2, tk = 0.016;
    const line = (a, b) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    const zf = D / 2 + off, xl = -W / 2 - off, xh = W / 2 + off + 0.12;
    line([-W / 2, y, zf], [W / 2, y, zf]);
    for (const sx of [-1, 1]) { line([sx * W / 2, y, D / 2 + 0.03], [sx * W / 2, y, zf + 0.05]); line([sx * W / 2 - tk, y, zf + tk], [sx * W / 2 + tk, y, zf - tk]); }
    line([xl, y, -D / 2], [xl, y, D / 2]);
    for (const sz of [-1, 1]) { line([-W / 2 - 0.03, y, sz * D / 2], [xl - 0.05, y, sz * D / 2]); line([xl - tk, y, sz * D / 2 + tk], [xl + tk, y, sz * D / 2 - tk]); }
    line([xh, 0, D / 2], [xh, H, D / 2]);
    for (const yy of [0.001, H]) { line([W / 2 + 0.1, yy, D / 2], [xh + 0.05, yy, D / 2]); line([xh - tk, yy - tk, D / 2], [xh + tk, yy + tk, D / 2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    dimGroup.add(new THREE.LineSegments(g, M.dim));
    const inch = (mm) => Math.round(mm / 25.4) + ' in';
    const defs = [
      [`${inch(state.W)} · ${state.W} mm`, [0, y, zf]], [`${inch(state.D)} · ${state.D} mm`, [xl, y, 0]], [`${inch(state.H)} · ${state.H} mm`, [xh, H / 2, D / 2]]
    ];
    defs.forEach((d, i) => {
      let L = dimLabels[i];
      if (!L) { L = { el: document.createElement('span'), v: new THREE.Vector3() }; L.el.className = 'dim'; labelsEl.appendChild(L.el); dimLabels[i] = L; }
      L.el.textContent = d[0]; L.v.set(d[1][0], d[1][1], d[1][2]);
    });
  }

  /* ---------- the names of the parts (exploded view) ---------- */
  const partLabels = {};
  function buildLabels() {
    for (const k in piece.parts) {
      const p = piece.parts[k];
      if (!p.userData.label || !p.userData.anchor || partLabels[k]) continue;
      const el = document.createElement('span');
      el.className = 'part'; el.style.display = 'none';
      el.innerHTML = '<span class="pl"></span><span class="pd"></span><span class="pt"></span>';   // leader, dot, name
      labelsEl.appendChild(el);
      partLabels[k] = { el, line: el.children[0], box: el.children[2], text: '', w: 0, side: null, shown: false, part: null, spots: [], spot: 0, hid: false };
    }
    for (const k in partLabels) {
      const L = partLabels[k], p = piece.parts[k];
      L.part = p && p.userData.label && p.userData.anchor ? p : null;
      // the points the name may be tied to: the part's own, then any others it lists (see checkSight)
      L.spots = L.part ? [{ part: p, at: p.userData.anchor, n: p.userData.facing }].concat(p.userData.also.map((s) => ({ part: s.key ? piece.parts[s.key] : p, at: s.at, n: s.n })).filter((s) => s.part)) : [];
      if (!(L.spot < L.spots.length)) L.spot = 0;
    }
  }
  const _v = new THREE.Vector3();

  /* A name whose part has gone behind another part would point at the wrong thing. It moves to another point it
     may be tied to (another face of the same thing), or steps aside when there is none in sight. That takes a ray
     to every part for every name, so it is not done on every frame: render() asks on the first frame the names
     show, ten times a second while frames are drawn, and once more when they stop. Returns true when a name has
     to move, appear or go. */
  const sight = new THREE.Raycaster(), _hits = [], _n = new THREE.Vector3(), _e = new THREE.Vector3();
  let sightTimer = 0, sightAt = 0, sightOn = false;
  function crosses(o) {   // does anything drawn under o cross the ray? (only what is on show, and only surfaces)
    if (!o.visible) return false;
    if (o.isMesh) { _hits.length = 0; o.raycast(sight, _hits); if (_hits.length) return true; }
    for (const c of o.children) if (crosses(c)) return true;
    return false;
  }
  function clearTo(S) {
    const eye = camera.position;
    S.part.localToWorld(_v.copy(S.at));
    const far = _v.distanceTo(eye), reach = far - 0.012;   // stop just short of the point itself
    // a face turned away from the eye, or seen nearly edge on, does not count: the name would point at the back of the thing
    if (S.n && _n.copy(S.n).transformDirection(S.part.matrixWorld).dot(_e.subVectors(eye, _v)) < 0.1 * far) return false;
    if (!(reach > 0)) return true;
    sight.set(eye, _v.sub(eye).normalize()); sight.near = 0; sight.far = reach;
    for (const other of piece.root.children) if (other !== S.part && crosses(other)) return false;   // a part does not hide its own name
    return true;
  }
  function checkSight() {
    if (!piece || !(explodeNow > 0.6)) return false;
    let changed = false;
    for (const k in partLabels) {
      const L = partLabels[k];
      if (!L.part) continue;
      // the first point in sight that is on the stage; failing that, the first in sight at all
      let spot = -1, off = -1;
      for (let i = 0; i < L.spots.length && spot < 0; i++) {
        const S = L.spots[i];
        if (!clearTo(S)) continue;
        S.part.localToWorld(_v.copy(S.at)).project(camera);
        if (_v.z < 1 && Math.abs(_v.x) < 0.98 && Math.abs(_v.y) < 0.98) spot = i; else if (off < 0) off = i;
      }
      if (spot < 0) spot = off;
      const hid = spot < 0;
      if (hid !== L.hid || (!hid && spot !== L.spot)) {
        L.hid = hid;
        if (!hid && spot !== L.spot) { L.spot = spot; L.side = null; }   // at a new point the name takes its side afresh
        changed = true;
      }
    }
    return changed;
  }
  /* How much of the stage the view switch, the slider and the names need: the parts are framed inside what is left. */
  function lowStage() { return ch < 250 && cw >= 520; }   // a phone on its side: the view switch and the slider stack at the left
  function freeArea() {
    // narrow: the parts are drawn small, so their names stand in a column each side of them (short names, fewer of them)
    const low = lowStage(), narrow = cw < 520 || ch < 440;
    if (low) {
      // the parts take everything to the right of the controls; their names too, when that still leaves the parts a fair width
      const keep = 344, named = cw - keep - 76 - 98 >= 140, l = keep + (named ? 76 : 12), r = named ? 98 : 12, t = 10, b = 10;
      return { narrow, low, named, keep, t, b, l, r, w: Math.max(40, cw - l - r), h: Math.max(40, ch - t - b) };
    }
    // a short stage that is not narrow may be in the desktop layout, whose controls stand 18px in from the edges, not 10
    const inset = narrow && cw >= 520 ? 8 : 0;
    const t = Math.min((narrow ? 56 : 70) + inset, ch * 0.3), b = Math.min((narrow ? 60 : 74) + inset, ch * 0.3);
    const l = Math.min(narrow ? 76 : 120, cw * 0.2), r = Math.min(narrow ? 98 : 150, cw * 0.26);
    // a stage this short with the controls above and below has no room for names between them
    return { narrow, low, named: ch >= 250, keep: 0, t, b, l, r, w: Math.max(40, cw - l - r), h: Math.max(40, ch - t - b) };
  }
  function placeLabels() {
    const tv = state.view === 'technical';
    for (const L of dimLabels) {
      if (!tv) { L.el.style.display = 'none'; continue; }
      _v.copy(L.v).project(camera);
      if (_v.z > 1 || Math.abs(_v.x) > 1.05 || Math.abs(_v.y) > 1.05) { L.el.style.display = 'none'; continue; }
      L.el.style.display = '';
      L.el.style.transform = `translate(${((_v.x * 0.5 + 0.5) * cw).toFixed(1)}px,${((-_v.y * 0.5 + 0.5) * ch).toFixed(1)}px)`;
    }
    placeParts();
  }
  function placeParts() {
    // explodeNow is only ever above zero in the exploded view, or on the way out of it
    const free = freeArea(), narrow = free.narrow, act = [];
    const show = explodeNow > 0.6 && free.named;
    for (const k in partLabels) {
      const L = partLabels[k], p = L.part, S = p ? L.spots[L.spot] : null;
      let on = show && !!S && !L.hid && !(narrow && p.userData.minor);
      if (on) {
        S.part.localToWorld(_v.copy(S.at)).project(camera);
        on = _v.z < 1 && Math.abs(_v.x) < 0.98 && Math.abs(_v.y) < 0.98;
      }
      if (!on) { if (L.shown) { L.el.style.display = 'none'; L.shown = false; } continue; }
      L.ax = (_v.x * 0.5 + 0.5) * cw; L.ay = (-_v.y * 0.5 + 0.5) * ch;
      const text = narrow && p.userData.short ? p.userData.short : p.userData.label;
      if (text !== L.text) { L.text = text; L.box.textContent = text; L.w = 0; }
      if (!L.shown) { L.el.style.display = ''; L.shown = true; }
      if (!L.w) L.w = L.box.offsetWidth;
      act.push(L);
    }
    if (!act.length) return;
    const pad = Math.max(narrow ? 6 : 10, free.keep), gap = 14, bh = 22, sp = bh + 3;   // pad: how close a name may come to the left edge
    const top = free.t - 4 + bh / 2, bot = ch - free.b + 4 - bh / 2;
    const midX = (_v.set(0, piece.dims.H * 0.5, 0).project(camera).x * 0.5 + 0.5) * cw;
    // On a narrow stage the names stand in a column each side, clear of the parts, with longer leaders:
    // a name laid over a small model hides too much of it. For that, find where the parts end on screen.
    let edgeL = Infinity, edgeR = -Infinity;
    if (narrow) for (const k in partBoxes) {
      const b = partBoxes[k], o = piece.parts[k].position;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        const px = (_v.set(x + o.x, y + o.y, z + o.z).project(camera).x * 0.5 + 0.5) * cw;
        if (px < edgeL) edgeL = px; if (px > edgeR) edgeR = px;
      }
    }
    for (const L of act) {
      // each name starts on its own side and changes over only when its part is well past the middle
      if (!L.side) L.side = L.part.userData.side;
      const want = L.ax < midX ? 'l' : 'r';
      // a narrow stage keeps the two columns strictly to their halves, so no leader can cross to the other column
      if (want !== L.side && (narrow || Math.abs(L.ax - midX) > 0.12 * cw)) L.side = want;
      // outward from the part (or from all the parts, on a narrow stage), pulled back inside the stage
      L.x = L.side === 'r' ? Math.max(pad, Math.min(Math.max(L.ax + gap, edgeR + 4), cw - (narrow ? 6 : 10) - L.w)) : Math.max(Math.min(L.ax - gap, edgeL - 4) - L.w, pad);
      L.y = L.ay;
      if (L.x < L.ax + 6 && L.x + L.w > L.ax - 6) {   // it would sit on its own dot: the other side if there is room, or step above
        const other = L.side === 'r' ? L.ax - gap - L.w : L.ax + gap;
        if (other >= pad && other + L.w <= cw - (narrow ? 6 : 10)) L.x = other; else L.y = L.ay - sp;
      }
      L.y = Math.min(Math.max(L.y, top), bot);
    }
    // off each other and off every dot: down the stage first, then back up from the bottom edge
    act.sort((p, q) => p.y - q.y || p.ax - q.ax);
    const clash = (p, q) => p.x < q.x + q.w + 5 && q.x < p.x + p.w + 5;
    const onDot = (p, q) => q.ax > p.x - 3 && q.ax < p.x + p.w + 3 && q.ay > p.y - bh / 2 - 3 && q.ay < p.y + bh / 2 + 3;   // p's name over q's dot
    for (let i = 0; i < act.length; i++) {
      const L = act[i];
      for (let again = true, n = 0; again && n < 30; n++) {
        again = false;
        for (let j = 0; j < i; j++) if (clash(L, act[j]) && L.y < act[j].y + sp) { L.y = act[j].y + sp; again = true; }
        for (const D of act) if (onDot(L, D)) { L.y = D.ay + bh / 2 + 4; again = true; }   // step below the dot
      }
    }
    for (let i = act.length - 1; i >= 0; i--) {
      const L = act[i];
      if (L.y > bot) L.y = bot;
      for (let again = true, n = 0; again && n < 30; n++) {
        again = false;
        for (let j = act.length - 1; j > i; j--) if (clash(L, act[j]) && L.y > act[j].y - sp) { L.y = act[j].y - sp; again = true; }
        for (const D of act) if (onDot(L, D)) { L.y = D.ay - bh / 2 - 4; again = true; }   // on the way back up, step above it
      }
    }
    untangle(act, bh, (L, side) => (side === 'r' ? Math.max(pad, Math.min(Math.max(L.ax + gap, narrow ? edgeR + 4 : -Infinity), cw - (narrow ? 6 : 10) - L.w)) : Math.max(Math.min(L.ax - gap, narrow ? edgeL - 4 : Infinity) - L.w, pad)), sp, top, bot);
    const op = Math.min(1, (explodeNow - 0.6) / 0.3).toFixed(2);
    for (const L of act) {
      const s = L.el.style;
      if (L.y < top - 0.5) { s.display = 'none'; L.shown = false; continue; }   // no room left for this one
      s.opacity = op;
      s.transform = `translate(${L.ax.toFixed(1)}px,${L.ay.toFixed(1)}px)`;
      const bx = L.x - L.ax, by = L.y - L.ay;
      L.box.style.transform = `translate(${bx.toFixed(1)}px,${(by - bh / 2).toFixed(1)}px)`;
      // the leader runs from the dot to the near end of the name
      const ex = bx > 0 ? bx : (bx + L.w < 0 ? bx + L.w : 0);
      L.line.style.width = Math.hypot(ex, by).toFixed(1) + 'px';
      L.line.style.transform = `rotate(${Math.atan2(by, ex).toFixed(4)}rad)`;
    }
  }

  /* Leaders must never cross each other or run through another name. Names on the same side may trade places
     (their heights only, so the column stays where it is); a trade is kept only when it leaves fewer such faults
     and no two names on top of each other. */
  const leaderEnd = (L) => [L.x > L.ax ? L.x : (L.x + L.w < L.ax ? L.x + L.w : L.ax), L.y];
  function segsCross(a, b, c, d) {
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
    return ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) && ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6));
  }
  function segHitsBox(a, b, B, bh) {   // does the segment a-b pass through B's name (shrunk by a pixel)?
    const x0 = B.x + 1, x1 = B.x + B.w - 1, y0 = B.y - bh / 2 + 1, y1 = B.y + bh / 2 - 1;
    const inside = (p) => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1;
    if (inside(a) || inside(b)) return true;
    const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    for (let i = 0; i < 4; i++) if (segsCross(a, b, c[i], c[(i + 1) % 4])) return true;
    return false;
  }
  function faults(act, bh) {
    let n = 0;
    for (let i = 0; i < act.length; i++) {
      const P = act[i], pa = [P.ax, P.ay], pe = leaderEnd(P);
      for (let j = 0; j < act.length; j++) {
        if (i === j) continue;
        const Q = act[j];
        if (j > i && segsCross(pa, pe, [Q.ax, Q.ay], leaderEnd(Q))) n++;
        if (segHitsBox(pa, pe, Q, bh)) n++;
        if (Q.ax > P.x - 2 && Q.ax < P.x + P.w + 2 && Q.ay > P.y - bh / 2 - 2 && Q.ay < P.y + bh / 2 + 2) n++;   // a name over another's dot
      }
    }
    return n;
  }
  const stacked = (act, bh) => act.some((p, i) => act.some((q, j) => j > i && p.x < q.x + q.w + 2 && q.x < p.x + p.w + 2 && Math.abs(p.y - q.y) < bh + 1));
  function untangle(act, bh, xFor, sp, top, bot) {
    let now = faults(act, bh);
    const keep = (undo) => { const f = faults(act, bh); if (f < now && !stacked(act, bh)) { now = f; return true; } undo(); return false; };
    for (let round = 0; now > 0 && round < 12; round++) {
      let better = false;
      // first, names on the same side trade heights
      for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
        const P = act[i], Q = act[j];
        if (P.side !== Q.side) continue;
        [P.y, Q.y] = [Q.y, P.y];
        if (keep(() => { [P.y, Q.y] = [Q.y, P.y]; })) better = true;
      }
      // then a name may move a step up or down, or go to the other side of its dot
      for (const L of act) {
        if (now === 0) break;
        const y0 = L.y, x0 = L.x, s0 = L.side;
        for (const dy of [sp, -sp, 2 * sp, -2 * sp]) {
          const y = y0 + dy; if (y < top || y > bot) continue;
          L.y = y; if (keep(() => { L.y = y0; })) { better = true; break; }
        }
        if (L.y !== y0 || !now) continue;
        L.side = s0 === 'r' ? 'l' : 'r'; L.x = xFor(L, L.side);
        if (keep(() => { L.side = s0; L.x = x0; })) better = true;
      }
      if (!better) break;
    }
  }

  /* ---------- contact shadow: the soft pool under the piece ---------- */
  const CS = { w: 3.8, d: 3.0, h: 0.42, res: 512 };
  let csA, csB, csCam, csPlane, csDepth, csBlur, fsScene, fsCam, fsQuad;
  function initContact() {
    csA = new THREE.WebGLRenderTarget(CS.res, CS.res); csA.texture.generateMipmaps = false;
    csB = new THREE.WebGLRenderTarget(CS.res, CS.res, { depthBuffer: false }); csB.texture.generateMipmaps = false;
    csCam = new THREE.OrthographicCamera(-CS.w / 2, CS.w / 2, CS.d / 2, -CS.d / 2, 0, CS.h);
    csCam.rotation.x = Math.PI / 2; csCam.position.y = 0; scene.add(csCam);
    csPlane = new THREE.Mesh(new THREE.PlaneGeometry(CS.w, CS.d).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: csA.texture, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false }));
    csPlane.scale.y = -1; csPlane.position.y = 0.0016; csPlane.renderOrder = 2; scene.add(csPlane);
    csDepth = new THREE.ShaderMaterial({
      uniforms: { darkness: { value: 1.7 } },
      vertexShader: `#include <common>\nvoid main(){\n#include <begin_vertex>\n#include <project_vertex>\n}`,
      fragmentShader: `uniform float darkness; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, clamp((1.0 - gl_FragCoord.z) * darkness, 0.0, 1.0)); }`
    });
    csBlur = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;
        void main(){ vec4 s = texture2D(tDiffuse, vUv) * 0.1633;
          s += (texture2D(tDiffuse, vUv + uDir) + texture2D(tDiffuse, vUv - uDir)) * 0.1531;
          s += (texture2D(tDiffuse, vUv + 2.0 * uDir) + texture2D(tDiffuse, vUv - 2.0 * uDir)) * 0.12245;
          s += (texture2D(tDiffuse, vUv + 3.0 * uDir) + texture2D(tDiffuse, vUv - 3.0 * uDir)) * 0.0918;
          s += (texture2D(tDiffuse, vUv + 4.0 * uDir) + texture2D(tDiffuse, vUv - 4.0 * uDir)) * 0.051;
          gl_FragColor = s; }`
    });
    fsScene = new THREE.Scene(); fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), csBlur); fsQuad.frustumCulled = false; fsScene.add(fsQuad);
  }
  const _cc = new THREE.Color();
  function renderContact() {
    const hide = [rooms.residence.group, rooms.studio.group, rooms.technical.group, dimGroup, csPlane];
    const was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; });
    const bg = scene.background, fog = scene.fog, ca = renderer.getClearAlpha(); renderer.getClearColor(_cc);
    scene.background = null; scene.fog = null; scene.overrideMaterial = csDepth;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(csA); renderer.clear(); renderer.render(scene, csCam);
    scene.overrideMaterial = null; scene.background = bg; scene.fog = fog;
    hide.forEach((o, i) => { o.visible = was[i]; });
    const pass = (src, dst, x, y) => { csBlur.uniforms.tDiffuse.value = src.texture; csBlur.uniforms.uDir.value.set(x, y); renderer.setRenderTarget(dst); renderer.clear(); renderer.render(fsScene, fsCam); };
    for (const a of [2.6, 1.1]) { pass(csA, csB, a / CS.res, 0); pass(csB, csA, 0, a / CS.res); }
    renderer.setRenderTarget(null); renderer.setClearColor(_cc, ca);
  }

  /* ---------- image-based light captured from the room itself ---------- */
  function captureEnv() {
    const v = state.view, src = v === 'residence' ? rooms.residence : rooms.studio;
    const vis = [stage, csPlane, dimGroup, rooms.residence.group, rooms.studio.group, rooms.technical.group];
    const was = vis.map(o => o.visible);
    stage.visible = false; csPlane.visible = false; dimGroup.visible = false;
    rooms.residence.group.visible = src === rooms.residence; rooms.studio.group.visible = src === rooms.studio; rooms.technical.group.visible = false;
    cubeCam.position.set(src.probe[0], src.probe[1], src.probe[2]);
    // start from no reflected light at all, so a view looks the same whichever view came before it;
    // each pass adds one more bounce of light round the room
    scene.environment = null;
    for (let i = 0; i < 3; i++) {
      renderer.shadowMap.needsUpdate = true;
      cubeCam.update(renderer, scene);
      const rt = pmrem.fromCubemap(cubeRT.texture);
      scene.environment = rt.texture;
      if (envRT) envRT.dispose();
      envRT = rt;
    }
    vis.forEach((o, i) => { o.visible = was[i]; });
    shadowsDirty = true;
  }

  /* ---------- light ---------- */
  const SUN = {
    morning: { dir: [0.8, -0.45, -0.4], color: 0xfff3e4, k: 4.6, exp: 1.0, hemi: 0.95, env: 0.9 }
  };
  function applyLight() {
    const v = state.view, m = state.mood, c = key.shadow.camera;
    let bg, exp = 1, envI = 1, fog = null;
    if (v === 'residence') {
      bg = 0xf2efea;
      if (SUN[m]) {
        const s = SUN[m], ctr = new THREE.Vector3(-0.2, 0.6, 0.4), d = new THREE.Vector3(s.dir[0], s.dir[1], s.dir[2]).normalize();
        key.position.copy(ctr).addScaledVector(d, -40); key.target.position.copy(ctr);
        key.color.set(s.color); key.intensity = s.k; key.decay = 0; key.angle = Math.atan(sunReach / 40); key.penumbra = 0.1;
        c.near = 26; c.far = 54; exp = s.exp; hemi.intensity = s.hemi; envI = s.env;
      } else {
        key.position.set(0.5, 3.25, 1.5); key.target.position.set(0, 0.5, 0);
        key.color.set(0xffe0c2); key.intensity = 26; key.decay = 2; key.angle = 0.5; key.penumbra = 0.85;
        c.near = 0.5; c.far = 9; exp = 1.0; hemi.intensity = 0.015; envI = 0.75;
      }
      hemi.color.set(0xf6f6f4); hemi.groundColor.set(0xd9d2c6);
    } else if (v === 'technical') {
      rooms.studio.setMood('morning'); bg = 0xfcfcfa;
      key.position.set(-3, 6, 5); key.target.position.set(0, 0.4, 0);
      key.color.set(0xffffff); key.intensity = 1.25; key.decay = 0; key.angle = 0.5; key.penumbra = 1;
      c.near = 2; c.far = 16; exp = 0.92; envI = 0.5; hemi.intensity = 0.75; hemi.color.set(0xffffff); hemi.groundColor.set(0xd8d4cc);
    } else {
      bg = rooms.studio.setMood(m);
      const dark = m === 'evening';
      key.position.set(-3.4, 5.4, 4.6); key.target.position.set(0, 0.45, 0);
      key.color.set(m === 'golden' ? 0xffd7ac : 0xffffff); key.intensity = dark ? 3.0 : 1.7; key.decay = 0;
      key.angle = dark ? 0.3 : 0.46; key.penumbra = 0.9;
      c.near = 2; c.far = 16; exp = dark ? 1.0 : 0.86; envI = dark ? 0.8 : 0.9; hemi.intensity = dark ? 0.02 : 0.06;
      hemi.color.set(0xffffff); hemi.groundColor.set(0xbfb8ac);
      fog = v === 'exploded' ? new THREE.Fog(bg, 16, 32) : new THREE.Fog(bg, 10, 26);
    }
    c.updateProjectionMatrix();
    scene.background = new THREE.Color(bg); scene.fog = fog;
    renderer.toneMappingExposure = exp; scene.environmentIntensity = envI;
    csPlane.material.opacity = v === 'technical' ? 0.2 : 0.5;
  }

  /* ---------- views ---------- */
  function applyView(first) {
    const v = state.view;
    stageEl.dataset.view = v;
    rooms.residence.group.visible = v === 'residence';
    rooms.studio.group.visible = v === 'studio' || v === 'exploded';
    rooms.technical.group.visible = v === 'technical';
    dimGroup.visible = v === 'technical';
    tech(v === 'technical');
    showProps();
    applyLight();
    captureEnv();
    setFov();
    if (v === 'exploded') {
      // the piece comes apart with its drawers shut, and every name starts on its own side
      state.open = false;
      piece.drawers.forEach((d) => slide(d, 0));
      for (const k in partLabels) { const L = partLabels[k]; L.side = null; L.hid = false; L.spot = 0; }
    }
    explodeTarget = v === 'exploded' ? state.explode : 0;
    explodeTo(explodeTarget, first ? 0 : 950);
    userMoved = false;
    flyTo(v === 'technical' || v === 'exploded' ? 'hero' : state.cam, first ? 0 : 1200);
    invalidate();
  }

  /* ---------- camera ---------- */
  let camTw = null;
  /* The lens shift: the whole picture moved across the stage by so many pixels, right and down, without moving
     the camera. It has its own tween: a touch stops a camera flight where it is, but the picture still has to
     finish its way across. */
  const lens = [0, 0];
  let lensTw = null;
  function setLens(x, y) {
    lens[0] = x; lens[1] = y;
    if (x || y) camera.setViewOffset(cw, ch, -x, -y, cw, ch); else if (camera.view) camera.clearViewOffset();
  }
  function lensTo(x, y, dur) {
    if (lensTw) { tweens.delete(lensTw); lensTw = null; }
    const x0 = lens[0], y0 = lens[1];
    if (x0 === x && y0 === y) return;
    lensTw = tween(dur, (k) => { setLens(x0 + (x - x0) * k, y0 + (y - y0) * k); invalidate(); }, () => { lensTw = null; });
  }
  /* Taken apart, the piece is framed by its own parts: every corner of every part, where it ends up at full
     separation, has to land inside the area the controls and the names leave free. The distance is found by
     halving. The camera aims at the middle of the parts, so that turning the piece turns it about its own
     middle; the picture is then shifted (see setLens) until the parts sit in the middle of the free area,
     wherever on the stage that is. */
  const APART = { az: 0.56, pol: 1.3 };
  const fitCam = new THREE.PerspectiveCamera();
  function explodedPose() {
    const lat = spread(), pts = [];
    for (const k in partBoxes) {
      const b = partBoxes[k], e = piece.parts[k].userData.explode;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(new THREE.Vector3(x + e.x * lat, y + e.y, z + e.z * lat));
    }
    const s = Math.sin(APART.pol), dir = new THREE.Vector3(s * Math.sin(APART.az), Math.cos(APART.pol), s * Math.cos(APART.az));
    const T = new THREE.Vector3(0, piece.dims.H * 0.5 + 0.5, 0);
    if (!pts.length) return { target: T.toArray(), az: APART.az, pol: APART.pol, dist: 6, shift: [0, 0] };
    new THREE.Box3().setFromPoints(pts).getCenter(T);
    const free = freeArea();
    fitCam.fov = camera.fov; fitCam.aspect = camera.aspect; fitCam.near = camera.near; fitCam.far = camera.far; fitCam.updateProjectionMatrix();
    const measure = (dist) => {
      fitCam.position.copy(T).addScaledVector(dir, dist); fitCam.lookAt(T); fitCam.updateMatrixWorld(true);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) {
        _v.copy(p).project(fitCam);
        const x = (_v.x * 0.5 + 0.5) * cw, y = (-_v.y * 0.5 + 0.5) * ch;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      return { x0, x1, y0, y1 };
    };
    let lo = 1.2, hi = MAX_DIST_APART - 1;
    for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2, m = measure(mid); if (m.x1 - m.x0 <= free.w && m.y1 - m.y0 <= free.h) hi = mid; else lo = mid; }
    const m = measure(hi);
    return { target: T.toArray(), az: APART.az, pol: APART.pol, dist: hi, shift: [(free.l + free.w / 2) - (m.x0 + m.x1) / 2, (free.t + free.h / 2) - (m.y0 + m.y1) / 2] };
  }
  function camPose(name) {
    if (state.view === 'exploded') return explodedPose();   // one framing there, whichever step is open
    const d = piece.dims, f = piece.focus;
    const tv = state.view === 'technical';
    const styled = state.styling && !tv;                 // leave room for the faucets on top
    const top = d.H + (styled ? (state.sink === 'vessel' ? 0.33 : 0.2) : 0.06);
    const wide = d.W + (tv ? 0.78 : 0.16), deep = d.D + (tv ? 0.5 : 0);   // the drawing view also frames its dimension lines
    const lean = state.view === 'residence' ? THREE.MathUtils.clamp((camera.aspect - 1.1) * 0.32, 0, 0.32) : 0;
    const tight = ch && ch < 460 ? Math.min(1.16, ch / Math.max(1, ch - 90)) : 1;   // on a short stage, stay clear of the view buttons and the hint
    const rad = 0.5 * Math.hypot(wide, top, deep), ctr = [0.02 + lean + (tv ? 0.05 : 0), top * 0.5 + 0.05 + (tight > 1 && !tv ? 0.035 : 0), tv ? 0.08 : 0];
    const fit = (az, pol, k) => ({ target: ctr, az, pol, dist: Math.min(fitDist(rad) * k * tight, MAX_DIST) });
    switch (name) {
      case 'front': return fit(0, 1.5, 0.86);
      case 'profile': return fit(Math.PI / 2, 1.47, 0.8);
      case 'plan': return fit(0, 0.05, 0.86);
      case 'top': return fit(0.42, 0.92, 0.9);
      case 'pull': return { target: f.pull, az: 0.45, pol: 1.28, dist: 0.62 };
      case 'sink': return { target: f.sink, az: 0.3, pol: 0.82, dist: Math.max(1.1, Math.min(MAX_DIST, fitDist(0.42))) };
      case 'base': return { target: f.base, az: 0.6, pol: 1.4, dist: 0.8 };
      default: {
        const tall = camera.aspect < 1;
        if (state.view === 'residence') {
          // the room: the vanity with its mirror and lights above it, and some of the room each side
          const rw = d.W + 0.9, rt = 2.2, rr = 0.5 * Math.hypot(rw, rt * 0.9, d.D);
          return { target: [0.05 + lean * 0.6, 1.02, 0.05], az: 0.4, pol: 1.45, dist: Math.min(fitDist(rr) * (tall ? 0.95 : 0.9), MAX_DIST) };
        }
        return fit(tv ? 0.62 : 0.46, tv ? 1.05 : 1.29, tv ? 1.02 : (tall ? 1.02 : 0.98));
      }
    }
  }
  function poseNow() {
    const o = camera.position.clone().sub(controls.target), dist = o.length();
    return { target: controls.target.toArray(), az: Math.atan2(o.x, o.z), pol: Math.acos(THREE.MathUtils.clamp(o.y / dist, -1, 1)), dist };
  }
  function setPose(p) {
    const s = Math.sin(p.pol);
    controls.target.set(p.target[0], p.target[1], p.target[2]);
    camera.position.set(p.target[0] + p.dist * s * Math.sin(p.az), p.target[1] + p.dist * Math.cos(p.pol), p.target[2] + p.dist * s * Math.cos(p.az));
    camera.lookAt(controls.target);
  }
  /* The furthest the camera may stand is set by the view, but never closer than where it stands now: coming back
     from the exploded view it is still far away, and the limit must not snap it forward. */
  function capDistance() { controls.maxDistance = Math.max(viewMax(), camera.position.distanceTo(controls.target)); }
  function flyTo(name, dur = 1100) {
    state.cam = name;
    const a = poseNow(), b = camPose(name), sh = b.shift || [0, 0];
    let daz = b.az - a.az; daz = Math.atan2(Math.sin(daz), Math.cos(daz));
    lensTo(sh[0], sh[1], dur);
    if (camTw) tweens.delete(camTw);
    controls.maxDistance = Math.max(viewMax(), a.dist, b.dist);   // room for the whole journey
    camTw = tween(dur, (k) => {
      setPose({ target: a.target.map((v, i) => v + (b.target[i] - v) * k), az: a.az + daz * k, pol: a.pol + (b.pol - a.pol) * k, dist: a.dist + (b.dist - a.dist) * k });
      invalidate();
    }, () => { camTw = null; capDistance(); });
  }

  /* ---------- drawers ---------- */
  /* A drawer slides out, a door swings on its hinge, a tip-out tray tips forward. */
  function place(d) {
    const u = d.userData;
    if (u.kind === 'door') d.rotation.y = u.sign * u.open * u.swing;
    else if (u.kind === 'tip') d.rotation.x = u.open * u.swing;
    else d.position.z = u.z0 + u.open * u.travel;
  }
  function slide(d, to) {
    if (state.view === 'exploded') to = 0;              // fronts stay shut while the piece is apart
    if (d.userData.tw) { tweens.delete(d.userData.tw); d.userData.tw = null; }   // one move at a time per front
    d.userData.goal = to;
    const from = d.userData.open;
    if (from === to) return;
    d.userData.tw = tween(d.userData.kind === 'door' ? 760 : 620, (k) => { d.userData.open = from + (to - from) * k; place(d); shadowsDirty = true; invalidate(); }, () => { d.userData.tw = null; });
  }
  function bindTap() {
    const ray = new THREE.Raycaster(), p = new THREE.Vector2();
    let down = null;
    canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    canvas.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7 || performance.now() - down.t > 450) return;
      if (state.view === 'technical' || state.view === 'exploded') return;
      const r = canvas.getBoundingClientRect();
      p.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(p, camera);
      const hit = ray.intersectObjects(piece.root.children, true)[0];
      if (!hit) return;
      let o = hit.object; while (o && !(o.userData && o.userData.movable)) o = o.parent;
      if (o) slide(o, (o.userData.goal ?? o.userData.open) > 0.5 ? 0 : 1);
    });
  }

  /* ---------- one action per setting ---------- */
  const actions = {
    view: () => applyView(false),
    wood: (v) => { applyWood(M, lab, v); invalidate(); },
    metal: (v) => { applyMetal(M, v); invalidate(); },
    top: (v) => { applyStone(M, lab, v); invalidate(); },
    W: queueRebuild, H: queueRebuild, D: queueRebuild, sinks: queueRebuild, sink: queueRebuild, layout: queueRebuild, fronts: queueRebuild, base: queueRebuild,
    styling: () => { showProps(); shadowsDirty = true; invalidate(); },
    mood: () => { applyLight(); captureEnv(); invalidate(); },
    explode: (v) => { if (state.view === 'exploded') { explodeTarget = v; if (expTw) { tweens.delete(expTw); expTw = null; } applyExplode(v); shadowsDirty = true; invalidate(); } },
    open: (v) => {
      if (state.view === 'exploded') { state.open = false; return; }
      // each drawer knows at once where it is going; the slides start one after another. A drawer is looked up
      // again when its turn comes, because the piece may have been rebuilt in between.
      piece.drawers.forEach((d) => { d.userData.goal = v ? 1 : 0; });
      piece.drawers.forEach((d, i) => { if (STILL) slide(d, v ? 1 : 0); else setTimeout(() => { const now = piece.drawers[i]; if (now) slide(now, state.open ? 1 : 0); }, i * 90); });
    },
    spin: (v) => { controls.autoRotate = v; invalidate(); }
  };
  function set(k, v) {
    if (state[k] === v) return;
    state[k] = v;
    if (actions[k]) actions[k](v);
  }

  /* ---------- frame ---------- */
  function render() {
    if (shadowsDirty) { renderContact(); renderer.shadowMap.needsUpdate = true; shadowsDirty = false; }
    renderer.render(scene, camera);
    if (!STILL) {   // which names have lost sight of their part (checkSight)
      const on = explodeNow > 0.6, now = performance.now();
      if (on && (!sightOn || now - sightAt >= 100)) { sightAt = now; checkSight(); }
      if (on) { clearTimeout(sightTimer); sightTimer = setTimeout(() => { sightTimer = 0; if (checkSight()) invalidate(); }, 160); }
      sightOn = on;
    }
    placeLabels();
  }
  function frame(now) {
    raf = 0;
    if (!active) return;
    const tw = runTweens(now);
    const moved = controls.update();
    if (tw || moved || dirty || state.spin) { dirty = false; render(); }
    raf = requestAnimationFrame(frame);
  }
  /* Pause drawing while the viewer is off screen; resume and re-measure when it comes back. */
  function setActive(on) {
    active = on;
    if (!on) return;
    cw = ch = 0; resize(); dirty = true;
    if (!raf && !STILL) raf = requestAnimationFrame(frame);
  }

  boot();
  controls.update(); render();
  if (!STILL) raf = requestAnimationFrame(frame);

  return {
    state, set, flyTo, setActive,
    test: {
      shot: (pose) => { if (pose) { if (typeof pose === 'string') flyTo(pose, 0); else setPose(pose); } controls.update(); dirty = false; render(); if (checkSight()) render(); },
      // how long the sight check takes here, and what it changes
      sight: () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); const t = performance.now(), changed = checkSight(); return { ms: +(performance.now() - t).toFixed(2), changed }; },
      // the scene itself, for checks that draw it their own way
      inner: () => ({ THREE, scene, camera, controls, renderer, piece, partLabels, size: [cw, ch], redraw: () => { shadowsDirty = true; render(); } }),
      drawer: (i) => { const d = piece.drawers[i], v = new THREE.Vector3(d.position.x, d.position.y, d.position.z + 0.001).project(camera); return [(v.x * 0.5 + 0.5) * cw, (-v.y * 0.5 + 0.5) * ch, d.userData.open]; },
      // where things stand, for the checks: how far apart the parts are, where the camera is, the free area,
      // the box the parts fill on screen, and every name on show with its box
      apart: () => {
        scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const k in partBoxes) {
          const b = partBoxes[k], o = piece.parts[k].position;
          for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
            const p = new THREE.Vector3(x + o.x, y + o.y, z + o.z).project(camera), px = (p.x * 0.5 + 0.5) * cw, py = (-p.y * 0.5 + 0.5) * ch;
            x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
          }
        }
        const names = [];
        for (const k in partLabels) {
          const L = partLabels[k]; if (!L.shown) continue;
          names.push({ part: k, text: L.text, side: L.side, spot: L.spot, ax: L.ax, ay: L.ay, x: L.x, y: L.y - 11, w: L.w, h: 22, opacity: +L.el.style.opacity });
        }
        return { now: explodeNow, target: explodeTarget, view: state.view, stage: [cw, ch], free: freeArea(), parts: { x0, x1, y0, y1 }, names, styling: !!(props && props.visible), shadow: key.shadow.intensity, moved: userMoved,
          dist: camera.position.distanceTo(controls.target), maxDist: controls.maxDistance, moving: tweens.size + (sightTimer ? 1 : 0), lens: lens.slice(),
          hidden: Object.keys(partLabels).filter((k) => partLabels[k].part && partLabels[k].hid), cam: camera.position.toArray().map((n) => +n.toFixed(5)),
          offsets: Object.fromEntries(Object.entries(piece.parts).map(([k, p]) => [k, p.position.toArray().map((n) => +n.toFixed(4))])),
          drawers: piece.drawers.map((d) => [+d.userData.open.toFixed(3), d.userData.goal, d.userData.kind]),
          props: !!(props && props.visible), wall: rooms.studio.wall.visible };
      }
    }
  };
}
