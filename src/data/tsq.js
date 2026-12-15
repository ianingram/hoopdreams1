// TIMES SQUARE — a register for the Shooting Booth, built the Halo-Deck way, from OpenStreetMap.
// tsq.json is generated from an OpenStreetMap extract (42nd–49th Streets, 6th–8th Avenues, fetched 15 Dec 2026):
// every building footprint at its true place, extruded to its recorded height. Most heights come from
// New York City's building data as imported into OpenStreetMap; places are metres EAST and NORTH of the
// court, which stands on the Broadway pedestrian plaza between 45th and 46th Streets (40.75795 N, 73.98560 W),
// laid along the Manhattan grid (29° east of true north).
//
// What is MEASURED: footprints and heights (OpenStreetMap / NYC); One Times Square, 363 ft (110.6 m) to the
// roof — the ball structure in OpenStreetMap starts at the same 110.6 m; 4 Times Square, 809 ft (247 m) to
// its roof and 1,118 ft (341 m) to its antenna; the TKTS Red Steps (28 steps, glass), Duffy Square and the
// Broadway plazas, the streets and avenues.
//
// What is NOT measured (schematic): buildings with no recorded height (levels × 3.6 m, or 16 m); facade
// materials (each building wears one of six Gemini-photographed Midtown skins chosen by its material); road
// widths (by street class); the signs — every face that looks onto the square between 42nd and 47th carries a
// screen at a schematic size, and One Times Square is wrapped in them, as it is. The screens show Hoop Dreams
// and invented products and shows, never anyone's real advertising. The crowd and the traffic are invented;
// Seventh Avenue and the cross streets at the court are shown closed for the game.
import DATA from './tsq.json';

// Seventh Avenue and the cross streets meet right at the court: for the game they are closed to traffic and paved over
{
  const segD = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, (-a[0] * dx - a[1] * dy) / L)); return Math.hypot(a[0] + dx * t, a[1] + dy * t); };
  DATA.roads.forEach((r) => { if (!r.plaza && r.p.some((q, i) => i < r.p.length - 1 && segD(q, r.p[i + 1]) < 22)) r.closed = true; });
}

export const TSQ = {
  origin: DATA.origin,
  places: [],
  elms: [],
  prisms: DATA.buildings,
  screens: DATA.screens,
  roads: DATA.roads,
  plazas: DATA.plazas,
  ball: DATA.ball,
  antenna: DATA.antenna,
  ground: { far: [150, 146, 140], near: [118, 116, 112] },   // sidewalk and plaza paving
  spine: [[-74.6, -169.4], [57.4, 132.5]],                     // One Times Square to the Red Steps, metres
  sun: { az: 200, el: 40 },
  sources: [
    ['OpenStreetMap — building footprints and heights (© OpenStreetMap contributors, ODbL)', 'https://www.openstreetmap.org/#map=17/40.7580/-73.9856'],
    ['One Times Square — 363 ft (111 m) roof, 25 floors', 'https://en.wikipedia.org/wiki/One_Times_Square'],
    ['4 Times Square — 809 ft roof, 1,118 ft to the antenna', 'https://en.wikipedia.org/wiki/4_Times_Square'],
    ['Times Square Tower — 726 ft (Skyscraper Center)', 'https://www.skyscrapercenter.com/new-york-city/times-square-tower/1226/'],
    ['Duffy Square and the TKTS Red Steps', 'https://en.wikipedia.org/wiki/Duffy_Square'],
  ],
  notes: 'Every building is its OpenStreetMap footprint at its true place, extruded to its recorded height (mostly New York City building data). Buildings without a height are estimated from their floors. Facade colours, road widths and the screens are schematic, and the screens show Hoop Dreams and invented products and shows, never real advertising.',
};

// the two hoops of the court, 12.7 m either side of centre along the Manhattan grid
const AZ = 29 * Math.PI / 180, R = 12.7;
export const TSQ_NORTH = { e: Math.sin(AZ) * R, n: Math.cos(AZ) * R };
export const TSQ_SOUTH = { e: -Math.sin(AZ) * R, n: -Math.cos(AZ) * R };

// ---- the crowd: Gemini-painted New Yorkers and visitors, keyed off magenta and cut apart (booth/tsq/crowd) ----
// [width in px at 200 px tall, height in metres from head to feet, 1 = cheering]
const SPRITES = [[355,1.73,0],[75,1.73,0],[69,1.66,0],[68,1.74,0],[63,1.67,0],[67,1.71,0],[62,1.68,0],[327,2.07,0],[252,2.02,0],[69,1.99,0],[70,1.83,0],[59,1.56,0],[73,1.66,0],[71,1.64,0],[128,1.67,0],[306,1.66,0],[60,1.89,0],[63,2.12,0],[60,1.71,0],[65,1.79,0],[336,1.88,0],[62,1.92,0],[489,2.25,1],[132,2.09,1],[149,1.76,1],[63,1.59,1],[62,1.62,1],[77,1.64,1],[72,1.5,1],[221,1.66,1],[77,1.74,1],[71,1.64,1]];
export const CROWD_SPRITES = SPRITES.map(([w, m, cheer], i) => ({ src: `booth/tsq/crowd/p${String(i).padStart(2, '0')}.webp`, aspect: w / 200, m, cheer: !!cheer }));
{
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ALONG = [Math.sin(AZ), Math.cos(AZ)], ACROSS = [Math.cos(AZ), -Math.sin(AZ)];
  const at = (a, c) => ({ e: ALONG[0] * a + ACROSS[0] * c, n: ALONG[1] * a + ACROSS[1] * c });
  const onCourt = (p) => { const a = p.e * ALONG[0] + p.n * ALONG[1], c = p.e * ACROSS[0] + p.n * ACROSS[1]; return Math.abs(a) < 17.5 && Math.abs(c) < 10; };
  const cheer = CROWD_SPRITES.map((s, i) => (s.cheer ? i : -1)).filter((i) => i >= 0), walk = CROWD_SPRITES.map((s, i) => (s.cheer ? -1 : i)).filter((i) => i >= 0);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const people = [];
  // courtside: a row of fans down each sideline and a knot behind each basket
  for (const side of [-1, 1]) for (let a = -13; a <= 13; a += 2.2 + rnd() * 2.2) people.push({ ...at(a + rnd() * 0.6, side * (10.6 + rnd() * 2.4)), i: pick(rnd() < 0.7 ? cheer : walk), fan: true });
  for (const end of [-1, 1]) for (let c = -8; c <= 8; c += 2.4 + rnd() * 2.4) people.push({ ...at(end * (18.2 + rnd() * 3), c), i: pick(rnd() < 0.6 ? cheer : walk), fan: true });
  // the plaza and the sidewalks: people strolling, standing, looking up
  const inside = (pt, poly) => { let o = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) o = !o; } return o; };
  for (const pz of DATA.plazas) {
    let xs = pz.map((q) => q[0]), ys = pz.map((q) => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), area = (x1 - x0) * (y1 - y0);
    for (let k = 0; k < Math.min(220, area / 30); k++) {
      const p = [x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0)];
      if (Math.hypot(p[0], p[1]) > 260 || !inside(p, pz) || onCourt({ e: p[0], n: p[1] })) continue;
      people.push({ e: p[0], n: p[1], i: pick(walk) });
    }
  }
  for (const rd of DATA.roads) {
    if (rd.plaza) continue;
    for (let s = 0; s < rd.p.length - 1; s++) {
      const a = rd.p[s], b = rd.p[s + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue;
      const ox = -(b[1] - a[1]) / L, oy = (b[0] - a[0]) / L;
      for (let t = rnd() * 9; t < L; t += 5 + rnd() * 12) {
        const side = rnd() < 0.5 ? -1 : 1, w = rd.w / 2 + 1.2 + rnd() * 2.6;
        const p = [a[0] + (b[0] - a[0]) * (t / L) + ox * side * w, a[1] + (b[1] - a[1]) * (t / L) + oy * side * w];
        if (Math.hypot(p[0], p[1]) > 220 || onCourt({ e: p[0], n: p[1] })) continue;
        people.push({ e: p[0], n: p[1], i: pick(walk) });
      }
    }
  }
  // the closed streets round the court fill up with people who stopped to watch
  for (const rd of DATA.roads) {
    if (!rd.closed) continue;
    for (let s = 0; s < rd.p.length - 1; s++) {
      const a = rd.p[s], b = rd.p[s + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue;
      const ox = -(b[1] - a[1]) / L, oy = (b[0] - a[0]) / L;
      for (let t = rnd() * 4; t < L; t += 2.5 + rnd() * 5) {
        const w = (rnd() - 0.5) * rd.w;
        const p = [a[0] + (b[0] - a[0]) * (t / L) + ox * w, a[1] + (b[1] - a[1]) * (t / L) + oy * w];
        const r = Math.hypot(p[0], p[1]); if (r > 90 || onCourt({ e: p[0], n: p[1] }) || rnd() < r / 120) continue;
        people.push({ e: p[0], n: p[1], i: pick(rnd() < 0.3 ? cheer : walk) });
      }
    }
  }
  people.forEach((p) => { p.flip = rnd() < 0.5; p.sway = rnd() * 6.28; });
  TSQ.crowd = people;
  TSQ.crowdSprites = CROWD_SPRITES;
}

// ---- facade skins: Gemini photographs of Midtown walls, cropped to whole bays and floors so they tile (booth/tsq/fac) ----
// tw × th = the metres one tile covers; avg = its average colour (for faces too far to texture)
TSQ.facades = {"brick":{"th":14,"tw":14.0,"avg":[134,118,110]},"dark":{"th":26.6,"tw":28.9,"avg":[42,44,47]},"glass":{"th":27,"tw":26.6,"avg":[118,151,175]},"green":{"th":58,"tw":57.4,"avg":[136,162,158]},"limestone":{"th":19,"tw":19.3,"avg":[168,168,163]},"terracotta":{"th":18,"tw":20.9,"avg":[166,156,142]}};
// which skin a building wears, from its material in the register and its own random number
TSQ.skinFor = (b) => (b.k === 'brick' ? 'brick' : b.k === 'stone' ? (b.v < 0.62 ? 'limestone' : 'terracotta') : b.k === 'glass' ? (b.v < 0.36 ? 'glass' : b.v < 0.68 ? 'dark' : 'green') : null);
// ---- the billboards: invented products and shows only, painted by Gemini (booth/tsq/ads); a = width ÷ height ----
TSQ.ads = [{"k":"ball","a":1.0,"avg":[24,26,42]},{"k":"burger","a":2.239,"avg":[156,70,34]},{"k":"court","a":1.935,"avg":[58,90,87]},{"k":"drink","a":0.572,"avg":[237,159,55]},{"k":"dunk","a":1.778,"avg":[81,66,79]},{"k":"music","a":0.729,"avg":[56,28,57]},{"k":"musical","a":0.557,"avg":[79,40,43]},{"k":"phone","a":0.572,"avg":[37,39,110]},{"k":"phone2","a":0.572,"avg":[18,29,62]},{"k":"series","a":1.749,"avg":[26,36,39]},{"k":"skyline","a":2.286,"avg":[158,116,107]},{"k":"sneaker","a":1.93,"avg":[34,17,21]},{"k":"watch","a":1.0,"avg":[33,27,20]}];
