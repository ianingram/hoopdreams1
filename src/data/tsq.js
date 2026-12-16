// TIMES SQUARE — a register for the Shooting Booth, built the Halo-Deck way.
// The buildings within 300 m of the court are New York City's own 3-D Building Model (Office of Technology and
// Innovation, LoD2 CityGML from the 2014 aerial survey): every wall at its surveyed place and height, setbacks and
// all. Farther out, the same model's footprints are extruded to their heights. Streets, plazas and the TKTS steps
// come from OpenStreetMap.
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
  const C0 = DATA.court, segD = (a, b) => { const ax = a[0] - C0.e, ay = a[1] - C0.n, dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, (-ax * dx - ay * dy) / L)); return Math.hypot(ax + dx * t, ay + dy * t); };
  DATA.roads.forEach((r) => { if (!r.plaza && r.p.some((q, i) => i < r.p.length - 1 && segD(q, r.p[i + 1]) < 8)) r.closed = true; });
}

export const TSQ = {
  origin: DATA.origin,
  places: [],
  elms: [],
  prisms: DATA.buildings,
  walls: DATA.walls,
  court: DATA.court,
  screens: DATA.screens,
  roads: DATA.roads,
  plazas: DATA.plazas,
  ball: DATA.ball,
  antenna: DATA.antenna,
  ground: { far: [150, 146, 140], near: [118, 116, 112] },   // sidewalk and plaza paving
  spine: [[-74.6, -169.4], [100, 225]],                        // One Times Square up through the Red Steps to 47th, metres
  sun: { az: 200, el: 40 },
  sources: [
    ['NYC 3-D Building Model — every building, LoD2, from the 2014 aerial survey (NYC OTI, NYC Open Data)', 'https://data.cityofnewyork.us/d/tnru-abg2'],
    ['OpenStreetMap — streets, plazas, the TKTS steps and building materials (© OpenStreetMap contributors, ODbL)', 'https://www.openstreetmap.org/#map=17/40.7580/-73.9856'],
    ['One Times Square — 363 ft (111 m) roof, 25 floors', 'https://en.wikipedia.org/wiki/One_Times_Square'],
    ['4 Times Square — 809 ft roof, 1,118 ft to the antenna', 'https://en.wikipedia.org/wiki/4_Times_Square'],
    ['Times Square Tower — 726 ft (Skyscraper Center)', 'https://www.skyscrapercenter.com/new-york-city/times-square-tower/1226/'],
    ['Duffy Square and the TKTS Red Steps', 'https://en.wikipedia.org/wiki/Duffy_Square'],
  ],
  notes: 'The buildings are New York City\'s 3-D Building Model (2014 survey): walls at their surveyed places and heights near the court, footprints extruded farther out; anything built since 2014 is missing. The court stands where the square is widest, between 46th and 47th Streets just south of the Red Steps. Facade colours, road widths and the screens are schematic, and the screens show Hoop Dreams and invented products and shows, never real advertising.',
};

// the TKTS Red Steps: 28 red glass steps rising north over the ticket booth, about 16 ft (4.9 m) at the top.
// Drawn as ten slabs on the OpenStreetMap footprint, each from the ground up to its own tread.
{
  const i = DATA.buildings.findIndex((b) => b.k === 'red');
  if (i >= 0) {
    const tk = DATA.buildings.splice(i, 1)[0], A = DATA.court.az * Math.PI / 180, al = [Math.sin(A), Math.cos(A)];
    const along = (q) => q[0] * al[0] + q[1] * al[1], a0 = Math.min(...tk.p.map(along)), a1 = Math.max(...tk.p.map(along));
    // clip the footprint to the part north of a given along-line (Sutherland–Hodgman, one edge)
    const north = (poly, cut) => { const out = []; for (let k = 0; k < poly.length; k++) { const p = poly[k], q = poly[(k + 1) % poly.length], ip = along(p) >= cut, iq = along(q) >= cut; if (ip) out.push(p); if (ip !== iq) { const t = (cut - along(p)) / (along(q) - along(p)); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return out; };
    const N = 10, TOP = 4.9;
    for (let k = 0; k < N; k++) { const p = north(tk.p, a0 + (a1 - a0) * (k / N) * 0.92); if (p.length >= 3) DATA.buildings.push({ p, h: (TOP * (k + 1)) / N, k: 'red', v: 0.5, name: k ? undefined : 'TKTS Red Steps' }); }
    DATA.redSteps = { p: tk.p, a0, a1: a0 + (a1 - a0) * 0.92, top: TOP, n: N, al };
  }
}
// the two hoops of the court, 12.7 m either side of centre along the Manhattan grid
// the court stands in the widest open part of the square: the plaza between 46th and 47th Streets, just south of the
// TKTS Red Steps, its long axis up the middle of the bowtie. Found by searching every position and angle for the
// most room to the nearest building (16.6 m) without touching a roadway or the steps.
const CT = DATA.court, AZ = CT.az * Math.PI / 180, R = 12.7;
export const TSQ_AZ = CT.az;
export const TSQ_NORTH = { e: CT.e + Math.sin(AZ) * R, n: CT.n + Math.cos(AZ) * R };
export const TSQ_SOUTH = { e: CT.e - Math.sin(AZ) * R, n: CT.n - Math.cos(AZ) * R };

// ---- the crowd: Gemini-painted New Yorkers and visitors, keyed off magenta and cut apart (booth/tsq/crowd) ----
// [width in px at 200 px tall, height in metres from head to feet, 1 = cheering]
const SPRITES = [[355,1.73,0],[75,1.73,0],[69,1.66,0],[68,1.74,0],[63,1.67,0],[67,1.71,0],[62,1.68,0],[327,2.07,0],[252,2.02,0],[69,1.99,0],[70,1.83,0],[59,1.56,0],[73,1.66,0],[71,1.64,0],[128,1.67,0],[306,1.66,0],[60,1.89,0],[63,2.12,0],[60,1.71,0],[65,1.79,0],[336,1.88,0],[62,1.92,0],[489,2.25,1],[132,2.09,1],[149,1.76,1],[63,1.59,1],[62,1.62,1],[77,1.64,1],[72,1.5,1],[221,1.66,1],[77,1.74,1],[71,1.64,1]];
export const CROWD_SPRITES = SPRITES.map(([w, m, cheer], i) => ({ src: `booth/tsq/crowd/p${String(i).padStart(2, '0')}.webp`, aspect: w / 200, m, cheer: !!cheer }));
{
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ALONG = [Math.sin(AZ), Math.cos(AZ)], ACROSS = [Math.cos(AZ), -Math.sin(AZ)];
  const at = (a, c) => ({ e: CT.e + ALONG[0] * a + ACROSS[0] * c, n: CT.n + ALONG[1] * a + ACROSS[1] * c });
  const onCourt = (p) => { const x = p.e - CT.e, y = p.n - CT.n, a = x * ALONG[0] + y * ALONG[1], c = x * ACROSS[0] + y * ACROSS[1]; return Math.abs(a) < 17.5 && Math.abs(c) < 10; };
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
      if (Math.hypot(p[0] - CT.e, p[1] - CT.n) > 260 || !inside(p, pz) || onCourt({ e: p[0], n: p[1] })) continue;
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
        if (Math.hypot(p[0] - CT.e, p[1] - CT.n) > 220 || onCourt({ e: p[0], n: p[1] })) continue;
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
        const r = Math.hypot(p[0] - CT.e, p[1] - CT.n); if (r > 90 || onCourt({ e: p[0], n: p[1] }) || rnd() < r / 120) continue;
        people.push({ e: p[0], n: p[1], i: pick(rnd() < 0.3 ? cheer : walk) });
      }
    }
  }
  // the Red Steps fill with people sitting and standing, watching the court
  const RS = DATA.redSteps;
  if (RS) {
    for (let k = people.length - 1; k >= 0; k--) if (inside([people[k].e, people[k].n], RS.p)) people.splice(k, 1);
    const acr = [RS.al[1], -RS.al[0]], c0 = RS.p.reduce((m, q) => [m[0] + q[0] / RS.p.length, m[1] + q[1] / RS.p.length], [0, 0]);
    for (let k = 0; k < RS.n; k++) {
      const a = RS.a0 + (RS.a1 - RS.a0) * ((k + 0.55) / RS.n), u = (RS.top * (k + 1)) / RS.n;
      for (let j = 0; j < 4; j++) {
        if (rnd() < 0.35) continue;
        const c = (rnd() - 0.5) * 11, ca = a - (c0[0] * RS.al[0] + c0[1] * RS.al[1]);
        const e = c0[0] + RS.al[0] * ca + acr[0] * c, n = c0[1] + RS.al[1] * ca + acr[1] * c;
        if (inside([e, n], RS.p)) people.push({ e, n, u, i: pick(rnd() < 0.5 ? cheer : walk), fan: true });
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
TSQ.skinFor = (b) => (b.k === 'red' ? null : b.k === 'brick' ? 'brick' : b.k === 'stone' ? (b.v < 0.62 ? 'limestone' : 'terracotta') : b.k === 'glass' ? (b.v < 0.36 ? 'glass' : b.v < 0.68 ? 'dark' : 'green') : null);
// ---- the billboards: invented products and shows, and Amenti.live's own (booth/tsq/ads, all painted by Gemini); a = width ÷ height ----
TSQ.ads = [{"k":"ball","a":1.0,"avg":[24,26,42]},{"k":"burger5","a":1.749,"avg":[165,148,120]},{"k":"court","a":1.935,"avg":[58,90,87]},{"k":"drink","a":0.572,"avg":[237,159,55]},{"k":"dunk","a":1.778,"avg":[81,66,79]},{"k":"music","a":0.729,"avg":[56,28,57]},{"k":"musical","a":0.557,"avg":[79,40,43]},{"k":"phone","a":0.572,"avg":[37,39,110]},{"k":"phone2","a":0.572,"avg":[18,29,62]},{"k":"series","a":1.749,"avg":[26,36,39]},{"k":"skyline","a":2.286,"avg":[158,116,107]},{"k":"sneaker","a":1.93,"avg":[34,17,21]},{"k":"watch","a":1.0,"avg":[33,27,20]},{"k":"amenti-council","a":1.749,"avg":[24,19,12]},{"k":"amenti-legends","a":1.749,"avg":[50,41,29]},{"k":"amenti-legends2","a":1.749,"avg":[41,33,21]},{"k":"amenti-pyramid","a":2.286,"avg":[18,14,8]},{"k":"amenti-pyramid2","a":2.286,"avg":[21,18,13]},{"k":"amenti-tablet","a":1.0,"avg":[31,33,23]},{"k":"amenti-tall","a":0.572,"avg":[32,27,22]}];
