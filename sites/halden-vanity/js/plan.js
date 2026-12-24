// Where everything on a vanity goes: the carcass, the bays, the fronts and the sinks.
// Plain arithmetic in metres, shared by the 3D model (vanity.js) and the size drawings (build.mjs),
// so the drawings always match the model.
//
// Axes: x across (0 is the middle), y up from the floor, z out from the wall (the back is at -D/2).

export const TOP_T = 0.03;       // stone top, 30 mm
export const OVER = 0.013;       // the top stands 13 mm proud of the fronts
export const SIDE_OVER = 0.006;  // and 6 mm past each side
export const FRONT_T = 0.019;    // fronts, 19 mm
export const PANEL = 0.018;      // carcass panels, 18 mm
export const GAP = 0.003;        // the reveal between fronts
export const SINK_BAY = 0.61;    // a bay with a sink in it is 24 in wide
// How high the carcass starts off the floor, by base.
export const BASE_Y = { plinth: 0.1, legs: 0.17, floating: 0.3 };

/* Bowl sizes for each kind of sink, in metres: width, depth front to back, drop below the top. */
export function bowl(kind, bayW) {
  if (kind === 'vessel') return { w: 0.38, d: 0.38, drop: 0, r: 0.19, h: 0.125 };
  if (kind === 'integrated') return { w: Math.min(0.52, bayW - 0.09), d: 0.34, drop: 0.1, r: 0.025 };
  return { w: Math.min(0.48, bayW - 0.12), d: 0.33, drop: 0.165, r: 0.06 };
}

/* p: { W, D, H } in metres, sinks (1 or 2), sink ('undermount' | 'vessel' | 'integrated'),
   layout ('mixed' | 'drawers'), base ('plinth' | 'legs' | 'floating'). */
export function plan(p) {
  const W = p.W, D = p.D, H = p.H;
  const Wc = W - 2 * SIDE_OVER;                       // carcass width
  const zBack = -D / 2 + 0.004;                       // a little clear of the wall
  const zF = D / 2 - OVER;                            // the face of the fronts
  const zCf = zF - FRONT_T - 0.001;                   // the front edge of the carcass
  const yTop0 = H - TOP_T, yC0 = BASE_Y[p.base] ?? BASE_Y.plinth, yC1 = yTop0;
  const x0 = -Wc / 2;

  // bays, left to right
  const bays = [];
  const add = (kind, a, b) => bays.push({ kind, x0: a, x1: b });
  if (p.sinks === 2) {
    if (Wc < 1.4) { add('sink', x0, 0); add('sink', 0, -x0); }
    else { add('sink', x0, x0 + SINK_BAY); add('stack', x0 + SINK_BAY, -x0 - SINK_BAY); add('sink', -x0 - SINK_BAY, -x0); }
  } else if (Wc < 1.0) add('sink', x0, -x0);
  else { add('stack', x0, -SINK_BAY / 2); add('sink', -SINK_BAY / 2, SINK_BAY / 2); add('stack', SINK_BAY / 2, -x0); }

  // fronts: kind 'drawer', 'door' or 'tip' (a tip-out tray in front of the sink); u: a drawer shaped round the drain
  const Hf = yC1 - GAP - yC0;
  const hTop = Math.min(0.18, Math.max(0.13, Hf * 0.26));
  const fronts = [];
  const yTopRow = [yC1 - GAP - hTop, yC1 - GAP];
  for (const [bi, bay] of bays.entries()) {
    const fx0 = bay.x0 + GAP / 2, fx1 = bay.x1 - GAP / 2;
    const below = [yC0, yTopRow[0] - GAP];            // what is left under the top row
    const pair = (u) => {
      const mid = (below[0] + below[1]) / 2;
      fronts.push({ kind: 'drawer', bay: bi, u, x0: fx0, x1: fx1, y0: mid + GAP / 2, y1: below[1], row: 1 });
      fronts.push({ kind: 'drawer', bay: bi, u, x0: fx0, x1: fx1, y0: below[0], y1: mid - GAP / 2, row: 2 });
    };
    if (bay.kind === 'stack') {
      fronts.push({ kind: 'drawer', bay: bi, u: false, x0: fx0, x1: fx1, y0: yTopRow[0], y1: yTopRow[1], row: 0 });
      pair(false);
    } else {
      fronts.push({ kind: 'tip', bay: bi, x0: fx0, x1: fx1, y0: yTopRow[0], y1: yTopRow[1], row: 0 });
      if (p.layout === 'drawers') pair(true);
      else if (fx1 - fx0 >= 0.5) {
        const xm = (fx0 + fx1) / 2;
        fronts.push({ kind: 'door', bay: bi, hinge: 'l', x0: fx0, x1: xm - GAP / 2, y0: below[0], y1: below[1], row: 1 });
        fronts.push({ kind: 'door', bay: bi, hinge: 'r', x0: xm + GAP / 2, x1: fx1, y0: below[0], y1: below[1], row: 1 });
      } else fronts.push({ kind: 'door', bay: bi, hinge: 'l', x0: fx0, x1: fx1, y0: below[0], y1: below[1], row: 1 });
    }
  }

  // sinks: one in the middle of each sink bay, set back from the front edge
  const sinks = bays.filter((b) => b.kind === 'sink').map((b) => {
    const bw = b.x1 - b.x0, s = bowl(p.sink, bw);
    return { x: (b.x0 + b.x1) / 2, z: D / 2 - (p.sink === 'vessel' ? 0.045 : 0.07) - s.d / 2, bowl: s, bayW: bw, faucetZ: -D / 2 + 0.075 };
  });

  return { W, D, H, Wc, zBack, zF, zCf, yTop0, yC0, yC1, hTop, bays, fronts, sinks, dc: zCf - zBack };
}
