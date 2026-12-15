import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Target, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { MALL, MALL_EAST_SPOT } from './data/mall.js';
import { TSQ, TSQ_NORTH, TSQ_SOUTH, TSQ_AZ } from './data/tsq.js';
import { TEST_PLAYERS } from './data/testPlayers.js';

// ---------------------------------------------------------------------------
// SHOOTING BOOTH
// World units are metres. x = left/right, y = up, z = away from the shooter.
// The shooter releases from z ≈ 0.3. The rim drifts, turns, comes in and backs off.
// Rhythm: two dribbles (two taps), then hold to rise, drag to aim, release to shoot.
// ---------------------------------------------------------------------------

const G = 9.81;
const RIM_Y = 3.05;
const RIM_R = 0.2286;
const BALL_R = 0.12;
const RIM_TO_BOARD = 0.38;
const BOARD_HALF_W = 0.915;
const BOARD_HALF_H = 0.535;
const BOARD_UP = 0.385;
const RELEASE = { x: 0.22, y: 2.3, z: 0.3 };
const DRIBBLE = { x: 0.38, z: 0.7 };
const LAUNCH = (52 * Math.PI) / 180;
const CAM = { y: 2.0, z: -2.0 };
const now = () => performance.now() / 1000;
const M_TO_FT = 3.28084;
// Official court markings, all in metres, measured from the rim centre or the baseline.
// rimFromBase: baseline to rim centre · ftFromBase: baseline to the far edge of the free-throw line
// laneW: full lane width · arc / corner: 3-point radius and corner distance · cornerLen: corner straight from the baseline
// hashes: lane space marks measured from the baseline · width / length: full court
const ft = (f, i = 0) => (f * 12 + i) * 0.0254;
const COURTS = {
  nba:  { label: 'NBA',  rimFromBase: ft(5, 3), ftFromBase: ft(19), laneW: ft(16), ftR: ft(6), arc: ft(23, 9), corner: ft(22), cornerLen: ft(14), ra: ft(4), hashes: [ft(7), ft(8), ft(11), ft(14)], width: ft(50), length: ft(94), cc: ft(6) },
  ncaa: { label: 'NCAA', rimFromBase: ft(5, 3), ftFromBase: ft(19), laneW: ft(12), ftR: ft(6), arc: ft(22, 1.75), corner: ft(21, 8), cornerLen: ft(9, 10.5), ra: ft(4), hashes: [ft(7), ft(8), ft(11), ft(14)], width: ft(50), length: ft(94), cc: ft(6) },
  hs:   { label: 'High School', rimFromBase: ft(5, 3), ftFromBase: ft(19), laneW: ft(12), ftR: ft(6), arc: ft(19, 9), corner: ft(19, 9), cornerLen: ft(5, 3), ra: 0, hashes: [ft(7), ft(8), ft(11), ft(14)], width: ft(50), length: ft(84), cc: ft(6) },
  fiba: { label: 'FIBA', rimFromBase: 1.575, ftFromBase: 5.8, laneW: 4.9, ftR: 1.8, arc: 6.75, corner: 6.6, cornerLen: 2.99, ra: 1.25, hashes: [1.75, 1.85, 2.70, 3.55], width: 15, length: 28, cc: 1.8 },
};
// Painted backdrops (Gemini, Ashcan School manner). ground = where the painting's ground line sits, as a fraction from the top.
// court / paint / line / oob = surface colours picked to sit inside each painting; light = warm pool colour and where it comes from.
const SCENES = {
  harlem:   { label: 'Harlem',   src: 'booth/harlem.jpg',   ground: 0.766, court: '#2f5a4c', paint: '#9c3d22', line: 'rgba(246,236,214,0.88)', oob: '#5b4a3e', light: ['rgba(255,170,90,0.22)', 0.15] },
  village:  { label: 'Village',  src: 'booth/village.jpg',  ground: 0.80, court: '#3d5566', paint: '#8a4a2c', line: 'rgba(244,238,220,0.85)', oob: '#5c5a55', light: ['rgba(255,214,150,0.18)', 0.5] },
  brooklyn: { label: 'Brooklyn', src: 'booth/brooklyn.jpg', ground: 0.678, court: '#24465e', paint: '#7d3427', line: 'rgba(238,236,246,0.82)', oob: '#3b3d4d', light: ['rgba(255,150,120,0.16)', 0.8] },
  cruise:   { label: 'Cruise ship', deck: true, court: '#2a6f8a', paint: '#1f5570', line: 'rgba(255,255,255,0.9)', oob: '#9a6b43', light: ['rgba(255,236,200,0.16)', 0.5],
    ports: [
      { key: 'ny',        label: 'New York Harbor',  ground: 0.842 },
      { key: 'nassau',    label: 'Nassau, Bahamas',  ground: 0.75 },
      { key: 'sanjuan',   label: 'San Juan, Puerto Rico', ground: 0.82 },
      { key: 'rio',       label: 'Rio de Janeiro',   ground: 0.82 },
      { key: 'capetown',  label: 'Cape Town',        ground: 0.794 },
      { key: 'santorini', label: 'Santorini',        ground: 0.8 },
      { key: 'barcelona', label: 'Barcelona',        ground: 0.833 },
      { key: 'sydney',    label: 'Sydney',           ground: 0.807 },
    ] },
  mall:     { label: 'National Mall · Monument', world: MALL, heli: true, facing: 'west', active: true, place: 'The National Mall · facing the Washington Monument', sky: 'booth/mall/sky-sunset.jpg', skyBase: 0.86,
              sun: { az: 292, el: 6 }, haze: [236, 186, 150], gain: 0.78, grass: ['#c9a47e', '#5a7a3a'],
              court: '#2c5f86', paint: '#a8322a', line: 'rgba(255,255,255,0.92)', oob: '#5d8a3c', light: ['rgba(255,230,180,0.14)', 0.2] },
  mallEast: { label: 'National Mall · Capitol', world: MALL, heli: true, facing: 'east', active: true, spot: MALL_EAST_SPOT, sun: { az: 250, el: 34 }, place: 'The National Mall · facing the Capitol', sky: 'booth/mall/sky-afternoon.jpg',
              court: '#2c5f86', paint: '#a8322a', line: 'rgba(255,255,255,0.92)', oob: '#5d8a3c', light: ['rgba(255,230,180,0.14)', 0.8] },
  tsqNorth: { label: 'Times Square · Red Steps', world: TSQ, heading: TSQ_AZ, spot: TSQ_NORTH, active: true, place: 'Times Square · facing Duffy Square and the Red Steps', sky: 'booth/mall/sky-afternoon.jpg',
              court: '#1d2b4a', paint: '#d2491f', line: 'rgba(255,255,255,0.92)', oob: '#77746f', light: ['rgba(255,190,140,0.12)', 0.5] },
  tsqSouth: { label: 'Times Square · One Times Sq', world: TSQ, heading: TSQ_AZ + 180, spot: TSQ_SOUTH, active: true, place: 'Times Square · facing One Times Square', sky: 'booth/mall/sky-afternoon.jpg',
              court: '#1d2b4a', paint: '#d2491f', line: 'rgba(255,255,255,0.92)', oob: '#77746f', light: ['rgba(255,190,140,0.12)', 0.5] },
  plain:    { label: 'Plain',    src: null, court: '#1d4a5c', paint: '#9a3412', line: 'rgba(241,245,249,0.8)', oob: '#2b3644', light: null },
};
const FENCE_Z = 11;
// The ladder: start under the rim and earn your way back. Distances are release-to-rim-centre in metres.
const LADDER = (c) => [
  { label: '5 ft', d: ft(5) },
  { label: '8 ft', d: ft(8) },
  { label: '10 ft', d: ft(10) },
  { label: '12 ft', d: ft(12) },
  { label: 'Free throw', d: c.ftFromBase - c.rimFromBase },
  { label: '17 ft', d: ft(17) },
  { label: '20 ft', d: ft(20) },
  { label: 'Three', d: c.arc + 0.15 },
];
const STEP_BACK = 3; // makes in a row to earn the next spot
// Where you stand around the rim. deg = angle from the court's centre line (0 = top of the key).
const ANGLES = [
  { key: 'lc', label: 'Left corner',  short: 'L corner', deg: -80 },
  { key: 'lw', label: 'Left wing',    short: 'L wing',   deg: -45 },
  { key: 'top', label: 'Top of the key', short: 'Top',   deg: 0 },
  { key: 'rw', label: 'Right wing',   short: 'R wing',   deg: 45 },
  { key: 'rc', label: 'Right corner', short: 'R corner', deg: 80 },
];
const TOP = 2;
// distance for a ladder spot at an angle: the three follows the arc, then the straight corner line
const spotDist = (c, i, a) => {
  const L = LADDER(c);
  if (i < L.length - 1) return L[i].d;
  const th = Math.abs((ANGLES[a].deg * Math.PI) / 180);
  const onArc = c.arc * Math.sin(th) <= c.corner ? c.arc : c.corner / Math.sin(th);
  return onArc + 0.15;
};
// standing at an angle = the court turned the other way in front of you, rim still dead ahead
const homeFor = (c, i = 0, a = TOP) => ({ x: 0, z: RELEASE.z + spotDist(c, i, a), yaw: (ANGLES[a].deg * Math.PI) / 180 });
const HOME = homeFor(COURTS.nba, 0, TOP);

const speedFor = (d, h = RIM_Y - RELEASE.y, ang = LAUNCH) =>
  Math.sqrt((G * d * d) / (2 * Math.cos(ang) ** 2 * (d * Math.tan(ang) - h)));

// The jump: the ball rises for JUMP_T seconds to the top, then comes down. Release at the top for a true shot.
// e = release timing, -1 (as you leave the floor) … 0 (the top) … +1 (landing). band = half-width of the green window in e.
// At the window's edge the shot is 1.2% too soft or too hard, which is about the room a ball has to go in.
const JUMP_T = 0.5;
const LEVELS = {
  rookie: { label: 'Rookie', band: 0.42, jit: 0.15, drag: false, note: 'Wide window, auto-aim' },
  hooper: { label: 'Hooper', band: 0.22, jit: 0.45, drag: true, note: 'Like a good high-school shooter' },
  pro:    { label: 'Pro',    band: 0.11, jit: 0.7,  drag: true, note: 'Tight window, no help' },
};
const EMPTY_STATS = { makes: 0, att: 0, streak: 0, best: 0, last: [] };
const V_MIN = speedFor(2.5);
const V_MAX = speedFor(10);

const MODES = {
  still: { label: 'Still', note: 'Start at 5 ft, earn your way back' },
  drift: { label: 'Drift', note: 'Rim moves between shots' },
  live: { label: 'Live', note: 'Rim never stops moving' },
};

// ---- the active sky, as in Moon Racer (index.html: sunAngles, paintSky) ----
// Where the sun is for a place and a moment: day angle, declination, equation of time, hour angle.
// Good to well under a degree. Then three palettes, day, dusk and night, blended by the sun's height.
function sunAngles(date, lat, lon) {
  const rad = Math.PI / 180, deg = 180 / Math.PI;
  const d = date.getTime() / 86400000 - 10957.5;
  const L = (280.460 + 0.9856474 * d) % 360, g = ((357.528 + 0.9856003 * d) % 360) * rad;
  const lam = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad, eps = (23.439 - 0.0000004 * d) * rad;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * deg, dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24, lst = ((gmst * 15 + lon) % 360 + 360) % 360;
  const H = ((lst - ra + 540) % 360 - 180) * rad, la = lat * rad;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  let az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(la) - Math.tan(dec) * Math.cos(la));
  az = (az * deg + 180) % 360;
  return { alt: alt * deg, az: (az + 360) % 360 };
}
const SKY_DAY = { zenith: [63, 127, 166], high: [121, 179, 205], mid: [168, 212, 228], low: [203, 230, 236], band: [230, 223, 201] };
const SKY_DUSK = { zenith: [22, 34, 86], high: [86, 68, 142], mid: [206, 104, 132], low: [248, 138, 82], band: [255, 196, 64] };
const SKY_NIGHT = { zenith: [8, 12, 30], high: [14, 22, 44], mid: [24, 34, 58], low: [36, 46, 70], band: [58, 64, 82] };
const mixC = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
function skyPalette(alt) {
  const warmth = Math.max(-1, Math.min(1, alt / 18));
  const below = Math.max(0, Math.min(1, -alt / 12));
  const span = 0.6, near = Math.max(0, Math.min(1, (span - Math.abs(warmth)) / span)), hw = near * near * (3 - 2 * near);
  const out = {};
  for (const k in SKY_DAY) out[k] = mixC(mixC(SKY_DAY[k], SKY_DUSK[k], hw), SKY_NIGHT[k], below);
  return out;
}
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const STARS = Array.from({ length: 140 }, (_, i) => ({ u: Math.abs(Math.sin(i * 91.7)) , v: Math.abs(Math.sin(i * 47.3 + 1)), m: 0.4 + Math.abs(Math.sin(i * 13.1)) * 0.6 }));

// ---- Marine One: the VH-92A Patriot (Sikorsky S-92 type) in the white-top livery over Marine green ----
// Published size: rotor 56 ft 4 in (17.17 m) across, four blades; overall height 15 ft 5 in (4.70 m); width 17 ft 2 in.
// The fuselage is built as simple solids to those overall sizes; the shapes within them are schematic.
// Local frame: e = forward (nose), n = right, metres; the rotor hub sits over the cabin.
const HELI_WHITE = '#f1f1ec', HELI_GREEN = '#2e3a2b', HELI_GLASS = '#1b2731', HELI_DARK = '#20242a';
const HELI_PARTS = [
  { k: 'box', e: 0, n: 0, w: 10.6, d: 2.5, y0: 0.55, h: 1.25, col: HELI_GREEN },           // the lower fuselage
  { k: 'box', e: 0.1, n: 0, w: 10.4, d: 2.45, y0: 1.8, h: 1.15, col: HELI_WHITE },          // the white top
  { k: 'box', e: 5.9, n: 0, w: 1.4, d: 2.1, y0: 0.7, h: 1.15, col: HELI_GREEN },            // the nose
  { k: 'box', e: 5.75, n: 0, w: 1.2, d: 2.15, y0: 1.85, h: 0.75, col: HELI_GLASS },         // the cockpit glass
  { k: 'box', e: 0.4, n: 0, w: 4.6, d: 1.7, y0: 2.95, h: 0.75, col: HELI_WHITE },           // engines and gearbox fairing
  { k: 'box', e: -7.6, n: 0, w: 5.6, d: 0.95, y0: 2.0, h: 0.85, col: HELI_WHITE },          // the tail boom
  { k: 'box', e: -7.6, n: 0, w: 5.6, d: 0.97, y0: 1.75, h: 0.3, col: HELI_GREEN },
  { k: 'box', e: -10.5, n: 0, w: 1.3, d: 0.3, y0: 2.3, h: 2.3, col: HELI_WHITE },           // the tail fin
  { k: 'box', e: -10.2, n: 0, w: 1.0, d: 3.2, y0: 3.3, h: 0.14, col: HELI_WHITE },          // the stabiliser
  { k: 'box', e: -0.4, n: 1.55, w: 2.8, d: 0.8, y0: 0.45, h: 0.75, col: HELI_GREEN },       // the sponsons
  { k: 'box', e: -0.4, n: -1.55, w: 2.8, d: 0.8, y0: 0.45, h: 0.75, col: HELI_GREEN },
  { k: 'box', e: 4.6, n: 0, w: 0.35, d: 0.3, y0: 0, h: 0.6, col: HELI_DARK },               // the wheels
  { k: 'box', e: -0.4, n: 1.9, w: 0.5, d: 0.3, y0: 0, h: 0.55, col: HELI_DARK },
  { k: 'box', e: -0.4, n: -1.9, w: 0.5, d: 0.3, y0: 0, h: 0.55, col: HELI_DARK },
  { k: 'cyl', e: 0.4, n: 0, r: 0.35, y0: 3.7, h: 0.75, col: HELI_DARK },                    // the rotor mast
];
const ROTOR_R = 17.17 / 2, HUB = [0.4, 0, 4.55];
let HELI_FACES = null;
// A lofted hull: cross-sections (superellipses) from nose to tail, painted white above the waterline and Marine green
// below, with wraparound cockpit glass and five cabin windows a side. Local frame: [forward, right, up] in metres.
function buildHeli() {
  const F = [];
  const RGB = (h) => hexRgb(h);
  const W_ = RGB(HELI_WHITE), G_ = RGB(HELI_GREEN), GL = RGB(HELI_GLASS), DK = RGB(HELI_DARK), GOLD = [196, 170, 110];
  const face = (pts, col, out) => {
    // normal from the polygon, turned to point away from `out` (a point inside the solid)
    const a = pts[0], b = pts[1], c = pts[2];
    let n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const L = Math.hypot(...n) || 1; n = n.map((v) => v / L);
    const m = pts.reduce((s, q) => [s[0] + q[0] / pts.length, s[1] + q[1] / pts.length, s[2] + q[2] / pts.length], [0, 0, 0]);
    if ((m[0] - out[0]) * n[0] + (m[1] - out[1]) * n[1] + (m[2] - out[2]) * n[2] < 0) n = n.map((v) => -v);
    F.push({ pts, nrm: n, rgb: col, gloss: true });
  };
  const loft = (st, seg, ex, paint) => {
    const ring = st.map(([x, w, h, c]) => Array.from({ length: seg }, (_, i) => {
      const t = (i / seg) * Math.PI * 2, ct = Math.cos(t), sn = Math.sin(t);
      const sx = Math.sign(ct) * Math.abs(ct) ** (2 / ex), sz = Math.sign(sn) * Math.abs(sn) ** (2 / ex);
      return [x, sx * w, c + sz * h, sn, ct];
    }));
    for (let k = 0; k < st.length - 1; k++) for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg, A = ring[k][i], B = ring[k][j], C = ring[k + 1][j], D = ring[k + 1][i];
      const mid = [(st[k][0] + st[k + 1][0]) / 2, 0, (st[k][3] + st[k + 1][3]) / 2];
      face([A, B, C, D].map((q) => q.slice(0, 3)), paint(k, (A[3] + B[3]) / 2, (A[4] + B[4]) / 2, (st[k][0] + st[k + 1][0]) / 2), mid);
    }
    // caps
    const cap = (k) => { const r = ring[k].map((q) => q.slice(0, 3)); face(r, paint(k, 0, 1, st[k][0]), [st[k][0] + (k ? 1 : -1), 0, st[k][3]]); };
    cap(0); cap(st.length - 1);
  };
  // the fuselage: [x, half-width, half-height, centre height]
  const hull = [[7.3, 0.12, 0.16, 1.55], [7.0, 0.62, 0.56, 1.58], [6.4, 0.98, 0.86, 1.66], [5.5, 1.18, 1.08, 1.78], [4.4, 1.3, 1.2, 1.86],
                [2.4, 1.36, 1.26, 1.88], [-0.4, 1.36, 1.26, 1.88], [-2.6, 1.3, 1.2, 1.94], [-4.0, 1.02, 1.0, 2.16], [-5.6, 0.62, 0.64, 2.44],
                [-7.6, 0.42, 0.46, 2.6], [-9.6, 0.32, 0.4, 2.74], [-10.7, 0.24, 0.42, 2.86]];
  loft(hull, 18, 2.6, (k, sn, ct, x) => {
    if (x > 5.2 && sn > 0.12 && ct > -0.2 && x < 7.05) return GL;               // the cockpit glass wraps the nose
    if (x > 6.95) return G_;
    if (sn > -0.12) return Math.abs(sn + 0.12) < 0.06 && x < 5 ? GOLD : W_;       // white top, a fine gold line at the waterline
    return G_;
  });
  // the engine hump and gearbox over the cabin
  loft([[3.4, 0.2, 0.08, 3.06], [2.8, 0.82, 0.42, 3.12], [0.6, 0.9, 0.5, 3.2], [-1.8, 0.82, 0.42, 3.16], [-3.4, 0.3, 0.14, 3.0]], 14, 3, () => W_);
  // the tail fin, swept back, and the stabiliser
  const fin = [[-9.7, 2.9], [-10.9, 2.9], [-11.9, 5.0], [-11.1, 5.1]];
  const finPts = (y) => fin.map(([x, z]) => [x, y, z]);
  face(finPts(0.14), W_, [-10.8, 0, 3.9]); face(finPts(-0.14), W_, [-10.8, 0, 3.9]);
  for (let i = 0; i < 4; i++) { const a = fin[i], b = fin[(i + 1) % 4]; face([[a[0], 0.14, a[1]], [b[0], 0.14, b[1]], [b[0], -0.14, b[1]], [a[0], -0.14, a[1]]], W_, [-10.8, 0, 3.9]); }
  const stab = [[-11.2, 0.15, 4.75], [-11.9, 0.15, 4.8], [-12.0, 2.0, 4.82], [-11.5, 2.0, 4.8]];
  face(stab, W_, [-11.5, 1, 4.0]); face(stab.map(([x, y, z]) => [x, y, z + 0.1]), W_, [-11.5, 1, 6]);
  // wheels
  for (const [x, y] of [[4.6, 0], [-0.4, 1.95], [-0.4, -1.95]]) loft([[x + 0.32, 0.12, 0.05, 0.32], [x, 0.14, 0.3, 0.32], [x - 0.32, 0.12, 0.05, 0.32]].map(([a, w, h, c]) => [a, w, h, c]), 10, 2, () => DK);
  // the cabin windows, five a side, dark panes on the white
  for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x0 = 3.0 - i * 1.15, y = sd * 1.37, z0 = 2.05, z1 = 2.6;
    const pts = [[x0, y, z0], [x0 - 0.62, y, z0], [x0 - 0.62, y, z1], [x0, y, z1]];
    F.push({ pts, nrm: [0, sd, 0], rgb: GL, gloss: true, bias: -0.05 });
  }
  return F;
}
// sponsons: built beside the hull (kept separate so they can be offset to each side)
function heliSponsons() {
  const out = [];
  for (const sd of [-1, 1]) {
    const st = [[1.0, 0.06, 0.06], [0.6, 0.42, 0.36], [-1.4, 0.46, 0.4], [-2.1, 0.08, 0.06]];
    const seg = 12, cy = sd * 1.55, cz = 0.95;
    const ring = st.map(([x, w, h]) => Array.from({ length: seg }, (_, i) => { const t = (i / seg) * Math.PI * 2; return [x, cy + Math.cos(t) * w, cz + Math.sin(t) * h]; }));
    for (let k = 0; k < st.length - 1; k++) for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg, pts = [ring[k][i], ring[k][j], ring[k + 1][j], ring[k + 1][i]];
      const t = ((i + 0.5) / seg) * Math.PI * 2;
      out.push({ pts, nrm: [0, Math.cos(t), Math.sin(t)], rgb: hexRgb(HELI_GREEN), gloss: true });
    }
  }
  return out;
}

// ---- world solids → faces (in E,N,U metres). Built once per register. ----
const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
function buildWorld(W) {
  const faces = [];
  const quad = (pts, nrm, col, extra = {}) => faces.push({ pts, nrm, rgb: hexRgb(col), ...extra });
  const add = (a) => {
    if (a.k === 'box' || a.k === 'frustum') {
      const bw = a.k === 'box' ? a.w / 2 : a.b / 2, bd = a.k === 'box' ? a.d / 2 : a.b / 2;
      const tw = a.k === 'box' ? bw : a.t / 2, td = a.k === 'box' ? bd : a.t / 2;
      const y0 = a.y0, y1 = a.y0 + a.h;
      const B = [[-bw, -bd], [bw, -bd], [bw, bd], [-bw, bd]], T = [[-tw, -td], [tw, -td], [tw, td], [-tw, td]];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        const p = [[a.e + B[i][0], a.n + B[i][1], y0], [a.e + B[j][0], a.n + B[j][1], y0], [a.e + T[j][0], a.n + T[j][1], y1], [a.e + T[i][0], a.n + T[i][1], y1]];
        const mx = (B[i][0] + B[j][0]) / 2, my = (B[i][1] + B[j][1]) / 2, L = Math.hypot(mx, my) || 1;
        const slope = a.k === 'frustum' ? (bw - tw) / a.h : 0;
        const nrm = [mx / L, my / L, slope]; const nl = Math.hypot(...nrm); nrm[0] /= nl; nrm[1] /= nl; nrm[2] /= nl;
        quad(p, nrm, a.col);
        if (a.bands) {
          const top = a.bands.top || y1;
          for (let k = 0; k < a.bands.n; k++) {
            const f0 = (k + 0.62) / (a.bands.n + 0.2), f1 = f0 + 0.35 / (a.bands.n + 0.2);
            const lerp = (f) => [B[i][0] + (B[j][0] - B[i][0]) * f, B[i][1] + (B[j][1] - B[i][1]) * f];
            const q0 = lerp(f0), q1 = lerp(f1), o = 0.06;
            quad([[a.e + q0[0] + mx / L * o, a.n + q0[1] + my / L * o, y0 + 0.6], [a.e + q1[0] + mx / L * o, a.n + q1[1] + my / L * o, y0 + 0.6],
                  [a.e + q1[0] + mx / L * o, a.n + q1[1] + my / L * o, top], [a.e + q0[0] + mx / L * o, a.n + q0[1] + my / L * o, top]], nrm, '#000000', { band: a.bands.col, bias: -0.5 });
          }
        }
      }
      quad(T.map((t) => [a.e + t[0], a.n + t[1], y1]), [0, 0, 1], a.col);
    } else if (a.k === 'pyramid') {
      const h = a.b / 2, B = [[-h, -h], [h, -h], [h, h], [-h, h]];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, mx = (B[i][0] + B[j][0]) / 2, my = (B[i][1] + B[j][1]) / 2, L = Math.hypot(mx, my);
        const nrm = [mx / L * a.h, my / L * a.h, h]; const nl = Math.hypot(...nrm);
        quad([[a.e + B[i][0], a.n + B[i][1], a.y0], [a.e + B[j][0], a.n + B[j][1], a.y0], [a.e, a.n, a.y0 + a.h]], nrm.map((v) => v / nl), a.col);
      }
    } else if (a.k === 'cyl') {
      const N = 24;
      for (let i = 0; i < N; i++) {
        const t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2, tm = (t0 + t1) / 2;
        const c0 = [Math.cos(t0) * a.r, Math.sin(t0) * a.r], c1 = [Math.cos(t1) * a.r, Math.sin(t1) * a.r];
        quad([[a.e + c0[0], a.n + c0[1], a.y0], [a.e + c1[0], a.n + c1[1], a.y0], [a.e + c1[0], a.n + c1[1], a.y0 + a.h], [a.e + c0[0], a.n + c0[1], a.y0 + a.h]],
          [Math.cos(tm), Math.sin(tm), 0], a.bands && i % 2 ? shadeHex(a.col, 0.82) : a.col);
      }
      quad(Array.from({ length: N }, (_, i) => { const t = (i / N) * Math.PI * 2; return [a.e + Math.cos(t) * a.r, a.n + Math.sin(t) * a.r, a.y0 + a.h]; }), [0, 0, 1], a.col);
    } else if (a.k === 'dome') {
      const N = 24, R = 6;
      for (let r = 0; r < R; r++) {
        const p0 = (r / R) * Math.PI / 2, p1 = ((r + 1) / R) * Math.PI / 2;
        for (let i = 0; i < N; i++) {
          const t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2;
          const pt = (t, ph) => [a.e + Math.cos(t) * Math.cos(ph) * a.r, a.n + Math.sin(t) * Math.cos(ph) * a.r, a.y0 + Math.sin(ph) * a.h];
          const tm = (t0 + t1) / 2, pm = (p0 + p1) / 2;
          const nrm = [Math.cos(tm) * Math.cos(pm) / a.r, Math.sin(tm) * Math.cos(pm) / a.r, Math.sin(pm) / a.h]; const nl = Math.hypot(...nrm);
          quad(r === R - 1 ? [pt(t0, p0), pt(t1, p0), pt(t0, p1)] : [pt(t0, p0), pt(t1, p0), pt(t1, p1), pt(t0, p1)], nrm.map((v) => v / nl), a.col);
        }
      }
    }
  };
  W.places.forEach((pl) => { if (pl.parts) pl.parts(pl).forEach(add); });
  // extruded footprints (counter-clockwise, so the outward normal of an edge a→b is (dy, -dx))
  if (W.prisms) {
    const PAL = { glass: ['#4a5a6a', '#56687a', '#3e4c5b', '#6b7d8f'], brick: ['#8a5a46', '#7a4e3e', '#9a6a52', '#6e4a3c'], stone: ['#b9ad98', '#a8a090', '#c7bba4', '#9c9384'], red: ['#c1272d'] };
    // how close a face is to the square's spine (for the screens' glow at night)
    const A = W.spine ? W.spine[0] : null, B = W.spine ? W.spine[1] : null;
    const near = (x, y) => { if (!A) return 999; const ax = B[0] - A[0], ay = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * ax + (y - A[1]) * ay) / (ax * ax + ay * ay))); return Math.hypot(x - A[0] - ax * t, y - A[1] - ay * t); };
    // the city model's walls (New York City's 3-D building model): each wall a vertical quad, outside on its right
    if (W.walls) {
      const meta = W.prisms;
      for (const [ae, an, be, bn, y0, y1, bi] of W.walls) {
        const b = meta[bi], skin = W.skinFor ? W.skinFor(b) : null, F = skin && W.facades[skin];
        const rgb = F ? F.avg.map((v) => Math.round(v * (0.9 + 0.2 * ((b.v * 7.3) % 1)))) : hexRgb((PAL[b.k] || PAL.stone)[0]);
        const L = Math.hypot(be - ae, bn - an) || 1, dx = (be - ae) / L, dy = (bn - an) / L;
        faces.push({ pts: [[ae, an, y0], [be, bn, y0], [be, bn, y1], [ae, an, y1]], nrm: [dy, -dx, 0], rgb, glass: b.k === 'glass', glow: Math.exp(-near((ae + be) / 2, (an + bn) / 2) / 45), skin: F ? skin : null, s0: ae * dx + an * dy + ((b.v * 13.7) % 1) * 40, len: L });
      }
    }
    for (const b of W.prisms) {
      if (!b.p) continue;   // a building drawn from its walls above
      const pal = PAL[b.k] || PAL.stone, col = pal[Math.floor(b.v * pal.length) % pal.length];
      // a facade skin where the world has them: its average colour stands in at a distance
      const skin = W.skinFor ? W.skinFor(b) : null, F = skin && W.facades[skin];
      const rgb = F ? F.avg.map((v) => Math.round(v * (0.9 + 0.2 * ((b.v * 7.3) % 1)))) : hexRgb(col);
      const y0 = b.b || 0, y1 = b.h, p = b.p;
      let run = ((b.v * 13.7) % 1) * 40;   // metres round the footprint, so the skin carries on round each corner
      for (let i = 0; i < p.length; i++) {
        const a = p[i], c = p[(i + 1) % p.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
        const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;
        faces.push({ pts: [[a[0], a[1], y0], [c[0], c[1], y0], [c[0], c[1], y1], [a[0], a[1], y1]], nrm: [(c[1] - a[1]) / L, -(c[0] - a[0]) / L, 0], rgb, glass: b.k === 'glass', glow: b.k === 'red' ? undefined : Math.exp(-near(mx, my) / 45), skin: F ? skin : null, s0: run, len: L, red: b.k === 'red' });
        run += L;
      }
      faces.push({ pts: p.map((q) => [q[0], q[1], y1]), nrm: [0, 0, 1], rgb: rgb.map((v) => Math.round(v * 0.8)), roof: true, red: b.k === 'red' });
    }
    if (W.antenna && W.antenna.at) add({ k: 'cyl', e: W.antenna.at[0], n: W.antenna.at[1], r: 1.6, y0: W.antenna.h0, h: W.antenna.h1 - W.antenna.h0, col: '#9aa2aa' });
  }
  // park benches: a dark green seat and back, 1.8 m long
  (W.benches || []).forEach((b) => {
    add({ k: 'box', e: b.e, n: b.n, w: 1.8, d: 0.45, y0: 0.42, h: 0.06, col: '#2f4a36' });
    add({ k: 'box', e: b.e, n: b.n + Math.sign(b.n) * 0.22 * 0, w: 1.8, d: 0.06, y0: 0.48, h: 0.42, col: '#2f4a36' });
    add({ k: 'box', e: b.e - 0.8, n: b.n, w: 0.08, d: 0.45, y0: 0, h: 0.45, col: '#1f2a24' });
    add({ k: 'box', e: b.e + 0.8, n: b.n, w: 0.08, d: 0.45, y0: 0, h: 0.45, col: '#1f2a24' });
  });
  return faces;
}
// ---- traffic for the city worlds: boxes for bodies and cabins, moving along the street centre lines ----
const boxFaces = (e, n, hx, hy, L, Wd, y0, y1, rgb, topRgb, out) => {
  const rx = hy, ry = -hx, c = [[-L / 2, -Wd / 2], [L / 2, -Wd / 2], [L / 2, Wd / 2], [-L / 2, Wd / 2]].map(([f, r]) => [e + hx * f + rx * r, n + hy * f + ry * r]);
  // counter-clockwise seen from above, so each edge's outward normal is (dy, -dx)
  const ccw = ((c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[2][0] - c[0][0])) > 0 ? c : c.slice().reverse();
  for (let i = 0; i < 4; i++) {
    const a = ccw[i], b = ccw[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    out.push({ pts: [[a[0], a[1], y0], [b[0], b[1], y0], [b[0], b[1], y1], [a[0], a[1], y1]], nrm: [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0], rgb });
  }
  out.push({ pts: ccw.map((q) => [q[0], q[1], y1]), nrm: [0, 0, 1], rgb: topRgb || rgb });
  return out;
};
const carFaces = (e, n, hx, hy, car) => {
  const out = [];
  out.push({ pts: [[-car.L / 2 - 0.3, -1.1], [car.L / 2 + 0.3, -1.1], [car.L / 2 + 0.3, 1.1], [-car.L / 2 - 0.3, 1.1]].map(([f, r]) => [e + hx * f + hy * r, n + hy * f - hx * r, 0.02]), nrm: [0, 0, 1], band: 'rgba(0,0,0,0.38)' });
  if (car.bus) {
    boxFaces(e, n, hx, hy, car.L, 2.5, 0.35, 3.1, car.rgb, null, out);
    boxFaces(e, n, hx, hy, car.L - 1, 2.54, 1.5, 2.6, [34, 40, 50], [34, 40, 50], out);
  } else {
    boxFaces(e, n, hx, hy, car.L, 1.85, 0.28, 0.95, car.rgb, null, out);
    boxFaces(e - hx * 0.25, n - hy * 0.25, hx, hy, car.L * 0.52, 1.66, 0.95, car.suv ? 1.6 : 1.42, [36, 42, 52], car.rgb, out);
    if (car.taxi) boxFaces(e - hx * 0.25, n - hy * 0.25, hx, hy, 0.5, 0.9, car.suv ? 1.6 : 1.42, (car.suv ? 1.6 : 1.42) + 0.16, [250, 250, 236], null, out);
  }
  return out;
};
const buildTraffic = (Wd) => {
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const PAINT = [[18, 18, 20], [232, 232, 234], [120, 124, 130], [36, 56, 104], [146, 24, 24], [60, 60, 64], [190, 190, 196]];
  const cars = [];
  for (const rd of Wd.roads) {
    if (rd.plaza || rd.closed || Math.min(...rd.p.map((q) => Math.hypot(q[0], q[1]))) > 420) continue;
    const cum = [0]; for (let i = 1; i < rd.p.length; i++) cum.push(cum[i - 1] + Math.hypot(rd.p[i][0] - rd.p[i - 1][0], rd.p[i][1] - rd.p[i - 1][1]));
    const len = cum[cum.length - 1]; if (len < 20) continue;
    const lanes = rd.w >= 16 ? [-0.32, -0.12, 0.12, 0.32] : [-0.2, 0.2];
    for (const lf of lanes) {
      const dir = lf > 0 ? 1 : -1, v = 4 + rnd() * 7;
      for (let k = 0, nC = Math.floor((len / 24) * (0.35 + rnd() * 0.45)); k < nC; k++) {
        const bus = false, taxi = !bus && rnd() < 0.45, suv = !bus && !taxi && rnd() < 0.4;
        cars.push({ pts: rd.p, cum, len, dir, lane: Math.abs(lf) * rd.w, v, s0: rnd() * len * 7, L: bus ? 12 : suv ? 5 : 4.7, bus, taxi, suv, rgb: bus ? [222, 226, 232] : taxi ? [246, 188, 12] : PAINT[Math.floor(rnd() * PAINT.length)] });
      }
    }
  }
  return cars;
};
// a building's shadow on the ground: the hull of its footprint and the footprint thrown away from the sun
const shadowHulls = (Wd, az, el) => {
  const A = (az * Math.PI) / 180, k = 1 / Math.tan((Math.max(1.5, el) * Math.PI) / 180), dx = -Math.sin(A), dy = -Math.cos(A);
  const hull = (P0) => {
    const p = P0.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  };
  const out = [];
  for (const b of Wd.prisms) {
    const fp = b.p || b.fp; if (!fp) continue;
    const c = fp[0]; if (Math.hypot(c[0], c[1]) > 650) continue;
    const L = Math.min(800, b.h * k);
    out.push(hull(fp.concat(fp.map((q) => [q[0] + dx * L, q[1] + dy * L]))));
  }
  return out;
};
const shadeHex = (hex, k) => { const [r, g, b] = hexRgb(hex); const c = (v) => Math.round(Math.min(255, v * k)).toString(16).padStart(2, '0'); return `#${c(r)}${c(g)}${c(b)}`; };
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const c = (v) => Math.round(Math.min(255, v * k)).toString(16).padStart(2, '0'); return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`; };
const rand = (a, b) => a + Math.random() * (b - a);
const gauss = () => {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

// --- tiny sound kit (WebAudio, no files) ---
const makeAudio = () => {
  let ctx = null;
  const get = () => {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const tone = (freq, dur, type = 'sine', vol = 0.3, slide = 0) => {
    const c = get(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + dur);
  };
  const noise = (dur, vol = 0.25, freq = 3000) => {
    const c = get(); if (!c) return;
    const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7;
    g.gain.value = vol; s.buffer = buf; s.connect(f).connect(g).connect(c.destination); s.start();
  };
  return {
    bounce: () => tone(110, 0.12, 'sine', 0.5, -60),
    rim: () => { tone(620, 0.18, 'square', 0.08); tone(930, 0.12, 'triangle', 0.06); },
    board: () => tone(180, 0.1, 'square', 0.12, -80),
    swish: () => noise(0.35, 0.35, 2500),
    chime: (hot) => { [660, 880, hot ? 1320 : 1100].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.09), i * 70)); },
    whoosh: () => noise(0.5, 0.18, 600),
    // the rotor: filtered noise chopped at blade-pass rate, with a turbine whine over it
    rotor: (() => {
      let nodes = null;
      return (vol, rate) => {
        const c = get(); if (!c) return;
        if (!nodes) {
          if (vol <= 0.001) return;
          const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
          const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
          const chop = c.createGain(); chop.gain.value = 0.5;
          const lfo = c.createOscillator(); lfo.type = 'sawtooth'; lfo.frequency.value = 17;
          const lfoG = c.createGain(); lfoG.gain.value = 0.5; lfo.connect(lfoG).connect(chop.gain);
          const whine = c.createOscillator(); whine.type = 'triangle'; whine.frequency.value = 820;
          const wg = c.createGain(); wg.gain.value = 0.05;
          const out = c.createGain(); out.gain.value = 0;
          src.connect(lp).connect(chop).connect(out); whine.connect(wg).connect(out); out.connect(c.destination);
          src.start(); lfo.start(); whine.start();
          nodes = { out, lfo, whine, wg };
        }
        nodes.out.gain.setTargetAtTime(vol, c.currentTime, 0.1);
        nodes.lfo.frequency.setTargetAtTime(4 + 13 * rate, c.currentTime, 0.2);
        nodes.whine.frequency.setTargetAtTime(380 + 520 * rate, c.currentTime, 0.3);
      };
    })(),
    unlock: () => get(),
  };
};

export default function ShootingBooth({ active = true, initialScene = null, embed = false }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const soundOn = useRef(true);
  const S = useRef(null); // the whole game state lives here (no re-render per frame)

  const [mode, setMode] = useState('still');
  const [court, setCourt] = useState('nba');
  const [scene, setScene] = useState(initialScene && SCENES[initialScene] ? initialScene : 'harlem');
  const [skyMode, setSkyMode] = useState('live');           // live: the real sun over the place now · lapse: a day in three minutes
  const skyRef = useRef({ mode: 'live', t0: Date.now(), r0: performance.now() });
  useEffect(() => { skyRef.current = { mode: skyMode, t0: Date.now(), r0: performance.now() }; }, [skyMode]);
  const [skyInfo, setSkyInfo] = useState(null);
  const [spot, setSpot] = useState(0);
  const spotRef = useRef(0);
  const [inRow, setInRow] = useState(0);
  const inRowRef = useRef(0);
  const [angle, setAngle] = useState(TOP);
  const angleRef = useRef(TOP);
  const [drill, setDrill] = useState('ladder');
  const drillRef = useRef('ladder');
  useEffect(() => { drillRef.current = drill; }, [drill]);
  const goAngle = (a) => { angleRef.current = a; setAngle(a); };
  const goSpot = (i) => { const n = Math.max(0, Math.min(LADDER(COURTS[court]).length - 1, i)); spotRef.current = n; setSpot(n); inRowRef.current = 0; setInRow(0); };
  const sceneRef = useRef('harlem');
  const imgs = useRef({});
  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState({ prompt: 'Tap to dribble', dist: 0, angle: 0, power: 0, phase: 'ready', dribbles: 0 });
  const [level, setLevel] = useState('rookie');
  const levelRef = useRef('rookie');
  useEffect(() => { levelRef.current = level; }, [level]);
  const [statsAll, setStatsAll] = useState({});
  const stats = statsAll[level] || EMPTY_STATS;
  const statsRef = useRef(stats);
  useEffect(() => { statsRef.current = stats; }, [stats]);
  // framed by another page (Moon Racer's Times Square mission): tell it each time the count changes
  useEffect(() => { if (window.parent !== window) try { window.parent.postMessage({ hoopdreams: 'stats', makes: stats.makes, att: stats.att, streak: stats.streak, best: stats.best }, '*'); } catch (e) {} }, [stats]);
  const setStats = (fn) => setStatsAll(p => { const k = levelRef.current; return { ...p, [k]: typeof fn === 'function' ? fn(p[k] || EMPTY_STATS) : fn }; });
  const [flash, setFlash] = useState(null);

  if (!audioRef.current) audioRef.current = makeAudio();
  const sfx = (k, ...a) => { if (soundOn.current) audioRef.current[k](...a); else if (k === 'rotor') audioRef.current.rotor(0, 0); };

  // ---------- init state ----------
  if (!S.current) {
    S.current = {
      t: 0,
      mode: 'still',
      rim: { ...HOME },
      court: COURTS.nba,
      from: null, to: null, glide: 1,
      phase: 'ready',          // ready → dribble → set → charge → flight → result
      dribbles: 0, dribT: 0, tapTimes: [],
      hold: 0, aim: 0, dragX0: 0,
      ball: { x: DRIBBLE.x, y: 1.0, z: DRIBBLE.z, vx: 0, vy: 0, vz: 0 },
      trail: [], touched: false, banked: false, made: false, crossed: null, floorHits: 0, flightT: 0,
      sparks: [], embers: [], fx: null, netT: 9, slowT: 0, shake: 0, streakNow: 0,
      resultT: 0, rhythm: true,
    };
  }

  useEffect(() => { window.__hdHeli = () => { S.current.heli = { t0: performance.now() }; }; }, []);
  useEffect(() => { window.__hdSkyAt = (ms) => { skyRef.current = { mode: 'lapse', t0: ms, r0: performance.now(), speed: 0 }; }; }, []);
  useEffect(() => { window.__hdBooth = S.current; window.__hdShoot = (msHeld, rhythm = true) => { const st = S.current; st.rhythm = rhythm; st.pressT = now() - msHeld / 1000; st.phase = 'charge'; shoot(); }; }, []);
  useEffect(() => {
    sceneRef.current = scene;
    const sc = SCENES[scene];
    const load = (key, src) => {
      if (imgs.current[key]) return;
      const im = new Image(); im.decoding = 'async';
      im.onload = () => { imgs.current[key] = im; };
      im.src = `${import.meta.env.BASE_URL}${src}`;
    };
    if (sc.src) load(scene, sc.src);
    if (sc.sky) load(`sky:${sc.sky}`, sc.sky);
    if (sc.active) ['booth/mall/sky-afternoon.jpg', 'booth/mall/sky-sunset.jpg'].forEach((f) => load(`sky:${f}`, f));
    if (sc.world && sc.world.elmSprites) sc.world.elmSprites.forEach((f, i) => load(`elm:${i}`, f));
    if (sc.world && sc.world.crowdSprites) sc.world.crowdSprites.forEach((c, i) => load(`crowd:${i}`, c.src));
    if (sc.world && sc.world.facades) Object.keys(sc.world.facades).forEach((k) => { load(`fac:${k}`, `booth/tsq/fac/${k}.webp`); load(`facn:${k}`, `booth/tsq/fac/${k}-night.webp`); });
    if (sc.world && sc.world.ads) sc.world.ads.forEach((a) => load(`ad:${a.k}`, `booth/tsq/ads/${a.k}.jpg`));
    if (sc.ports) sc.ports.forEach((pt) => load(`port:${pt.key}`, `booth/cruise/${pt.key}.jpg`));
  }, [scene]);
  useEffect(() => {
    const s = S.current; s.mode = mode;
    s.court = COURTS[court];
    if (mode === 'still') { s.from = { ...s.rim }; s.to = homeFor(s.court, spot, angle); s.glide = 0; }
  }, [mode, court, spot, angle]);
  useEffect(() => { soundOn.current = !muted; }, [muted]);

  // ---------- rim motion ----------
  const liveRim = (t) => ({
    z: 5.6 + 2.2 * Math.sin(t * 0.33),
    x: (1.0 + 0.25 * Math.sin(t * 0.21)) * Math.sin(t * 0.52 + 1),
    yaw: 0.65 * Math.sin(t * 0.27 + 0.5),
  });

  const pickNextSpot = () => {
    const s = S.current;
    const z = rand(3.4, 8.0);
    const maxX = 0.35 + (z - 3.4) * 0.3;
    s.from = { ...s.rim };
    s.to = { z, x: rand(-maxX, maxX), yaw: rand(-0.75, 0.75) };
    s.glide = 0;
  };

  const updateRim = (dt) => {
    const s = S.current;
    if (s.mode === 'live') {
      const r = liveRim(s.t);
      s.rim.x += (r.x - s.rim.x) * Math.min(1, dt * 3);
      s.rim.z += (r.z - s.rim.z) * Math.min(1, dt * 3);
      s.rim.yaw += (r.yaw - s.rim.yaw) * Math.min(1, dt * 3);
    } else if (s.from && s.glide < 1) {
      s.glide = Math.min(1, s.glide + dt / 1.4);
      const e = s.glide < 0.5 ? 2 * s.glide * s.glide : 1 - Math.pow(-2 * s.glide + 2, 2) / 2;
      ['x', 'z', 'yaw'].forEach(k => { s.rim[k] = s.from[k] + (s.to[k] - s.from[k]) * e; });
    }
  };

  // ---------- geometry helpers ----------
  const boardFrame = (rim) => {
    const n = { x: Math.sin(rim.yaw), z: Math.cos(rim.yaw) };     // rim → board direction
    const B = { x: rim.x + n.x * RIM_TO_BOARD, y: RIM_Y + BOARD_UP, z: rim.z + n.z * RIM_TO_BOARD };
    const N = { x: -n.x, y: 0, z: -n.z };                           // board face normal (toward court)
    const U = { x: Math.cos(rim.yaw), y: 0, z: -Math.sin(rim.yaw) }; // along the board
    return { n, B, N, U };
  };

  // ---------- physics ----------
  const shoot = () => {
    const s = S.current, L = LEVELS[levelRef.current];
    const t = Math.min(2 * JUMP_T, now() - s.pressT);
    const e = Math.max(-1, Math.min(1, (t - JUMP_T) / JUMP_T));
    const band = L.band * (s.rhythm ? 1.15 : 0.7);
    // where the rim will be: Rookie leads a moving rim, the others shoot where it is
    let tx = s.rim.x, tz = s.rim.z;
    if (s.mode === 'live' && levelRef.current === 'rookie') {
      const tf = 1.0, a0 = liveRim(s.t), a1 = liveRim(s.t + tf);
      tx += a1.x - a0.x; tz += a1.z - a0.z;
    }
    const dx = tx - RELEASE.x, dz = tz - RELEASE.z, d = Math.hypot(dx, dz);
    // a shooter's arc: the ball enters the rim at about 45°, so close shots go up higher (tan a = 1 + 2h/d)
    const base = Math.atan(1 + (2 * (RIM_Y - RELEASE.y)) / d);
    const ang = base - (4 * e * Math.PI) / 180;            // early = higher arc, late = flatter
    const v = speedFor(d, RIM_Y - RELEASE.y, ang) * (1 + (0.012 * e) / band + gauss() * 0.0015);
    const yawDeg = (Math.atan2(dx, dz) * 180) / Math.PI + (L.drag ? s.aim : 0) + gauss() * L.jit * (s.rhythm ? 1 : 1.6);
    const yaw = (yawDeg * Math.PI) / 180, vh = v * Math.cos(ang);
    Object.assign(s.ball, { x: RELEASE.x, y: RELEASE.y, z: RELEASE.z, vx: vh * Math.sin(yaw), vy: v * Math.sin(ang), vz: vh * Math.cos(yaw) });
    Object.assign(s, { phase: 'flight', trail: [], touched: false, banked: false, made: false, crossed: null, floorHits: 0, flightT: 0, shotRim: { ...s.rim }, e, band, showBarT: 0 });
  };

  const stepBall = (dt) => {
    const s = S.current, b = s.ball, rim = s.rim;
    const prevY = b.y;
    b.vy -= G * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;

    // rim (a horizontal ring): push the ball off the nearest point of the ring
    const dx = b.x - rim.x, dz = b.z - rim.z;
    const dh = Math.hypot(dx, dz) || 1e-6;
    const q = { x: rim.x + (RIM_R * dx) / dh, y: RIM_Y, z: rim.z + (RIM_R * dz) / dh };
    const px = b.x - q.x, py = b.y - q.y, pz = b.z - q.z;
    const dist = Math.hypot(px, py, pz);
    if (dist < BALL_R) {
      const nx = px / dist, ny = py / dist, nz = pz / dist;
      const vn = b.vx * nx + b.vy * ny + b.vz * nz;
      if (vn < 0) {
        const e = 0.55;
        b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; b.vz -= (1 + e) * vn * nz;
        b.vx *= 0.92; b.vz *= 0.92;
        if (!s.touched || s.lastRimSfx < s.flightT - 0.08) sfx('rim');
        s.touched = true; s.lastRimSfx = s.flightT;
      }
      b.x += nx * (BALL_R - dist); b.y += ny * (BALL_R - dist); b.z += nz * (BALL_R - dist);
    }

    // backboard
    const { B, N, U } = boardFrame(rim);
    const rx = b.x - B.x, ry = b.y - B.y, rz = b.z - B.z;
    const sd = rx * N.x + rz * N.z;
    const along = rx * U.x + rz * U.z;
    if (Math.abs(sd) < BALL_R && Math.abs(along) < BOARD_HALF_W && Math.abs(ry) < BOARD_HALF_H) {
      const vn = b.vx * N.x + b.vz * N.z;
      if (vn < 0) {
        b.vx -= 1.62 * vn * N.x; b.vz -= 1.62 * vn * N.z;
        b.x += N.x * (BALL_R - sd); b.z += N.z * (BALL_R - sd);
        if (!s.made && b.y > RIM_Y) s.banked = true;
        s.touched = true; sfx('board');
      }
    }

    // through the hoop: crossing rim height going down, centre inside the ring
    if (prevY >= RIM_Y && b.y < RIM_Y && b.vy < 0) {
      const h = Math.hypot(b.x - rim.x, b.z - rim.z);
      if (!s.crossed) s.crossed = { x: b.x - rim.x, z: b.z - rim.z };
      if (h < RIM_R && !s.made) {
        s.made = true;
        b.vx *= 0.25; b.vz *= 0.25; b.vy *= 0.5;
        sfx(s.touched ? 'rim' : 'swish');
        if (!s.touched) setTimeout(() => sfx('swish'), 0);
        // the moment: net snap, a burst off the rim, a ring of light, a beat of slow motion
        const hot = (s.streakNow || 0) + 1 >= 3;
        const kind = s.banked ? 'bank' : !s.touched ? 'swish' : 'roll';
        const pal = { swish: ['#fde68a', '#fbbf24', '#ffffff'], bank: ['#67e8f9', '#22d3ee', '#e0f2fe'], roll: ['#fb923c', '#f97316', '#fed7aa'] }[kind];
        s.fx = { t: 0, kind, x: rim.x, z: rim.z, hot };
        s.netT = 0;
        s.slowT = kind === 'swish' ? 0.32 : 0.18;
        s.shake = kind === 'swish' ? 5 : 3;
        const n = kind === 'swish' ? 46 : 30;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, sp = rand(1.2, kind === 'swish' ? 3.6 : 2.6);
          s.sparks.push({ x: rim.x + Math.cos(a) * RIM_R, y: RIM_Y, z: rim.z + Math.sin(a) * RIM_R, vx: Math.cos(a) * sp, vy: rand(0.6, 3.2), vz: Math.sin(a) * sp, life: rand(0.6, 1.1), age: 0, col: pal[i % pal.length], r: rand(0.012, 0.03) });
        }
        setTimeout(() => sfx('chime', hot), 60);
      }
    }

    // floor
    if (b.y < BALL_R) {
      b.y = BALL_R; b.vy = -b.vy * 0.62; b.vx *= 0.8; b.vz *= 0.8;
      s.floorHits++; if (Math.abs(b.vy) > 1) sfx('bounce');
    }
    s.flightT += dt;
  };

  const timing = () => {
    const s = S.current, ms = Math.round(Math.abs(s.e) * JUMP_T * 1000);
    if (Math.abs(s.e) <= s.band) return Math.abs(s.e) < s.band * 0.35 ? 'Perfect release' : 'Good release';
    return s.e < 0 ? `Early ${ms} ms · high arc, wait for the top` : `Late ${ms} ms · flat, let go at the top`;
  };
  const coach = () => {
    const s = S.current, r = s.shotRim || s.rim;
    if (s.made) {
      if (s.banked) return { big: 'BANK!', small: `Off the glass · ${timing()}`, good: true };
      if (!s.touched) return { big: 'SWISH', small: timing(), good: true };
      return { big: 'BUCKET', small: `Friendly roll · ${timing()}`, good: true };
    }
    if (!s.crossed) {
      // never came down through rim height: either way short (under) or blocked
      const b = s.ball;
      return { big: b.z < r.z ? 'SHORT' : 'LONG', small: timing(), good: false };
    }
    // split the miss into long/short and left/right relative to the shot line
    const dir = { x: r.x - RELEASE.x, z: r.z - RELEASE.z };
    const L = Math.hypot(dir.x, dir.z); dir.x /= L; dir.z /= L;
    const longBy = s.crossed.x * dir.x + s.crossed.z * dir.z;
    const rightBy = s.crossed.x * dir.z - s.crossed.z * dir.x;
    const inch = (m) => Math.round(Math.abs(m) * 39.37);
    const parts = [];
    if (Math.abs(longBy) > 0.08) parts.push(`${longBy > 0 ? 'Long' : 'Short'} ${inch(longBy)}″`);
    if (Math.abs(rightBy) > 0.08) parts.push(`${rightBy > 0 ? 'Right' : 'Left'} ${inch(rightBy)}″`);
    const big = s.touched ? 'IN AND OUT' : (parts[0] || 'CLOSE').split(' ')[0].toUpperCase();
    return { big, small: [timing(), parts.join(' · ') || 'rimmed out'].join(' · '), good: false };
  };

  const finishShot = () => {
    const s = S.current;
    const r = s.shotRim || s.rim;
    const ft = Math.round(Math.hypot(r.x - RELEASE.x, r.z - RELEASE.z) * M_TO_FT);
    const c = coach();
    s.streakNow = s.made ? (s.streakNow || 0) + 1 : 0;
    if (s.streakNow === 3) { c.big = '🔥 ' + c.big; c.small = 'Heating up · ' + c.small; }
    else if (s.streakNow >= 5) { c.big = '🔥 ' + c.big; c.small = (s.streakNow === 5 ? 'On fire! · ' : `${s.streakNow} straight · `) + c.small; }
    s.lastCoach = { ...c, ft, ball: { ...s.ball }, rim: { ...r } };
    setFlash({ ...c, ft, id: Date.now() });
    setStats(prev => {
      const makes = prev.makes + (s.made ? 1 : 0);
      const streak = s.made ? prev.streak + 1 : 0;
      return { makes, att: prev.att + 1, streak, best: Math.max(prev.best, streak), last: [...prev.last.slice(-11), { made: s.made, ft }] };
    });
    s.shotsTaken = (s.shotsTaken || 0) + 1;
    // the ladder: three in a row at this spot earns the next one back
    if (s.mode === 'still' && drillRef.current === 'world') {
      // Around the World: make it from here to move to the next spot; a full lap earns the step back
      if (s.made) {
        const ladder = LADDER(s.court);
        const nextA = angleRef.current + 1;
        if (nextA < ANGLES.length) {
          setTimeout(() => { setFlash({ big: 'NEXT SPOT', small: ANGLES[nextA].label, good: true, ft: Math.round(spotDist(s.court, spotRef.current, nextA) * M_TO_FT), id: Date.now() }); goAngle(nextA); }, 900);
        } else if (spotRef.current < ladder.length - 1) {
          const next = spotRef.current + 1;
          const sc = SCENES[sceneRef.current];
          const portMsg = sc.ports ? ` · Now arriving: ${sc.ports[next % sc.ports.length].label}` : '';
          setTimeout(() => { setFlash({ big: 'AROUND THE WORLD', small: `Lap done · step back to ${ladder[next].label}${portMsg}`, good: true, ft: Math.round(spotDist(s.court, next, 0) * M_TO_FT), id: Date.now() }); goAngle(0); goSpot(next); }, 900);
        } else {
          setTimeout(() => { setFlash({ big: 'WORLD TOUR!', small: 'Every spot, every distance', good: true, ft: Math.round(spotDist(s.court, spotRef.current, angleRef.current) * M_TO_FT), id: Date.now() }); }, 900);
        }
      }
    } else if (s.mode === 'still') {
      inRowRef.current = s.made ? inRowRef.current + 1 : 0;
      const ladder = LADDER(s.court);
      if (inRowRef.current >= STEP_BACK && spotRef.current < ladder.length - 1) {
        const next = spotRef.current + 1;
        const sc = SCENES[sceneRef.current];
        const portMsg = sc.ports ? ` · Now arriving: ${sc.ports[next % sc.ports.length].label}` : '';
        setTimeout(() => { setFlash({ big: 'STEP BACK', small: `On to ${ladder[next].label}${portMsg}`, good: true, ft: Math.round(ladder[next].d * M_TO_FT), id: Date.now() }); goSpot(next); }, 900);
        inRowRef.current = 0;
      }
      setInRow(inRowRef.current);
    }
    s.phase = 'result'; s.resultT = 0;
  };

  const resetBall = () => {
    const s = S.current;
    Object.assign(s.ball, { x: DRIBBLE.x, y: 1.0, z: DRIBBLE.z, vx: 0, vy: 0, vz: 0 });
    Object.assign(s, { phase: 'ready', dribbles: 0, tapTimes: [], hold: 0, aim: 0, trail: [] });
    if (s.mode === 'drift') pickNextSpot();
  };

  // ---------- input ----------
  const onDown = useCallback((e) => {
    const s = S.current;
    audioRef.current.unlock();
    if (s.phase === 'ready' || s.phase === 'dribble') {
      if (s.phase === 'dribble' && s.dribT < 0.22) return; // let the bounce land
      if (s.dribbles >= 2) return;                          // two bounces, then the shot
      s.tapTimes.push(now());
      s.dribbles += 1; s.phase = 'dribble'; s.dribT = 0;
      return;
    }
    if (s.phase === 'set') {
      const gap = now() - s.tapTimes[1];
      const t12 = s.tapTimes[1] - s.tapTimes[0];
      s.rhythm = t12 > 0.28 && t12 < 0.9 && gap < 1.2;
      s.phase = 'charge'; s.hold = 0; s.pressT = now(); s.dragX0 = e.clientX; s.aim = 0;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
  }, []);

  const onMove = useCallback((e) => {
    const s = S.current;
    if (s.phase !== 'charge') return;
    const w = canvasRef.current?.clientWidth || 400;
    if (!LEVELS[levelRef.current].drag) return;
    s.aim = Math.max(-6, Math.min(6, ((e.clientX - s.dragX0) / w) * 18));
  }, []);

  const onUp = useCallback(() => {
    const s = S.current;
    if (s.phase === 'charge') shoot();
  }, []);

  // ---------- render loop ----------
  useEffect(() => {
    if (!active) return;
    const cv = canvasRef.current, wrap = wrapRef.current;
    const ctx = cv.getContext('2d');
    let raf, last = performance.now(), hudT = 0, W = 0, H = 0, dpr = 1;

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = wrap.clientWidth;
      // fit the court between the controls and the bottom tab bar (none on desktop)
      const navH = window.innerWidth < 768 ? 92 : 24;
      const room = window.innerHeight - wrap.getBoundingClientRect().top - navH;
      H = Math.round(Math.min(W * 1.35, Math.max(340, room)));
      cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(wrap);

    const P = (x, y, z) => {
      const f = H * 0.82, zc = Math.max(0.05, z - CAM.z);
      return { x: W / 2 + (f * x) / zc, y: H * 0.45 - (f * (y - CAM.y)) / zc, s: f / zc };
    };

    // static skyline (seeded once)
    const nc = document.createElement('canvas'); nc.width = nc.height = 96;
    { const nx = nc.getContext('2d'), id = nx.createImageData(96, 96);
      for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
      nx.putImageData(id, 0, 0); }
    const grain = ctx.createPattern(nc, 'repeat');
    const sky = Array.from({ length: 26 }, (_, i) => ({ w: rand(0.03, 0.08), h: rand(0.05, 0.2), lit: Math.random() }));

    // ---- a real place in 3D, drawn in the booth's own perspective (painter's algorithm, sun-lit, hazed) ----
    const worldCache = new Map();
    // painted elms, tinted per scene and per distance band (haze and evening light), cached
    const tintCache = new Map();
    const tintedElm = (sc, i, band, hazeRGB, hk, gain, pre = 'elm') => {
      const key = `${pre}|${sc.label}|${i}|${band}|${Math.round(gain * 20)}|${hazeRGB.map((v) => v >> 4).join(',')}`;
      if (tintCache.size > 600) tintCache.clear();
      if (tintCache.has(key)) return tintCache.get(key);
      const src = imgs.current[`${pre}:${i}`]; if (!src) return null;
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      const x = c.getContext('2d'); x.drawImage(src, 0, 0);
      x.globalCompositeOperation = 'source-atop';
      if (gain < 1) { x.fillStyle = `rgba(40,22,14,${(1 - gain) * 1.1})`; x.fillRect(0, 0, c.width, c.height); }
      x.fillStyle = `rgba(${hazeRGB.join(',')},${hk})`; x.fillRect(0, 0, c.width, c.height);
      tintCache.set(key, c); return c;
    };
    // ---- facade skins as repeating patterns, mapped onto each wall strip by strip (narrow strips keep the perspective true) ----
    const patCache = new Map(), MAT = new DOMMatrix();
    const facPat = (key) => {
      if (patCache.has(key)) return patCache.get(key);
      const im = imgs.current[key]; if (!im) return null;
      const pt = ctx.createPattern(im, 'repeat'); patCache.set(key, pt); return pt;
    };
    // draw one skin over a wall: A wall from world corner a to b, y0..y1, starting s0 metres into the skin
    const skinWall = (pat, im, F, ta, tb, y0, y1, s0, len, NEARP) => {
      const za = ta[2] - CAM.z, zb = tb[2] - CAM.z;
      let u0 = 0, u1 = 1;
      if (za < NEARP) u0 = (NEARP - za) / (zb - za);
      if (zb < NEARP) u1 = (NEARP - za) / (zb - za);
      if (!(u1 > u0)) return;
      const q = (u) => [ta[0] + (tb[0] - ta[0]) * u, ta[2] + (tb[2] - ta[2]) * u];
      const qa = q(u0), qb = q(u1), pa = P(qa[0], y1, qa[1]), pb = P(qb[0], y1, qb[1]);
      const n = Math.max(1, Math.min(16, Math.ceil(Math.abs(pb.x - pa.x) / 44)));
      const kx = im.width / F.tw, ky = im.height / F.th, Yt = -y1 * ky, Yb = -y0 * ky;
      ctx.fillStyle = pat;
      for (let i = 0; i < n; i++) {
        const ua = u0 + (u1 - u0) * (i / n), ub = u0 + (u1 - u0) * ((i + 1) / n);
        const ca = q(ua), cb = q(ub);
        const A = P(ca[0], y1, ca[1]), B = P(cb[0], y1, cb[1]), C = P(ca[0], y0, ca[1]), D = P(cb[0], y0, cb[1]);
        const Xa = (s0 + ua * len) * kx, Xb = (s0 + ub * len) * kx, dX = Xb - Xa, dY = Yb - Yt;
        MAT.a = (B.x - A.x) / dX; MAT.b = (B.y - A.y) / dX; MAT.c = (C.x - A.x) / dY; MAT.d = (C.y - A.y) / dY;
        MAT.e = A.x - MAT.a * Xa - MAT.c * Yt; MAT.f = A.y - MAT.b * Xa - MAT.d * Yt;
        pat.setTransform(MAT);
        ctx.beginPath(); ctx.moveTo(A.x - 0.3, A.y); ctx.lineTo(B.x + 0.3, B.y); ctx.lineTo(D.x + 0.3, D.y); ctx.lineTo(C.x - 0.3, C.y); ctx.closePath(); ctx.fill();
      }
    };
    // a person (or a little group) from the crowd: a painted sprite standing on its own spot, hopping when the crowd cheers
    const drawMan = (it, mc) => {
      const p = it.man, spr = mc.sprites[p.i];
      const bandD = [25, 60, 140, 400], band = bandD.findIndex((d) => it.d < d) < 0 ? 3 : bandD.findIndex((d) => it.d < d);
      const hk = 1 - Math.exp(-bandD[band] * 0.6 / 4200);
      const img = tintedElm(mc.sc, p.i, band, mc.HAZE, hk, mc.gain, 'crowd'); if (!img) return;
      const base = P(it.b[0], it.b[1], it.b[2]);
      let hop = 0;
      if (p.fan && it.fx >= 0 && spr.cheer) hop = Math.max(0, Math.sin(it.fx * 9 + p.sway)) * 0.25 * (1 - it.fx / 2.6);
      const dh = base.s * spr.m * 1.02, dw = dh * spr.aspect;
      if (dh < 1.5) return;
      ctx.fillStyle = `rgba(0,0,0,${0.22 * mc.gain})`; ctx.beginPath(); ctx.ellipse(base.x, base.y, dw * 0.42, Math.max(0.6, dh * 0.03), 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(base.x, base.y - hop * base.s);
      if (p.flip) ctx.scale(-1, 1);
      ctx.drawImage(img, -dw / 2, -dh, dw, dh); ctx.restore();
    };
    // ---- the screens of Times Square: Hoop Dreams and invented products (no one's real advertising) ----
    const SW = 320, SH = 160;
    const screensC = Array.from({ length: 7 }, () => { const c = document.createElement('canvas'); c.width = SW; c.height = SH; return c; });
    let screensT = -1;
    const paintScreens = (t) => {
      if (Math.abs(t - screensT) < 0.033) return; screensT = t;
      const st = statsRef.current || EMPTY_STATS;
      const nyNow = new Date(), ny = new Date(nyNow.toLocaleString('en-US', { timeZone: 'America/New_York' }));
      const nextYear = ny.getFullYear() + 1, days = Math.ceil((new Date(nextYear, 0, 1) - ny) / 86400000);
      screensC.forEach((c, i) => {
        const x = c.getContext('2d');
        x.save();
        if (i === 0) {                                     // HOOP DREAMS, rolling across a sunset gradient
          const g = x.createLinearGradient(0, 0, SW, SH); g.addColorStop(0, '#6d28d9'); g.addColorStop(1, '#f97316');
          x.fillStyle = g; x.fillRect(0, 0, SW, SH);
          x.fillStyle = '#fff'; x.font = 'italic 900 72px system-ui, sans-serif'; x.textBaseline = 'middle';
          const tw = x.measureText('HOOP DREAMS · ').width, ox = -((t * 90) % tw);
          for (let k = 0; k < 3; k++) x.fillText('HOOP DREAMS · ', ox + k * tw, SH / 2);
        } else if (i === 1) {                              // your scoreboard
          x.fillStyle = '#050a14'; x.fillRect(0, 0, SW, SH);
          x.fillStyle = '#f97316'; x.font = '900 26px system-ui, sans-serif'; x.fillText('SHOOTING BOOTH · LIVE', 16, 34);
          x.fillStyle = '#fff'; x.font = '900 64px ui-monospace, monospace'; x.fillText(`${st.makes}/${st.att}`, 16, 104);
          x.fillStyle = '#22c55e'; x.font = '800 24px system-ui, sans-serif'; x.fillText(`${st.att ? Math.round(st.makes / st.att * 100) : 0}% · STREAK ${st.streak} · BEST ${st.best}`, 16, 144);
        } else if (i === 2) {                              // DREAM ON, with a ball bouncing
          x.fillStyle = '#0b1220'; x.fillRect(0, 0, SW, SH);
          const by = 30 + Math.abs(Math.sin(t * 3)) * -0 + (1 - Math.abs(Math.sin(t * 3))) * 80;
          const bx = SW * 0.78; const gr = x.createRadialGradient(bx - 8, by - 8, 4, bx, by, 34); gr.addColorStop(0, '#fdba74'); gr.addColorStop(1, '#c2410c');
          x.fillStyle = gr; x.beginPath(); x.arc(bx, by, 32, 0, Math.PI * 2); x.fill();
          x.strokeStyle = '#3b1505'; x.lineWidth = 3; x.beginPath(); x.moveTo(bx - 32, by); x.lineTo(bx + 32, by); x.moveTo(bx, by - 32); x.lineTo(bx, by + 32); x.stroke();
          x.fillStyle = '#fff'; x.font = 'italic 900 58px system-ui, sans-serif'; x.fillText('DREAM', 14, 70); x.fillStyle = '#f97316'; x.fillText('ON', 14, 132);
        } else if (i === 3) {                              // light, in moving bands
          for (let y = 0; y < SH; y += 8) { const h = (t * 60 + y * 2) % 360; x.fillStyle = `hsl(${h},90%,55%)`; x.fillRect(0, y, SW, 8); }
          x.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 0; k < SW; k += 6) x.fillRect(k, 0, 2, SH);
        } else if (i === 4) {                              // the zipper: a news ticker
          x.fillStyle = '#0a0a0a'; x.fillRect(0, 0, SW, SH);
          x.fillStyle = '#fbbf24'; x.font = '800 44px ui-monospace, monospace'; x.textBaseline = 'middle';
          const msg = '  TIMES SQUARE · NEW YORK · TWO DRIBBLES, RISE, RELEASE · HOOP DREAMS · ', tw = x.measureText(msg).width, ox = -((t * 120) % tw);
          x.fillText(msg, ox, SH / 2); x.fillText(msg, ox + tw, SH / 2);
        } else if (i === 5) {                              // the players
          const pl = TEST_PLAYERS[((Math.floor(t / 4) % TEST_PLAYERS.length) + TEST_PLAYERS.length) % TEST_PLAYERS.length];
          const g = x.createLinearGradient(0, 0, 0, SH); g.addColorStop(0, '#111827'); g.addColorStop(1, '#1e3a5f'); x.fillStyle = g; x.fillRect(0, 0, SW, SH);
          x.fillStyle = '#f97316'; x.font = '900 20px system-ui, sans-serif'; x.fillText('ON THE COURT', 16, 30);
          x.fillStyle = '#fff'; x.font = '900 30px system-ui, sans-serif'; x.fillText(pl.name.replace(/'.*?' /, ''), 16, 72);
          x.fillStyle = '#93c5fd'; x.font = '700 22px system-ui, sans-serif'; x.fillText(`${pl.handle} · ${pl.position}`, 16, 104);
          x.fillStyle = '#fbbf24'; x.font = '900 26px ui-monospace, monospace'; x.fillText(`${pl.ppg} PPG · ${pl.winPct}% WIN`, 16, 142);
        } else {                                           // counting down to the Ball
          x.fillStyle = '#020617'; x.fillRect(0, 0, SW, SH);
          for (let k = 0; k < 30; k++) { const sx = (k * 97 + t * 40) % SW, sy = (k * 53) % SH; x.fillStyle = `rgba(255,255,255,${0.3 + 0.7 * Math.abs(Math.sin(t * 3 + k))})`; x.fillRect(sx, sy, 2, 2); }
          x.fillStyle = '#fde68a'; x.font = '900 70px system-ui, sans-serif'; x.fillText(String(nextYear), 16, 84);
          x.fillStyle = '#fff'; x.font = '800 26px system-ui, sans-serif'; x.fillText(`${days} DAYS TO THE BALL DROP`, 16, 132);
        }
        x.restore();
      });
    };

    // the screens' programme: Gemini's invented ads, and the booth's own live screens (2:1)
    const LIVE_AVG = { 0: [150, 70, 150], 1: [24, 34, 46], 2: [44, 44, 56], 4: [70, 56, 14], 5: [30, 50, 90], 6: [30, 30, 46] };
    const screenLive = (i) => ({ img: screensC[i], avg: LIVE_AVG[i] });
    const poolCache = new Map();
    const screenPool = (ta) => {
      const key = Math.round(Math.log(ta) * 8); if (poolCache.has(key)) return poolCache.get(key).filter((c) => c.img);
      const W0 = SCENES[sceneRef.current].world, list = [];
      (W0.ads || []).forEach((a) => { if (Math.abs(Math.log(a.a / ta)) < 0.62) list.push({ get img() { return imgs.current[`ad:${a.k}`]; }, avg: a.avg }); });
      if (Math.abs(Math.log(2 / ta)) < 0.62) [1, 2, 5, 6].forEach((i) => list.push(screenLive(i)));
      if (!list.length) (W0.ads || []).forEach((a) => list.push({ get img() { return imgs.current[`ad:${a.k}`]; }, avg: a.avg }));
      poolCache.set(key, list); return list.filter((c) => c.img);
    };
    // one picture across part of a screen (u0..u1 of its width), cropped to fill, drawn in narrow strips so the perspective holds
    const screenTile = (c, cq, u0, u1, ta, alpha) => {
      const im = c.img; if (!im || !im.width) return;
      let sx = 0, sy = 0, sw = im.width, sh = im.height;
      if (sw / sh > ta) { sw = sh * ta; sx = (im.width - sw) / 2; } else { sh = sw / ta; sy = (im.height - sh) / 2; }
      const [TL, TR, BR, BL] = cq, lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
      const pa = P(...lerp(TL, TR, u0)), pb = P(...lerp(TL, TR, u1)), n = Math.max(1, Math.min(24, Math.ceil(Math.abs(pb.x - pa.x) / 26)));
      ctx.globalAlpha = alpha;
      for (let i = 0; i < n; i++) {
        const ua = u0 + (u1 - u0) * (i / n), ub = u0 + (u1 - u0) * ((i + 1) / n);
        const A = P(...lerp(TL, TR, ua)), B = P(...lerp(TL, TR, ub)), C = P(...lerp(BL, BR, ua));
        ctx.save(); ctx.transform(B.x - A.x, B.y - A.y, C.x - A.x, C.y - A.y, A.x, A.y);
        const x0 = sx + sw * (i / n); ctx.drawImage(im, x0, sy, Math.min(sw / n + 0.5, im.width - x0), sh, 0, 0, 1.01, 1); ctx.restore();
      }
      ctx.globalAlpha = 1;
    };

    // the flight: in over the trees, a flare, set down on the grass, idle, spin up, lift and go — about a minute
    const HELI_LEG = [16, 7, 14, 3, 4, 16];
    const heliAt = (tt, spot, ahead, right) => {
      const add = (a, b, k) => ({ e: a.e + b.e * k, n: a.n + b.n * k });
      const ends = [0]; HELI_LEG.forEach((d) => ends.push(ends[ends.length - 1] + d));
      if (tt < 0 || tt > ends[6]) return null;
      const ease = (x) => x * x * (3 - 2 * x);
      let pos, u, rpm = 1, pitch = 0, phase;
      if (tt < ends[1]) {                                              // the approach, a curve in from the far side of the Mall
        const k = tt / HELI_LEG[0], q = 1 - (1 - k) * (1 - k);
        const a = add(add(spot, ahead, 1400), right, 500), c = add(spot, ahead, 420), b = spot;
        pos = { e: (1 - q) ** 2 * a.e + 2 * (1 - q) * q * c.e + q * q * b.e, n: (1 - q) ** 2 * a.n + 2 * (1 - q) * q * c.n + q * q * b.n };
        u = 160 + (26 - 160) * q; pitch = 0.1 * (1 - k) - 0.06 * k; phase = 'approach';
      } else if (tt < ends[2]) {                                       // the flare and the landing
        const k = (tt - ends[1]) / HELI_LEG[1]; pos = spot; u = 26 * (1 - ease(k)); pitch = -0.1 * (1 - k); phase = 'landing';
      } else if (tt < ends[3]) {                                       // on the grass, rotors at idle
        const k = (tt - ends[2]) / HELI_LEG[2]; pos = spot; u = 0; rpm = 0.55 + 0.45 * (k < 0.15 ? 1 - k / 0.15 : k > 0.85 ? (k - 0.85) / 0.15 : 0); phase = 'down';
      } else if (tt < ends[4]) { pos = spot; u = 0; rpm = 1; phase = 'spool'; }
      else if (tt < ends[5]) { const k = (tt - ends[4]) / HELI_LEG[4]; pos = spot; u = 18 * ease(k); phase = 'lift'; }
      else {                                                           // away, nose down, climbing out to the right
        const k = (tt - ends[5]) / HELI_LEG[5], q = k * k;
        const b = add(add(spot, ahead, 1600), right, -900), c = add(spot, ahead, 220);
        pos = { e: (1 - q) ** 2 * spot.e + 2 * (1 - q) * q * c.e + q * q * b.e, n: (1 - q) ** 2 * spot.n + 2 * (1 - q) * q * c.n + q * q * b.n };
        u = 18 + 260 * q; pitch = 0.09 * Math.min(1, k * 4); phase = 'depart';
      }
      return { ...pos, u, rpm, pitch, phase };
    };

    const drawWorld = (sc, yH) => {
      const s = S.current, Wd = sc.world;
      if (!worldCache.has(Wd)) worldCache.set(Wd, buildWorld(Wd));
      const faces = worldCache.get(Wd);
      const r0 = s.rim, ny = Math.sin(r0.yaw), nz = Math.cos(r0.yaw), ux = Math.cos(r0.yaw), uz = -Math.sin(r0.yaw);
      // which way the shooter faces (degrees from true north): the hoop is straight ahead
      const hdg = ((sc.heading ?? (sc.facing === 'east' ? 90 : 270)) * Math.PI) / 180;
      const AE = Math.sin(hdg), AN = Math.cos(hdg), RE = Math.cos(hdg), RN = -Math.sin(hdg);
      const flip = sc.facing === 'east' ? -1 : 1;
      // world (east, north, up) → booth space: east runs toward the shooter when facing west
      const off = sc.spot || { e: 0, n: 0 };
      const T = (e, n, u) => { const de = e - off.e, dn = n - off.n, f = -(de * AE + dn * AN), sd = de * RE + dn * RN; return [r0.x - ny * f + ux * sd, u, r0.z - nz * f + uz * sd]; };
      const TN = (v) => { const f = -(v[0] * AE + v[1] * AN), sd = v[0] * RE + v[1] * RN; return [-ny * f + ux * sd, v[2], -nz * f + uz * sd]; };
      let sun = sc.sun || Wd.sun, gain = sc.gain || 1, pal = null, night = 0;
      if (sc.active) {
        const sk = skyRef.current;
        const when = sk.mode === 'lapse' ? new Date(sk.t0 + (performance.now() - sk.r0) * (sk.speed ?? 480)) : new Date();
        const sa = sunAngles(when, Wd.origin.lat, Wd.origin.lon);
        sun = { az: sa.az, el: Math.max(2, sa.alt) };   // light never comes from under the ground
        pal = skyPalette(sa.alt);
        gain = 0.28 + 0.8 * smooth(-6, 14, sa.alt);
        night = 1 - smooth(-8, -1, sa.alt);
        s.skyNow = { when, alt: sa.alt, az: sa.az };
      }
      const sunA = (sun.az * Math.PI) / 180, sunE = (sun.el * Math.PI) / 180;
      const L = [Math.sin(sunA) * Math.cos(sunE), Math.cos(sunA) * Math.cos(sunE), Math.sin(sunE)];
      const HAZE = pal ? mixC(pal.band, pal.low, 0.3) : (sc.haze || [214, 222, 230]);
      // the colour of the light on the walls: white at noon, warm as the sun gets low, a little magenta from the signs at night
      const gGain = Wd.screens ? Math.max(gain, 0.46 + 0.1 * night) : gain;   // Times Square is never dark: the signs light the street
      const skinLight = s.skyNow ? mixC(mixC([255, 252, 246], [255, 192, 146], 1 - smooth(2, 20, s.skyNow.alt)), [255, 214, 236], night * 0.6) : [255, 250, 244];
      const haze = (rgb, d) => { const k = 1 - Math.exp(-d / 4200); return rgb.map((c, i) => Math.round(c + (HAZE[i] - c) * k)); };
      const NEAR = 0.6;

      // sky
      const sky = imgs.current[`sky:${sc.sky}`];
      if (pal) {
        const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
        const g = ctx.createLinearGradient(0, 0, 0, yH);
        g.addColorStop(0, rgb(pal.zenith)); g.addColorStop(0.45, rgb(pal.high)); g.addColorStop(0.72, rgb(pal.mid)); g.addColorStop(0.9, rgb(pal.low)); g.addColorStop(1, rgb(pal.band));
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, yH + 1);
        // where the sun is on screen
        const sA = (s.skyNow.az * Math.PI) / 180, sE = (s.skyNow.alt * Math.PI) / 180, FAR = 60000;
        const sp = T(off.e + Math.sin(sA) * Math.cos(sE) * FAR, off.n + Math.cos(sA) * Math.cos(sE) * FAR, Math.sin(sE) * FAR);
        const sunOn = sp[2] - CAM.z > 100 ? P(sp[0], sp[1], sp[2]) : null;
        // the painted clouds: the afternoon painting by day, the sunset painting turned so its sun sits on the real one
        const alt = s.skyNow.alt;
        const dayW = smooth(4, 16, alt), duskW = smooth(-7, 0, alt) * (1 - smooth(6, 14, alt));
        const drawPainted = (im, a, base, sunU) => {
          if (!im || a <= 0.01) return;
          let ih = (yH + 4) / base, iw = ih * (im.width / im.height);
          if (iw < W * 1.6) { iw = W * 1.6; ih = iw * (im.height / im.width); }
          let ix = (W - iw) / 2 + Math.max(-1, Math.min(1, r0.yaw / (Math.PI / 2))) * (iw - W) / 2 * 0.95;
          if (sunU != null && sunOn) ix = sunOn.x - iw * sunU;
          ctx.globalAlpha = a; ctx.drawImage(im, ix, yH + 4 - ih * base, iw, ih); ctx.globalAlpha = 1;
        };
        drawPainted(imgs.current['sky:booth/mall/sky-afternoon.jpg'], dayW * 0.9, 1, null);
        drawPainted(imgs.current['sky:booth/mall/sky-sunset.jpg'], duskW * 0.85, 0.86, 0.5);
        // stars
        if (night > 0.05) {
          ctx.fillStyle = '#fff';
          const sk = Wd.screens ? 0.15 : 1;
          for (const st of STARS) { ctx.globalAlpha = night * st.m * sk; ctx.fillRect(st.u * W, st.v * yH * 0.85, 1.4, 1.4); }
          ctx.globalAlpha = 1;
          // over Midtown the night sky glows: the city's light on the haze, rose at the horizon
          if (Wd.screens) {
            const lp = ctx.createLinearGradient(0, yH * 0.1, 0, yH);
            lp.addColorStop(0, 'rgba(90,50,120,0)'); lp.addColorStop(0.55, `rgba(120,64,130,${(0.32 * night).toFixed(3)})`); lp.addColorStop(1, `rgba(236,130,96,${(0.5 * night).toFixed(3)})`);
            ctx.fillStyle = lp; ctx.fillRect(0, 0, W, yH + 1);
          }
        }
        // the sun itself, warming and swelling as it nears the horizon
        if (sunOn && alt > -1.5) {
          const low = 1 - smooth(0, 25, alt), R = 9 + low * 6;
          const glow = ctx.createRadialGradient(sunOn.x, sunOn.y, 0, sunOn.x, sunOn.y, R * 9);
          glow.addColorStop(0, `rgba(255,${Math.round(236 - low * 70)},${Math.round(190 - low * 120)},0.75)`); glow.addColorStop(1, 'rgba(255,200,120,0)');
          ctx.fillStyle = glow; ctx.fillRect(sunOn.x - R * 9, sunOn.y - R * 9, R * 18, R * 18);
          ctx.fillStyle = `rgb(255,${Math.round(250 - low * 60)},${Math.round(225 - low * 130)})`; ctx.beginPath(); ctx.arc(sunOn.x, sunOn.y, R, 0, Math.PI * 2); ctx.fill();
        }
      } else if (sky) {
        const base = sc.skyBase || 1;
        let ih = (yH + 4) / base, iw = ih * (sky.width / sky.height);
        if (iw < W * 1.6) { iw = W * 1.6; ih = iw * (sky.height / sky.width); }
        const spare = (iw - W) / 2, pan = Math.max(-1, Math.min(1, r0.yaw / (Math.PI / 2))) * spare * 0.95;
        ctx.drawImage(sky, (W - iw) / 2 + pan, yH + 4 - ih * base, iw, ih);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, yH);
        g.addColorStop(0, '#4f7fb8'); g.addColorStop(0.7, '#a9c4dc'); g.addColorStop(1, '#e3e6e2');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, yH + 1);
      }
      // the grass, fading into haze at the horizon
      const gg = ctx.createLinearGradient(0, yH, 0, H);
      if (pal) {
        const gr = (c) => `rgb(${c.map((v) => Math.round(v * gGain)).join(',')})`;
        const gf = Wd.ground ? Wd.ground.far : [110, 145, 73], gn = Wd.ground ? Wd.ground.near : [93, 138, 60];
        gg.addColorStop(0, `rgb(${HAZE.join(',')})`); gg.addColorStop(0.08, gr(gf)); gg.addColorStop(1, gr(gn));
      } else { gg.addColorStop(0, sc.grass ? sc.grass[0] : '#a9b79a'); gg.addColorStop(0.08, sc.grass ? sc.grass[1] : '#6e9149'); gg.addColorStop(1, sc.oob); }
      ctx.fillStyle = gg; ctx.fillRect(0, yH, W, H - yH);

      // ground pieces (clipped at the near plane)
      const groundPoly = (pts, fill) => {
        const cam = pts.map(([e, n]) => T(e, n, 0));
        const out = [];
        for (let i = 0; i < cam.length; i++) {
          const a = cam[i], b = cam[(i + 1) % cam.length];
          const za = a[2] - CAM.z, zb = b[2] - CAM.z;
          if (za >= NEAR) out.push(a);
          if ((za >= NEAR) !== (zb >= NEAR)) { const t = (NEAR - za) / (zb - za); out.push([a[0] + (b[0] - a[0]) * t, 0, CAM.z + NEAR]); }
        }
        if (out.length < 3) return;
        ctx.fillStyle = fill; ctx.beginPath();
        out.forEach((q, i) => { const pp = P(q[0], 0, q[2]); i ? ctx.lineTo(pp.x, pp.y) : ctx.moveTo(pp.x, pp.y); });
        ctx.closePath(); ctx.fill();
      };
      // mowing stripes down the central panel, the gravel walks, the Reflecting Pool
      if (Wd.walks) for (let k = -6; k < 6; k++) if (k % 2 === 0) { const n0 = off.n + k * 7; groundPoly([[-3200, n0], [3200, n0], [3200, n0 + 7], [-3200, n0 + 7]], 'rgba(255,255,255,0.05)'); }
      // streets and plazas: asphalt along each street's centre line, paving in the plazas
      if (Wd.plazas) Wd.plazas.forEach((pz) => groundPoly(pz, `rgba(${Math.round(128 * gGain)},${Math.round(124 * gGain)},${Math.round(122 * gGain)},0.95)`));
      if (Wd.roads) Wd.roads.forEach((rd) => {
        const col = rd.plaza || rd.closed ? `rgba(${Math.round(124 * gGain)},${Math.round(120 * gGain)},${Math.round(118 * gGain)},0.97)` : `rgba(${Math.round(52 * gGain)},${Math.round(54 * gGain)},${Math.round(58 * gGain)},0.97)`;
        for (let i = 0; i < rd.p.length - 1; i++) {
          const a = rd.p[i], b = rd.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = (-(b[1] - a[1]) / L) * rd.w / 2, oy = ((b[0] - a[0]) / L) * rd.w / 2;
          groundPoly([[a[0] + ox, a[1] + oy], [b[0] + ox, b[1] + oy], [b[0] - ox, b[1] - oy], [a[0] - ox, a[1] - oy]], col);
        }
      });
      (Wd.walks || []).forEach((wk) => groundPoly([[-200, wk.n - wk.w / 2], [1500, wk.n - wk.w / 2], [1500, wk.n + wk.w / 2], [-200, wk.n + wk.w / 2]], wk.col || 'rgba(214,201,170,0.75)'));
      Wd.places.forEach((pl) => { if (pl.flat) { const f = pl.flat; groundPoly([[pl.e - f.w / 2, pl.n - f.d / 2], [pl.e + f.w / 2, pl.n - f.d / 2], [pl.e + f.w / 2, pl.n + f.d / 2], [pl.e - f.w / 2, pl.n + f.d / 2]], f.col); } });
      // the buildings' shadows across the streets and plazas, one fill so overlaps don't double up
      s.shadowPath = null;
      if (Wd.prisms && s.skyNow && !(window.__hdOff || {}).shadow) {
        const sa = smooth(0, 7, s.skyNow.alt) * (1 - night);
        if (sa > 0.02) {
          const key = `${Math.round(s.skyNow.az * 2)}|${Math.round(s.skyNow.alt * 2)}`;
          if (Wd._shKey !== key) { Wd._shKey = key; Wd._sh = shadowHulls(Wd, s.skyNow.az, s.skyNow.alt); }
          const path = new Path2D();
          for (const hl of Wd._sh) {
            const cam = hl.map(([e, n]) => T(e, n, 0)), out = [];
            for (let i = 0; i < cam.length; i++) {
              const a = cam[i], b = cam[(i + 1) % cam.length], za = a[2] - CAM.z, zb = b[2] - CAM.z;
              if (za >= NEAR) out.push(a);
              if ((za >= NEAR) !== (zb >= NEAR)) { const t = (NEAR - za) / (zb - za); out.push([a[0] + (b[0] - a[0]) * t, 0, CAM.z + NEAR]); }
            }
            if (out.length < 3) continue;
            out.forEach((q, i) => { const pp = P(q[0], 0, q[2]); i ? path.lineTo(pp.x, pp.y) : path.moveTo(pp.x, pp.y); }); path.closePath();
          }
          s.shadowA = 0.45 * sa; s.shadowPath = path;
          ctx.fillStyle = `rgba(14,20,40,${s.shadowA.toFixed(3)})`; ctx.fill(path);
        }
      }

      // solids and trees, far to near
      const items = [];
      const clipNear = (cp) => {
        const out = [];
        for (let i = 0; i < cp.length; i++) {
          const a = cp[i], b = cp[(i + 1) % cp.length], za = a[2] - CAM.z, zb = b[2] - CAM.z;
          if (za >= NEAR) out.push(a);
          if ((za >= NEAR) !== (zb >= NEAR)) { const t = (NEAR - za) / (zb - za); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, CAM.z + NEAR]); }
        }
        return out;
      };
      const pushFace = (f) => {
        let cp = f.pts.map((q) => T(q[0], q[1], q[2]));
        if (cp.every((q) => q[2] - CAM.z < NEAR)) return;
        if (cp.some((q) => q[2] - CAM.z < NEAR)) { cp = clipNear(cp); if (cp.length < 3) return; }
        const c = cp.reduce((a, q) => [a[0] + q[0] / cp.length, a[1] + q[1] / cp.length, a[2] + q[2] / cp.length], [0, 0, 0]);
        const nn = TN(f.nrm);
        if (nn[0] * c[0] + nn[1] * (c[1] - CAM.y) + nn[2] * (c[2] - CAM.z) >= 0) return;   // facing away
        const d = Math.hypot(c[0], c[1] - CAM.y, c[2] - CAM.z);
        items.push({ d: d + (f.bias || 0), f, cp });
      };
      for (const f of faces) pushFace(f);
      // the traffic: yellow cabs, cars and the odd bus running the avenues and streets round the square
      if (Wd.roads && Wd.screens && !(window.__hdOff || {}).cars) {
        if (!Wd._cars) Wd._cars = buildTraffic(Wd);
        const lamps = night > 0.08;
        for (const car of Wd._cars) {
          let u = (car.s0 + s.t * car.v) % car.len; if (car.dir < 0) u = car.len - u;
          let k = 0; while (k < car.cum.length - 2 && car.cum[k + 1] < u) k++;
          const a = car.pts[k], b = car.pts[k + 1], segL = car.cum[k + 1] - car.cum[k] || 1, t = (u - car.cum[k]) / segL;
          let hx = (b[0] - a[0]) / segL, hy = (b[1] - a[1]) / segL; if (car.dir < 0) { hx = -hx; hy = -hy; }
          const e = a[0] + (b[0] - a[0]) * t + hy * car.lane, n = a[1] + (b[1] - a[1]) * t - hx * car.lane;
          if (Math.hypot(e - off.e, n - off.n) > 240) continue;
          carFaces(e, n, hx, hy, car).forEach(pushFace);
          if (lamps) {
            const half = car.L / 2;
            for (const [fwd, col] of [[half, '255,244,214'], [-half, '255,40,30']]) for (const sd of [-0.7, 0.7]) {
              const q = T(e + hx * fwd + hy * sd, n + hy * fwd - hx * sd, 0.7);
              if (q[2] - CAM.z > NEAR) items.push({ d: Math.hypot(q[0], q[1] - CAM.y, q[2] - CAM.z) - 3, lamp: q, col });
            }
          }
        }
      }
      // the screens: quads on the faces round the square, drawn with their pictures mapped on
      if (Wd.screens) {
        paintScreens(s.t);
        let screenIx = 0;
        for (const sc2 of Wd.screens) {
          const a = sc2.a, b = sc2.b, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nE = (b[1] - a[1]) / L, nN = -(b[0] - a[0]) / L, o = 0.25;
          const ins = 0.06, ax = a[0] + (b[0] - a[0]) * ins + nE * o, ay = a[1] + (b[1] - a[1]) * ins + nN * o, bx = b[0] - (b[0] - a[0]) * ins + nE * o, by = b[1] - (b[1] - a[1]) * ins + nN * o;
          const corners = [[ax, ay, sc2.y1], [bx, by, sc2.y1], [bx, by, sc2.y0], [ax, ay, sc2.y0]].map((q) => T(q[0], q[1], q[2]));   // TL, TR, BR, BL
          if (corners.some((q) => q[2] - CAM.z < NEAR)) continue;
          const c = corners.reduce((m, q) => [m[0] + q[0] / 4, m[1] + q[1] / 4, m[2] + q[2] / 4], [0, 0, 0]), nn = TN([nE, nN, 0]);
          if (nn[0] * c[0] + nn[1] * (c[1] - CAM.y) + nn[2] * (c[2] - CAM.z) >= 0) continue;
          items.push({ d: Math.hypot(c[0], c[1] - CAM.y, c[2] - CAM.z) - 0.6, screen: { cq: corners, q: corners.map((q) => P(q[0], q[1], q[2])), w: L, asp: L * (1 - 2 * ins) / Math.max(1, sc2.y1 - sc2.y0), j: screenIx++ } });
        }
        if (Wd.ball) {
          const bq = T(Wd.ball[0], Wd.ball[1], 127);
          if (bq[2] - CAM.z > NEAR) items.push({ d: Math.hypot(bq[0], bq[1] - CAM.y, bq[2] - CAM.z) - 2, ball: bq });
        }
      }
      // Marine One drops in every two and a half minutes (or when called)
      const nowMs = performance.now();
      if (!sc.heli) s.heli = null;
      if (sc.heli && !s.heli && nowMs - (s.heliLast ?? nowMs - 135000) > 150000) s.heli = { t0: nowMs };
      if (s.heli) s.heliLast = nowMs;
      // Marine One, when she is flying
      if (s.heli) {
        if (!HELI_FACES) HELI_FACES = [...buildHeli(), ...heliSponsons()];
        const ahead = { e: AE, n: AN }, right = { e: RE, n: RN };
        const spot = { e: off.e + AE * 56 - RE * 14, n: off.n + AN * 56 - RN * 14 };   // open grass, ahead and to the left of the court
        const tt = (performance.now() - s.heli.t0) / 1000;
        const h = heliAt(tt, spot, ahead, right);
        if (!h) { s.heli = null; sfx('rotor', 0, 0); }
        else {
          // heading follows the track; held while she sits on the grass
          const h2 = heliAt(tt + 0.25, spot, ahead, right) || h;
          const ve = h2.e - h.e, vn = h2.n - h.n;
          const onGround = h.phase === 'landing' || h.phase === 'down' || h.phase === 'spool' || h.phase === 'lift';
          if (onGround) {
            // she turns broadside in the flare, so you see her whole length on the grass
            const want = Math.atan2(right.e, right.n), cur = s.heli.hd ?? want;
            let dA = ((want - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            s.heli.hd = cur + dA * 0.04;
          } else if (Math.hypot(ve, vn) > 0.05) {
            const want = Math.atan2(ve, vn), cur = s.heli.hd ?? want;
            let dA = ((want - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            s.heli.hd = cur + dA * 0.08;
          }
          const hd = s.heli.hd ?? Math.atan2(-flip, 0), sh = Math.sin(hd), ch = Math.cos(hd), cp = Math.cos(h.pitch), spp = Math.sin(h.pitch);
          const X = (q) => { const f = q[0] * cp - q[2] * spp * 0, uu = q[2] * cp + q[0] * -spp; const ff = q[0] * cp + q[2] * spp; return [h.e + ff * sh + q[1] * ch, h.n + ff * ch - q[1] * sh, h.u + uu]; };
          const XN = (v) => { const ff = v[0] * cp + v[2] * spp, uu = v[2] * cp - v[0] * spp; return [ff * sh + v[1] * ch, ff * ch - v[1] * sh, uu]; };
          for (const f of HELI_FACES) {
            const wpts = f.pts.map(X);
            const cpts = wpts.map((q) => T(q[0], q[1], q[2]));
            if (cpts.some((q) => q[2] - CAM.z < NEAR)) continue;
            const c = cpts.reduce((a, q) => [a[0] + q[0] / cpts.length, a[1] + q[1] / cpts.length, a[2] + q[2] / cpts.length], [0, 0, 0]);
            const wn = XN(f.nrm), nn = TN(wn);
            if (nn[0] * c[0] + nn[1] * (c[1] - CAM.y) + nn[2] * (c[2] - CAM.z) >= 0) continue;
            items.push({ d: Math.hypot(c[0], c[1] - CAM.y, c[2] - CAM.z), f: { ...f, nrm: wn }, cp: cpts });
          }
          const hub = X(HUB), hc = T(hub[0], hub[1], hub[2]);
          s.heli.rot = (s.heli.rot || 0) + h.rpm * 0.9;
          if (hc[2] - CAM.z > NEAR) items.push({ d: Math.hypot(hc[0], hc[1] - CAM.y, hc[2] - CAM.z) - 3, rotor: { X, h, flip } });
          // her shadow on the grass, sharper and darker as she comes down
          if (h.u < 120) {
            const sunTan = 1 / Math.max(0.15, Math.tan(sunE));
            const se = h.e - Math.sin(sunA) * h.u * sunTan, sn = h.n - Math.cos(sunA) * h.u * sunTan;
            const gq = T(se, sn, 0);
            if (gq[2] - CAM.z > NEAR) {
              const c0 = P(gq[0], 0, gq[2]), a = 0.32 * (1 - h.u / 120) * (1 - night);
              ctx.fillStyle = `rgba(10,20,6,${a})`; ctx.beginPath(); ctx.ellipse(c0.x, c0.y, c0.s * 9, c0.s * 2.2, 0, 0, Math.PI * 2); ctx.fill();
            }
          }
          // downwash: the grass flattens and shimmers in a ring under her when she is low
          if (h.u < 30 && h.rpm > 0.5) {
            const gp = T(h.e, h.n, 0);
            if (gp[2] - CAM.z > NEAR) {
              const c0 = P(gp[0], 0, gp[2]), rr = c0.s * (ROTOR_R * 1.4) * (1 - h.u / 40);
              for (let i = 0; i < 3; i++) {
                const ph = ((s.t * 1.6 + i / 3) % 1), r2 = rr * (0.4 + ph);
                ctx.strokeStyle = `rgba(225,232,200,${0.35 * (1 - ph) * (1 - h.u / 30)})`; ctx.lineWidth = Math.max(1, c0.s * 0.6);
                ctx.beginPath(); ctx.ellipse(c0.x, c0.y, r2, r2 * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
              }
              ctx.fillStyle = `rgba(0,0,0,${0.25 * (1 - h.u / 30)})`; ctx.beginPath(); ctx.ellipse(c0.x, c0.y, c0.s * 6, c0.s * 1.3, 0, 0, Math.PI * 2); ctx.fill();
            }
          }
          const dist = Math.hypot(hc[0], hc[1] - CAM.y, hc[2] - CAM.z);
          sfx('rotor', Math.min(0.6, 0.6 * h.rpm * (60 / (60 + dist))), h.rpm);
        }
      }
      for (const t of Wd.elms) {
        const b = T(t.e, t.n, 0);
        if (b[2] - CAM.z < 2) continue;
        const sx = P(b[0], 0, b[2]).x; if (sx < -W || sx > 2 * W) continue;
        items.push({ d: Math.hypot(b[0], b[2] - CAM.z), tree: t, b });
      }
      // the crowd: the plaza and the sidewalks here; the fans round the court are drawn on top of the court, later
      s.nearMen = [];
      if (Wd.crowd && Wd.crowdSprites && !(window.__hdOff || {}).crowd) {
        const fx = s.fx && s.fx.t < 2.6 ? s.fx.t : -1;
        for (const p of Wd.crowd) {
          const b = T(p.e, p.n, p.u || 0), z = b[2] - CAM.z; if (z < 1.2 || z > 300) continue;
          const sx = W / 2 + (H * 0.82 * b[0]) / z; if (sx < -90 || sx > W + 90) continue;
          const it = { d: Math.hypot(b[0], z), man: p, b, fx };
          (p.fan ? s.nearMen : items).push(it);
        }
        s.manCtx = { sc, HAZE, gain: Wd.screens ? Math.max(gain, 0.5 + 0.12 * night) : gain, sprites: Wd.crowdSprites };
      }
      items.sort((a, b) => b.d - a.d);
      // occlusion: in the city most walls are hidden behind nearer ones. Walking near to far, each wall that stands on the
      // ground covers, column by column, the screen from its top edge down to its foot; anything wholly inside what is
      // already covered is not drawn at all (that is most of the cost of the skins)
      if (Wd.prisms) {
        const BW = 4, NB = Math.ceil(W / BW) + 1, cT = new Float32Array(NB).fill(1e9), cB = new Float32Array(NB).fill(-1e9);
        const edge = (pts) => { if (pts.length < 2) return null; pts.sort((a, b) => a.x - b.x); const a = pts[0], b = pts[pts.length - 1]; return (x) => (b.x - a.x < 0.5 ? Math.min(a.y, b.y) : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)); };
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          let topF, botF, x0, x1, occ = false;
          if (it.f && it.f.glow !== undefined && !it.f.roof) {
            const y1 = it.f.pts[2][2], y0 = it.f.pts[0][2], pr = it.cp.map((q) => ({ ...P(q[0], q[1], q[2]), top: q[1] > y1 - 0.05, bot: q[1] < y0 + 0.05 }));
            topF = edge(pr.filter((q) => q.top)); botF = edge(pr.filter((q) => q.bot));
            if (!topF || !botF) continue;
            x0 = Math.min(...pr.map((q) => q.x)); x1 = Math.max(...pr.map((q) => q.x)); occ = y0 < 0.05;
          } else if (it.screen) {
            const [tl, tr, br, bl] = it.screen.q; topF = edge([tl, tr]); botF = edge([bl, br]);
            x0 = Math.min(tl.x, bl.x, tr.x, br.x); x1 = Math.max(tl.x, bl.x, tr.x, br.x);
          } else continue;
          const b0 = Math.max(0, Math.floor(x0 / BW)), b1 = Math.min(NB - 1, Math.floor(x1 / BW));
          if (b1 < b0) { it.hid = true; continue; }
          let vis = false;
          for (let k = b0; k <= b1; k++) {
            const x = Math.min(x1, Math.max(x0, (k + 0.5) * BW)), t = topF(x), b = botF(x);
            if (!(t >= cT[k] - 0.5 && b <= cB[k] + 0.5)) vis = true;
            if (occ) { if (b >= cT[k] - 1 && t <= cB[k] + 1) { cT[k] = Math.min(cT[k], t); cB[k] = Math.max(cB[k], b); } else if (b - t > cB[k] - cT[k]) { cT[k] = t; cB[k] = b; } }
          }
          if (!vis) it.hid = true;
        }
      }
      for (const it of items) {
        if (it.hid) continue;
        if (it.man) { drawMan(it, s.manCtx); continue; }
        if (it.lamp) {
          const p = P(it.lamp[0], it.lamp[1], it.lamp[2]), R = Math.min(9, Math.max(1, p.s * 0.12));
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 3);
          g.addColorStop(0, `rgba(${it.col},${(0.95 * night).toFixed(3)})`); g.addColorStop(1, `rgba(${it.col},0)`);
          ctx.fillStyle = g; ctx.fillRect(p.x - R * 3, p.y - R * 3, R * 6, R * 6);
          continue;
        }
        if (it.screen) {
          const sq = it.screen, [tl, tr, br, bl] = sq.q;
          ctx.save();
          ctx.beginPath(); ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y); ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y); ctx.closePath();
          ctx.fillStyle = '#05070c'; ctx.fill(); ctx.clip();
          // what's on: a long low screen runs the zipper or the HOOP DREAMS roll; the rest turn over every nine seconds,
          // a wide screen showing two or three pictures side by side
          const reps = sq.asp > 4.2 ? 1 : sq.asp > 2.7 ? Math.round(sq.asp / 1.9) : 1, ta = sq.asp / reps;
          const tt = s.t + sq.j * 3.7, slot = Math.floor(tt / 9), fade = Math.min(1, (tt % 9) / 0.6);
          const pool = screenPool(ta), pickC = (k, r) => (sq.asp > 4.2 ? screenLive(sq.j % 2 ? 4 : 0) : pool[(((k + r * 5 + sq.j * 11) % pool.length) + pool.length) % pool.length]);
          let glowRGB = null;
          for (let r = 0; r < reps; r++) {
            const u0 = r / reps, u1 = (r + 1) / reps;
            const prev = pickC(slot - 1, r), cur = pickC(slot, r);
            if (fade < 1 && prev) screenTile(prev, sq.cq, u0, u1, ta, 1);
            if (cur) { screenTile(cur, sq.cq, u0, u1, ta, fade); glowRGB = cur.avg; }
          }
          ctx.restore();
          // after dark each screen throws its colour round it
          if (night > 0.05 && glowRGB) {
            const cx = (tl.x + tr.x + br.x + bl.x) / 4, cy = (tl.y + tr.y + br.y + bl.y) / 4, R = Math.min(W * 0.35, Math.max(Math.hypot(tr.x - tl.x, tr.y - tl.y), Math.hypot(bl.x - tl.x, bl.y - tl.y)) * 0.75 + 4);
            const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R);
            const gc = glowRGB.map((v) => Math.min(255, Math.round(v * 1.4 + 30))).join(',');
            g.addColorStop(0, `rgba(${gc},${(0.09 * night).toFixed(3)})`); g.addColorStop(1, `rgba(${gc},0)`);
            ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2); ctx.restore();
          }
          continue;
        }
        if (it.ball) {
          const bp = P(it.ball[0], it.ball[1], it.ball[2]), R = Math.max(2, bp.s * 1.85);
          const hue = (s.t * 40) % 360, g = ctx.createRadialGradient(bp.x, bp.y, 0, bp.x, bp.y, R * (3 + 5 * night));
          g.addColorStop(0, `hsla(${hue},90%,85%,${0.6 + 0.4 * night})`); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.fillRect(bp.x - R * 8, bp.y - R * 8, R * 16, R * 16);
          ctx.fillStyle = `hsl(${hue},80%,88%)`; ctx.beginPath(); ctx.arc(bp.x, bp.y, R, 0, Math.PI * 2); ctx.fill();
          continue;
        }
        if (it.rotor) {
          const { X, h } = it.rotor;
          const hubW = X(HUB), hp = (() => { const q = T(hubW[0], hubW[1], hubW[2]); return P(q[0], q[1], q[2]); })();
          const ptAt = (a, r) => { const w = X([HUB[0] + Math.cos(a) * r, HUB[1] + Math.sin(a) * r, HUB[2]]); const q = T(w[0], w[1], w[2]); return q[2] - CAM.z > NEAR ? P(q[0], q[1], q[2]) : null; };
          const fast = h.rpm > 0.75;
          // the disc: a faint blur when the blades are at speed
          const ring = Array.from({ length: 28 }, (_, i) => ptAt((i / 28) * Math.PI * 2, ROTOR_R)).filter(Boolean);
          if (ring.length > 20) {
            ctx.fillStyle = `rgba(30,34,38,${fast ? 0.16 : 0.06})`; ctx.beginPath(); ring.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill();
          }
          // the four blades, smeared when fast
          const rot = S.current.heli ? S.current.heli.rot : 0;
          // the four broad blades (chord about half a metre), smeared into ghosts when the rotor is at speed
          const bladeQuad = (a) => {
            const pts = [[0.5, -0.26], [ROTOR_R, -0.22], [ROTOR_R, 0.22], [0.5, 0.26]].map(([r, w]) => {
              const wq = X([HUB[0] + Math.cos(a) * r - Math.sin(a) * w, HUB[1] + Math.sin(a) * r + Math.cos(a) * w, HUB[2] + (r / ROTOR_R) * -0.25 * (1 - h.rpm * 0.6)]);
              const q = T(wq[0], wq[1], wq[2]); return q[2] - CAM.z > NEAR ? P(q[0], q[1], q[2]) : null;
            });
            if (pts.some((p) => !p)) return;
            ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill();
          };
          const ghosts = fast ? 3 : 1;
          for (let g = 0; g < ghosts; g++) {
            ctx.fillStyle = `rgba(32,34,38,${fast ? 0.22 - g * 0.06 : 0.95})`;
            for (let b = 0; b < 4; b++) bladeQuad(rot - g * 0.12 + (b * Math.PI) / 2);
          }
          // the rotor head
          ctx.fillStyle = '#2a2d31'; ctx.beginPath(); ctx.arc(hp.x, hp.y, Math.max(1.5, hp.s * 0.45), 0, Math.PI * 2); ctx.fill();
          // the tail rotor, on the left of the fin: a disc and four blades turning in the vertical
          const trc = [-11.3, -0.36, 4.05], TR = 1.6, tps = [];
          for (let i = 0; i < 20; i++) { const t = (i / 20) * Math.PI * 2; const w = X([trc[0] + Math.cos(t) * TR, trc[1], trc[2] + Math.sin(t) * TR]); const q = T(w[0], w[1], w[2]); if (q[2] - CAM.z > NEAR) tps.push(P(q[0], q[1], q[2])); }
          if (tps.length === 20) { ctx.fillStyle = `rgba(30,32,36,${fast ? 0.2 : 0.08})`; ctx.beginPath(); tps.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill(); }
          ctx.strokeStyle = 'rgba(30,32,36,0.8)'; ctx.lineWidth = Math.max(1, hp.s * 0.18);
          for (let b = 0; b < 4; b++) {
            const a = rot * 4.7 + (b * Math.PI) / 2, w0 = X(trc), w1 = X([trc[0] + Math.cos(a) * TR, trc[1], trc[2] + Math.sin(a) * TR]);
            const q0 = T(w0[0], w0[1], w0[2]), q1 = T(w1[0], w1[1], w1[2]);
            if (q0[2] - CAM.z > NEAR && q1[2] - CAM.z > NEAR) { const p0 = P(q0[0], q0[1], q0[2]), p1 = P(q1[0], q1[1], q1[2]); ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
          }
          // the tail rotor and the lights: red beacon on top and below, white strobe
          const blink = (Math.floor(performance.now() / 700) % 2) === 0, strobe = (performance.now() % 1300) < 90;
          const lk = 0.35 + 0.65 * night;
          const lights = [[[0.4, 0, 3.75], blink ? '#ff2a2a' : null, 2.2 * lk], [[0, 0, 0.4], !blink ? '#ff2a2a' : null, 2 * lk], [[-10.9, 0, 4.6], strobe ? '#ffffff' : null, 2.6 * lk]];
          for (const [lp, col, r] of lights) {
            if (!col) continue;
            const w = X(lp), q = T(w[0], w[1], w[2]); if (q[2] - CAM.z < NEAR) continue;
            const p = P(q[0], q[1], q[2]), R = Math.max(1.5, p.s * 0.5) * r;
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 4); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(p.x - R * 4, p.y - R * 4, R * 8, R * 8);
          }
          continue;
        }
        if (it.f) {
          const f = it.f;
          ctx.beginPath(); it.cp.forEach((q, i) => { const pp = P(q[0], q[1], q[2]); i ? ctx.lineTo(pp.x, pp.y) : ctx.moveTo(pp.x, pp.y); }); ctx.closePath();
          if (f.band) { ctx.fillStyle = f.band; ctx.fill(); continue; }
          const lam = Math.max(0, f.nrm[0] * L[0] + f.nrm[1] * L[1] + f.nrm[2] * L[2]);
          let k = (0.58 + 0.5 * lam) * gain;
          // after dark the white monuments are floodlit
          if (night > 0 && !f.gloss && f.rgb[0] + f.rgb[1] + f.rgb[2] > 630) k = k * (1 - night) + night * (0.82 + 0.12 * Math.abs(f.nrm[2] < 0.5 ? 1 : 0.3));
          if (f.gloss && night > 0) k = Math.max(k, 0.3 * night);
          // the city at night: lit windows in the towers, and the signs' glow on the faces round the square
          if (f.glass) k += 0.12 * gain;
          const kDay = k;
          if (night > 0 && !f.roof && f.glow !== undefined) k = Math.max(k, night * (0.24 + 0.55 * f.glow));
          if (Wd.screens && !f.skin && night > 0) k = Math.max(k, 0.5 * night);   // the street is lit by the signs
          if (f.red) k = Math.max(k, 0.82 + 0.3 * night);                        // the Red Steps glow from inside
          let spec = 0;
          if (f.gloss) {
            // a gloss highlight on the paint: the sun reflected toward the eye
            const n = TN(f.nrm), l = TN(L), c0 = it.cp.reduce((a, q) => [a[0] + q[0] / it.cp.length, a[1] + q[1] / it.cp.length, a[2] + q[2] / it.cp.length], [0, 0, 0]);
            const v = [-c0[0], CAM.y - c0[1], CAM.z - c0[2]], vl = Math.hypot(...v) || 1;
            const dn = n[0] * l[0] + n[1] * l[1] + n[2] * l[2], r = [2 * dn * n[0] - l[0], 2 * dn * n[1] - l[1], 2 * dn * n[2] - l[2]];
            spec = Math.max(0, (r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) / vl) ** 28 * 180 * gain * (1 - night);
          }
          const c = haze(f.rgb.map((v) => Math.min(255, v * k + spec)), it.d);
          ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.fill();
          ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.6; ctx.stroke();   // seal hairline gaps
          // a facade skin on the walls near enough to read: the photograph, lit by the sun, lit windows after dark, hazed
          if (f.skin && !(window.__hdOff || {}).skin && it.d < 520 && (H * 0.82 / Math.max(1, it.d)) * (f.pts[2][2] - f.pts[0][2]) > 5) {
            const F = Wd.facades[f.skin], im = imgs.current[`fac:${f.skin}`], pat = facPat(`fac:${f.skin}`);
            if (F && im && pat) {
              const ta = T(f.pts[0][0], f.pts[0][1], 0), tb = T(f.pts[1][0], f.pts[1][1], 0), y0 = f.pts[0][2], y1 = f.pts[2][2];
              const facePath = () => { ctx.beginPath(); it.cp.forEach((q, i) => { const pp = P(q[0], q[1], q[2]); i ? ctx.lineTo(pp.x, pp.y) : ctx.moveTo(pp.x, pp.y); }); ctx.closePath(); };
              ctx.save();
              skinWall(pat, im, F, ta, tb, y0, y1, f.s0, f.len, NEAR + 0.05);
              ctx.globalCompositeOperation = 'multiply';
              const kk = Math.min(1, Math.max(kDay, night * (0.05 + 0.34 * (f.glow || 0)))), lt = skinLight;
              ctx.fillStyle = `rgb(${Math.round(lt[0] * kk)},${Math.round(lt[1] * kk)},${Math.round(lt[2] * kk)})`; facePath(); ctx.fill();
              if (night > 0.03) {
                const im2 = imgs.current[`facn:${f.skin}`], p2 = facPat(`facn:${f.skin}`);
                if (im2 && p2) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, night * 1.15); skinWall(p2, im2, F, ta, tb, y0, y1, f.s0, f.len, NEAR + 0.05); ctx.globalAlpha = 1; }
              }
              ctx.globalCompositeOperation = 'source-over';
              const hk = 1 - Math.exp(-it.d / 4200);
              if (hk > 0.01) { ctx.fillStyle = `rgba(${HAZE[0]},${HAZE[1]},${HAZE[2]},${hk.toFixed(3)})`; facePath(); ctx.fill(); }
              ctx.restore();
              continue;
            }
          }
          // the city's facades: a line at every floor (3.6 m), mullions on the glass, and lit floors after dark
          if (f.glow !== undefined && it.cp.length === 4 && it.d < 320) {
            const q = it.cp.map((v) => P(v[0], v[1], v[2]));          // [bottom a, bottom b, top b, top a]
            const ht = f.pts[2][2] - f.pts[0][2], nF = Math.min(70, Math.floor(ht / 3.6));
            if (nF >= 2 && Math.abs(q[3].y - q[0].y) > nF * 2.2) {
              const lit = night > 0.2;
              ctx.lineWidth = 1;
              ctx.strokeStyle = lit ? `rgba(255,214,150,${0.22 * night})` : 'rgba(0,0,0,0.13)';
              ctx.beginPath();
              for (let k = 1; k < nF; k++) {
                if (lit && ((k * 7 + Math.floor(f.pts[0][0])) % 3 === 0)) continue;   // not every floor is working late
                const t = k / nF, l = { x: q[0].x + (q[3].x - q[0].x) * t, y: q[0].y + (q[3].y - q[0].y) * t }, r = { x: q[1].x + (q[2].x - q[1].x) * t, y: q[1].y + (q[2].y - q[1].y) * t };
                ctx.moveTo(l.x, l.y); ctx.lineTo(r.x, r.y);
              }
              if (f.glass) {
                const wdt = Math.hypot(f.pts[1][0] - f.pts[0][0], f.pts[1][1] - f.pts[0][1]), nM = Math.min(40, Math.floor(wdt / 1.6));
                for (let k = 1; k < nM; k++) { const t = k / nM; ctx.moveTo(q[0].x + (q[1].x - q[0].x) * t, q[0].y + (q[1].y - q[0].y) * t); ctx.lineTo(q[3].x + (q[2].x - q[3].x) * t, q[3].y + (q[2].y - q[3].y) * t); }
              }
              ctx.stroke();
            }
          }
        } else {
          const t = it.tree, b = it.b, sd = t.seed;
          const nSpr = (Wd.elmSprites || []).length;
          if (nSpr) {
            const bandD = [120, 300, 700, 1500, 3200], band = bandD.findIndex((d) => it.d < d) < 0 ? 4 : bandD.findIndex((d) => it.d < d);
            const hk = 1 - Math.exp(-bandD[band] * 0.6 / 2600);
            const spr = tintedElm(sc, Math.floor(sd * nSpr) % nSpr, band, HAZE, hk, gain);
            if (spr) {
              const base = P(b[0], 0, b[2]), dh = base.s * t.h * 1.12, dw = dh * (spr.width / spr.height);
              ctx.fillStyle = `rgba(20,30,10,${0.12 * gain})`; ctx.beginPath(); ctx.ellipse(base.x, base.y, dw * 0.26, Math.max(1, dw * 0.035), 0, 0, Math.PI * 2); ctx.fill();   // its pool of shade
              ctx.save(); ctx.translate(base.x, base.y);
              if (sd > 0.5) ctx.scale(-1, 1);
              ctx.drawImage(spr, -dw / 2, -dh, dw, dh); ctx.restore();
              continue;
            }
          }
          // an American elm: a vase of limbs from a short trunk, opening into a broad, arching crown
          const base = P(b[0], 0, b[2]), k = base.s;
          const fork = P(b[0], t.h * 0.32, b[2]);
          const dark = haze([46 + sd * 10, 70 + sd * 14, 36], it.d), mid = haze([78, 108, 52], it.d), lite = haze([128, 156, 84], it.d), bark = haze([66, 58, 50], it.d);
          ctx.strokeStyle = `rgb(${bark.join(',')})`; ctx.lineCap = 'round';
          ctx.lineWidth = Math.max(1, k * 0.7); ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(fork.x, fork.y); ctx.stroke();
          ctx.lineWidth = Math.max(0.7, k * 0.35);
          for (const dx of [-0.55, -0.2, 0.22, 0.6]) {           // the limbs fanning up into the crown
            const tip = P(b[0] + dx * t.r * 0.9, t.h * 0.7, b[2]);
            ctx.beginPath(); ctx.moveTo(fork.x, fork.y); ctx.quadraticCurveTo(fork.x + (tip.x - fork.x) * 0.3, (fork.y + tip.y) / 2, tip.x, tip.y); ctx.stroke();
          }
          // the crown: clumps wider at the top than the bottom, dark beneath, lit on top toward the sun
          const blobs = [[0, 0.78, 1.0, 0.36], [-0.62, 0.72, 0.62, 0.26], [0.64, 0.74, 0.6, 0.25], [-0.32, 0.9, 0.6, 0.22], [0.34, 0.9, 0.62, 0.22], [0, 0.62, 0.55, 0.2]];
          ctx.fillStyle = `rgb(${dark.join(',')})`;
          for (const [bx, by, br, bv] of blobs) { const c = P(b[0] + bx * t.r, t.h * by, b[2]); ctx.beginPath(); ctx.ellipse(c.x, c.y, k * t.r * br, k * t.h * bv, 0, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = `rgb(${mid.join(',')})`;
          for (const [bx, by, br, bv] of blobs) { const c = P(b[0] + bx * t.r - t.r * 0.08, t.h * (by + 0.05), b[2]); ctx.beginPath(); ctx.ellipse(c.x, c.y, k * t.r * br * 0.72, k * t.h * bv * 0.62, 0, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = `rgb(${lite.join(',')})`;
          for (const [bx, by, br, bv] of blobs.slice(0, 5)) { const c = P(b[0] + bx * t.r - t.r * 0.18, t.h * (by + 0.1), b[2]); ctx.beginPath(); ctx.ellipse(c.x, c.y, k * t.r * br * 0.36, k * t.h * bv * 0.3, 0, 0, Math.PI * 2); ctx.fill(); }
        }
      }
    };

    const portIndex = () => (S.current.mode === 'still' ? spotRef.current : Math.floor((S.current.shotsTaken || 0) / 5));
    const drawScene = () => {
      const s = S.current, rim = s.rim;
      const sc = SCENES[sceneRef.current];
      const port = sc.ports ? sc.ports[portIndex() % sc.ports.length] : null;
      const img = port ? imgs.current[`port:${port.key}`] : imgs.current[sceneRef.current];
      const ground = port ? port.ground : sc.ground;
      const yGround = sc.world ? P(0, 0, 6000).y : P(0, 0, FENCE_Z).y;
      if (sc.world) {
        drawWorld(sc, yGround);
      } else {
      if (img) {
        // scale so the painting's ground line lands on the fence line and the painting still covers the top
        let ih = yGround / ground, iw = ih * (img.width / img.height);
        if (iw < W) { iw = W; ih = iw * (img.height / img.width); }
        if (iw < W * 1.6) { const k = (W * 1.6) / iw; iw *= k; ih *= k; }   // room to turn
        if (sc.deck) { iw *= 1.04; ih *= 1.04; }            // a little spare for the swell
        // turning to face the rim from the wing or corner pans the view across the painting
        const spare = (iw - W) / 2;
        const pan = Math.max(-1, Math.min(1, s.rim.yaw / (Math.PI / 2))) * spare * 0.95;
        const ix = (W - iw) / 2 + pan, iy = yGround - ih * ground;
        ctx.save();
        if (sc.deck) {
          // at sea: the horizon rolls and lifts slowly, the deck stays under your feet
          const roll = 0.007 * Math.sin(s.t * 0.45) + 0.003 * Math.sin(s.t * 1.1 + 1);
          const heave = 3 * Math.sin(s.t * 0.33);
          ctx.translate(W / 2, yGround); ctx.rotate(roll); ctx.translate(-W / 2, -yGround + heave);
        }
        ctx.drawImage(img, ix, iy, iw, ih);
        ctx.restore();
        if (iy > 0 && !sc.deck) { ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, W, iy + 1); }
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, yGround);
        g.addColorStop(0, '#0b1020'); g.addColorStop(0.6, '#2a1b3d'); g.addColorStop(1, '#7c2d12');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, yGround);
        let x = -10;
        sky.forEach((b) => {
          const bw = b.w * W, bh = b.h * H;
          ctx.fillStyle = '#0f172a'; ctx.fillRect(x, yGround - bh, bw + 1, bh + 2);
          ctx.fillStyle = 'rgba(251,191,36,0.35)';
          for (let wy = yGround - bh + 6; wy < yGround - 6; wy += 9) for (let wx = x + 4; wx < x + bw - 4; wx += 8) if ((wx * 7 + wy * 13 + b.lit * 100) % 5 < 1.2) ctx.fillRect(wx, wy, 3, 4);
          x += bw;
        });
      }
      // ground in front of the fence (out of bounds)
      const fg = ctx.createLinearGradient(0, yGround, 0, H);
      fg.addColorStop(0, sc.oob); fg.addColorStop(1, shade(sc.oob, 0.82));
      ctx.fillStyle = fg; ctx.fillRect(0, yGround, W, H - yGround);
      if (sc.deck) {
        // teak planks running fore and aft
        ctx.strokeStyle = 'rgba(40,24,10,0.28)'; ctx.lineWidth = 1;
        for (let px = -12; px <= 12; px += 0.16) {
          const a = P(px, 0, CAM.z + 0.6), b2 = P(px, 0, FENCE_Z);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
        }
      }
      // soft seam where the painting meets the ground
      const seam = ctx.createLinearGradient(0, yGround - 6, 0, yGround + 10);
      seam.addColorStop(0, 'rgba(0,0,0,0)'); seam.addColorStop(0.45, 'rgba(0,0,0,0.25)'); seam.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = seam; ctx.fillRect(0, yGround - 6, W, 16);
      }
      // the court, laid out from the rim to the chosen standard so the lines move and turn with it
      {
        const r0 = s.rim, C = s.court;
        const nx = Math.sin(r0.yaw), nz = Math.cos(r0.yaw);   // rim → baseline
        const ux = Math.cos(r0.yaw), uz = -Math.sin(r0.yaw);  // along the baseline
        // fb = distance from the baseline toward half court, side = left/right of the rim's centre line
        const at = (fb, side) => { const f = fb - C.rimFromBase; return { x: r0.x - nx * f + ux * side, z: r0.z - nz * f + uz * side }; };
        const NEAR = CAM.z + 0.35;
        const path = (pts, close) => {
          let on = false;
          pts.forEach((q) => {
            if (q.z < NEAR) { on = false; return; }
            const pp = P(q.x, 0, q.z);
            if (!on) { ctx.moveTo(pp.x, pp.y); on = true; } else ctx.lineTo(pp.x, pp.y);
          });
          if (close) ctx.closePath();
        };
        const stroke = (pts, color, width, dash) => { ctx.strokeStyle = color; ctx.lineWidth = width; if (dash) ctx.setLineDash(dash); ctx.beginPath(); path(pts); ctx.stroke(); ctx.setLineDash([]); };
        // clip a polygon to the near plane so big shapes (the whole court) fill correctly
        const clipFill = (pts, color) => {
          const out = [];
          for (let i = 0; i < pts.length; i++) {
            const a1 = pts[i], b1 = pts[(i + 1) % pts.length];
            if (a1.z >= NEAR) out.push(a1);
            if ((a1.z >= NEAR) !== (b1.z >= NEAR)) { const t = (NEAR - a1.z) / (b1.z - a1.z); out.push({ x: a1.x + (b1.x - a1.x) * t, z: NEAR }); }
          }
          if (out.length < 3) return;
          ctx.fillStyle = color; ctx.beginPath();
          out.forEach((q, i) => { const pp = P(q.x, 0, q.z); i ? ctx.lineTo(pp.x, pp.y) : ctx.moveTo(pp.x, pp.y); });
          ctx.closePath(); ctx.fill();
        };
        const circ = (fb0, r, t0, t1, n = 48) => Array.from({ length: n + 1 }, (_, i) => { const t = t0 + (t1 - t0) * (i / n); return at(fb0 + Math.cos(t) * r, Math.sin(t) * r); });
        const HW = C.width / 2, HALF = C.length / 2, LW = C.laneW / 2;
        const LINE = sc.line, THIN = 2;

        // playing surface and paint
        clipFill([at(0, -HW), at(HALF, -HW), at(HALF, HW), at(0, HW)], sc.court);
        clipFill([at(0, -LW), at(C.ftFromBase, -LW), at(C.ftFromBase, LW), at(0, LW)], sc.paint);
        // inside the 3-point line, a touch lighter
        const a3 = Math.asin(Math.min(1, C.corner / C.arc));
        const fbCorner = C.rimFromBase + Math.cos(a3) * C.arc;
        const three = [at(0, -C.corner), at(fbCorner, -C.corner)]
          .concat(circ(C.rimFromBase, C.arc, -a3, a3, 64))
          .concat([at(fbCorner, C.corner), at(0, C.corner)]);
        clipFill(three, 'rgba(255,255,255,0.05)');

        // a wide white border all the way round: 5 in wide, its inner edge 10 in outside the court's boundary
        {
          const GAP = 10 * 0.0254, BW = 5 * 0.0254, LEN = C.length, o0 = GAP, o1 = GAP + BW, WHITE = 'rgba(255,255,255,0.96)';
          clipFill([at(-o1, -HW - o1), at(-o1, HW + o1), at(-o0, HW + o1), at(-o0, -HW - o1)], WHITE);                       // behind this baseline
          clipFill([at(LEN + o0, -HW - o1), at(LEN + o0, HW + o1), at(LEN + o1, HW + o1), at(LEN + o1, -HW - o1)], WHITE);   // behind the far baseline
          clipFill([at(-o1, -HW - o1), at(LEN + o1, -HW - o1), at(LEN + o1, -HW - o0), at(-o1, -HW - o0)], WHITE);           // along the left sideline
          clipFill([at(-o1, HW + o0), at(LEN + o1, HW + o0), at(LEN + o1, HW + o1), at(-o1, HW + o1)], WHITE);               // along the right sideline
        }
        // boundary, half-court line, centre circle
        stroke([at(0, -HW), at(0, HW)], LINE, THIN);
        stroke([at(0, -HW), at(HALF, -HW)], LINE, THIN);
        stroke([at(0, HW), at(HALF, HW)], LINE, THIN);
        stroke([at(HALF, -HW), at(HALF, HW)], LINE, THIN);
        stroke(circ(HALF, C.cc, Math.PI / 2, Math.PI * 1.5), LINE, THIN);

        // lane, free-throw line and circle (dashed half inside the lane)
        stroke([at(0, -LW), at(C.ftFromBase, -LW), at(C.ftFromBase, LW), at(0, LW)], LINE, THIN);
        stroke(circ(C.ftFromBase, C.ftR, -Math.PI / 2, Math.PI / 2), LINE, THIN);
        stroke(circ(C.ftFromBase, C.ftR, Math.PI / 2, Math.PI * 1.5), LINE, THIN, [8, 8]);
        // lane space marks (both sides, 6 in / 15 cm outward)
        const HM = 0.1524;
        C.hashes.forEach((h, i) => {
          [-1, 1].forEach((sd) => {
            if (i === 0) { // the block: a filled rectangle between the first two marks
              clipFill([at(C.hashes[0], sd * LW), at(C.hashes[1], sd * LW), at(C.hashes[1], sd * (LW + HM)), at(C.hashes[0], sd * (LW + HM))], LINE);
            } else if (i > 1) stroke([at(h, sd * LW), at(h, sd * (LW + HM))], LINE, THIN);
          });
        });
        // restricted area
        if (C.ra) stroke([at(C.rimFromBase - 0.3, -C.ra)].concat(circ(C.rimFromBase, C.ra, -Math.PI / 2, Math.PI / 2, 24)).concat([at(C.rimFromBase - 0.3, C.ra)]), LINE, THIN);
        // three-point line
        stroke(three, LINE, THIN);
      }
      if (sc.world) {
        // the building shadows fall across the court too
        if (s.shadowPath) {
          const r0 = s.rim, C = s.court, nx = Math.sin(r0.yaw), nz = Math.cos(r0.yaw), ux = Math.cos(r0.yaw), uz = -Math.sin(r0.yaw), HW = C.width / 2 + 0.5;
          const at = (fb, side) => { const f = fb - C.rimFromBase; return { x: r0.x - nx * f + ux * side, z: r0.z - nz * f + uz * side }; };
          const crn = [at(-0.5, -HW), at(C.length / 2, -HW), at(C.length / 2, HW), at(-0.5, HW)], out = [];
          for (let i = 0; i < 4; i++) { const a1 = crn[i], b1 = crn[(i + 1) % 4], NZ = CAM.z + 0.6; if (a1.z >= NZ) out.push(a1); if ((a1.z >= NZ) !== (b1.z >= NZ)) { const t = (NZ - a1.z) / (b1.z - a1.z); out.push({ x: a1.x + (b1.x - a1.x) * t, z: NZ }); } }
          if (out.length > 2) {
            ctx.save(); ctx.beginPath(); out.forEach((q, i) => { const pp = P(q.x, 0, q.z); i ? ctx.lineTo(pp.x, pp.y) : ctx.moveTo(pp.x, pp.y); }); ctx.closePath(); ctx.clip();
            ctx.fillStyle = `rgba(14,20,40,${s.shadowA.toFixed(3)})`; ctx.fill(s.shadowPath); ctx.restore();
          }
        }
        // the fans round the court, nearest last
        if (s.nearMen && s.nearMen.length) { s.nearMen.sort((a, b) => b.d - a.d); s.nearMen.forEach((it) => drawMan(it, s.manCtx)); }
      }
      // painterly finish on the ground: a pool of evening light and a fine grain
      if (sc.light) {
        const [col, lx] = sc.light;
        const lg = ctx.createRadialGradient(W * lx, yGround, 10, W * lx, yGround + H * 0.25, H * 0.75);
        lg.addColorStop(0, col); lg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lg; ctx.fillRect(0, yGround, W, H - yGround);
      }
      if (grain) { ctx.save(); ctx.globalAlpha = 0.09; ctx.fillStyle = grain; ctx.fillRect(0, yGround, W, H - yGround); ctx.restore(); }
      if (sc.active && s.skyNow) {
        // night falls on the grass and the court; the court lights keep a warm pool around the hoop
        const nk = (1 - smooth(-8, 2, s.skyNow.alt)) * (sc.world && sc.world.screens ? 0.12 : 0.55);
        if (nk > 0.01) {
          ctx.fillStyle = `rgba(6,10,24,${nk})`; ctx.fillRect(0, yGround, W, H - yGround);
          const cl = P(s.rim.x, 0, s.rim.z), pool = ctx.createRadialGradient(cl.x, cl.y + H * 0.1, 10, cl.x, cl.y + H * 0.1, H * 0.6);
          pool.addColorStop(0, `rgba(255,220,160,${nk * 0.45})`); pool.addColorStop(1, 'rgba(255,220,160,0)');
          ctx.fillStyle = pool; ctx.fillRect(0, yGround, W, H - yGround);
        }
      }
      const vg = ctx.createLinearGradient(0, H * 0.75, 0, H);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
      ctx.fillStyle = vg; ctx.fillRect(0, H * 0.75, W, H * 0.25);

      // hoop
      const { n, B, U } = boardFrame(rim);
      // shadow
      const sh = P(rim.x, 0, rim.z), shs = P(rim.x + RIM_R, 0, rim.z);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(sh.x, sh.y, Math.abs(shs.x - sh.x) * 1.6, Math.abs(shs.x - sh.x) * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      // pole
      const poleBase = { x: rim.x + n.x * 1.25, z: rim.z + n.z * 1.25 };
      const p1 = P(poleBase.x, 0, poleBase.z), p2 = P(poleBase.x, B.y - 0.2, poleBase.z), p3 = P(B.x + n.x * 0.05, B.y - 0.2, B.z + n.z * 0.05);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = Math.max(3, p1.s * 0.12); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.stroke();
      // board
      const corner = (a, b2) => P(B.x + U.x * a * BOARD_HALF_W, B.y + b2 * BOARD_HALF_H, B.z + U.z * a * BOARD_HALF_W);
      const c1 = corner(-1, 1), c2 = corner(1, 1), c3 = corner(1, -1), c4 = corner(-1, -1);
      ctx.fillStyle = 'rgba(241,245,249,0.16)'; ctx.strokeStyle = 'rgba(241,245,249,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(c3.x, c3.y); ctx.lineTo(c4.x, c4.y); ctx.closePath(); ctx.fill(); ctx.stroke();
      // shooter's square
      const sq = (a, b2) => P(B.x + U.x * a * 0.305, RIM_Y + b2 * 0.2286, B.z + U.z * a * 0.305);
      const s1 = sq(-1, 2), s2 = sq(1, 2), s3 = sq(1, 0), s4 = sq(-1, 0);
      ctx.strokeStyle = 'rgba(249,115,22,0.9)'; ctx.beginPath(); ctx.moveTo(s1.x, s1.y); ctx.lineTo(s2.x, s2.y); ctx.lineTo(s3.x, s3.y); ctx.lineTo(s4.x, s4.y); ctx.closePath(); ctx.stroke();

      const ring = (y, r) => Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return { a, ...P(rim.x + Math.cos(a) * r, y, rim.z + Math.sin(a) * r), z: rim.z + Math.sin(a) * r }; });
      const nt = s.netT;
      const snap = nt < 2 ? Math.exp(-4 * nt) : 0;
      const stretch = 1 + 0.55 * snap * Math.cos(nt * 16);
      const flare = 1 + 0.35 * snap * Math.sin(nt * 16 + 1);
      const top = ring(RIM_Y, RIM_R), bot = ring(RIM_Y - 0.42 * stretch, RIM_R * 0.55 * flare);
      const drawNet = (front) => {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
        for (let i = 0; i < 32; i += 2) {
          const isFront = Math.sin(top[i].a) < 0; if (isFront !== front) continue;
          ctx.beginPath(); ctx.moveTo(top[i].x, top[i].y); ctx.lineTo(bot[(i + 3) % 32].x, bot[(i + 3) % 32].y);
          ctx.moveTo(top[i].x, top[i].y); ctx.lineTo(bot[(i + 29) % 32].x, bot[(i + 29) % 32].y); ctx.stroke();
        }
      };
      const drawRim = (front) => {
        ctx.strokeStyle = '#ea580c'; ctx.lineWidth = Math.max(2, top[0].s * 0.03);
        ctx.beginPath(); let started = false;
        for (let i = 0; i <= 32; i++) { const isFront = Math.sin(top[i].a) < 0.05; if (isFront !== front) { started = false; continue; } if (!started) { ctx.moveTo(top[i].x, top[i].y); started = true; } else ctx.lineTo(top[i].x, top[i].y); }
        ctx.stroke();
      };
      drawNet(false); drawRim(false);
      return { drawFront: () => { drawNet(true); drawRim(true); } };
    };

    const drawFx = () => {
      const s = S.current;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // ring of light spreading from the rim
      if (s.fx && s.fx.t < 0.7) {
        const k = s.fx.t / 0.7, r = RIM_R + k * (s.fx.kind === 'swish' ? 1.1 : 0.7);
        const c = P(s.fx.x, RIM_Y, s.fx.z), e = P(s.fx.x + r, RIM_Y, s.fx.z);
        const col = s.fx.kind === 'bank' ? '103,232,249' : s.fx.kind === 'swish' ? '253,230,138' : '251,146,60';
        ctx.strokeStyle = `rgba(${col},${(1 - k) * 0.9})`; ctx.lineWidth = Math.max(1.5, 6 * (1 - k));
        const rx = Math.abs(e.x - c.x);
        ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, rx * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
        // a flash at the rim
        if (s.fx.t < 0.25) {
          const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, rx * 2.2 + 10);
          g.addColorStop(0, `rgba(${col},${0.55 * (1 - s.fx.t / 0.25)})`); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.fillRect(c.x - rx * 3 - 20, c.y - rx * 3 - 20, rx * 6 + 40, rx * 6 + 40);
        }
      }
      // sparks
      s.sparks.forEach((p) => {
        const q = P(p.x, p.y, p.z), a = 1 - p.age / p.life;
        ctx.fillStyle = p.col; ctx.globalAlpha = a;
        ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1, q.s * p.r), 0, Math.PI * 2); ctx.fill();
      });
      // embers off a hot ball
      s.embers.forEach((p) => {
        const q = P(p.x, p.y, p.z), a = 1 - p.age / p.life;
        ctx.globalAlpha = a * 0.9;
        ctx.fillStyle = p.fire ? (a > 0.5 ? '#fde047' : '#f97316') : '#fb923c';
        ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1, q.s * (p.fire ? 0.05 : 0.03) * a), 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    };

    const drawBall = () => {
      const s = S.current, b = s.ball;
      // trail
      ctx.fillStyle = 'rgba(249,115,22,0.25)';
      s.trail.forEach((p, i) => { if (i % 3) return; const q = P(p.x, p.y, p.z); ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1, q.s * 0.025), 0, Math.PI * 2); ctx.fill(); });
      const sh = P(b.x, 0, b.z);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(sh.x, sh.y, sh.s * BALL_R, sh.s * BALL_R * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      const p = P(b.x, b.y, b.z), r = p.s * BALL_R;
      if ((s.streakNow || 0) >= 3 && (s.phase === 'flight' || s.phase === 'set' || s.phase === 'charge')) {
        const fire = s.streakNow >= 5, gl = ctx.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, r * (fire ? 3 : 2.2));
        gl.addColorStop(0, fire ? 'rgba(253,224,71,0.55)' : 'rgba(251,146,60,0.4)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3, 0, Math.PI * 2); ctx.fill();
      }
      const gr = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
      gr.addColorStop(0, '#fdba74'); gr.addColorStop(1, '#c2410c');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(30,10,0,0.7)'; ctx.lineWidth = Math.max(1, r * 0.08);
      const spin = s.t * (s.phase === 'flight' ? -9 : 0);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r * Math.abs(Math.cos(spin)), r, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x - r, p.y); ctx.lineTo(p.x + r, p.y); ctx.stroke();
    };

    const drawAim = () => {
      const s = S.current;
      if (s.phase !== 'charge') return;
      const yaw = (s.aim * Math.PI) / 180;
      ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
      const a = P(RELEASE.x, 0, 1), b2 = P(RELEASE.x + Math.sin(yaw) * 9, 0, 1 + Math.cos(yaw) * 9);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b2.x, b2.y); ctx.stroke(); ctx.setLineDash([]);
    };

    const frame = (ts) => {
      const realDt = Math.max(0, Math.min(0.05, (ts - last) / 1000)); last = ts;   // a frame stamped before the loop began (it happens in a frame inside another page) is not time going backwards
      const s = S.current;
      // a beat of slow motion as a make drops through
      let dt = realDt;
      if (s.slowT > 0) { s.slowT -= realDt; dt = realDt * 0.3; }
      s.t += dt;
      s.netT += dt;
      // sparks and embers
      s.sparks.forEach((p) => { p.age += dt; p.vy -= 6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 0.985; p.vz *= 0.985; });
      s.sparks = s.sparks.filter((p) => p.age < p.life && p.y > 0);
      s.embers.forEach((p) => { p.age += dt; p.y += p.vy * dt; p.x += p.vx * dt; });
      s.embers = s.embers.filter((p) => p.age < p.life);
      if (s.fx) { s.fx.t += dt; if (s.fx.t > 1.2) s.fx = null; }
      updateRim(dt);

      if (s.phase === 'dribble') {
        s.dribT += dt;
        const T = 0.42, k = Math.min(1, s.dribT / T);
        s.ball.x = DRIBBLE.x; s.ball.z = DRIBBLE.z;
        s.ball.y = BALL_R + (1.0 - BALL_R) * Math.abs(Math.cos(k * Math.PI));
        if (k >= 0.5 && !s.bounced) { s.bounced = true; sfx('bounce'); }
        if (k >= 1) {
          s.bounced = false;
          if (s.dribbles >= 2) { s.phase = 'set'; s.setT = 0; }
        }
      } else if (s.phase === 'set' || s.phase === 'charge') {
        s.setT = (s.setT || 0) + dt;
        const k = Math.min(1, s.setT / 0.25);
        s.ball.x = DRIBBLE.x + (RELEASE.x - DRIBBLE.x) * k;
        s.ball.z = DRIBBLE.z + (RELEASE.z - DRIBBLE.z) * k;
        if (s.phase === 'charge') s.hold = now() - s.pressT;
        const rise = s.phase === 'charge' ? Math.sin(Math.PI * Math.min(1, s.hold / (2 * JUMP_T))) * 0.3 : 0;
        s.ball.y = 1.0 + (RELEASE.y - 1.0 - 0.25) * k + rise;
        if (s.phase === 'charge' && s.hold >= 2 * JUMP_T) shoot();   // landed without letting go
      } else if (s.phase === 'flight') {
        s.showBarT += dt;
        for (let i = 0; i < 6; i++) stepBall(dt / 6);
        s.trail.push({ x: s.ball.x, y: s.ball.y, z: s.ball.z }); if (s.trail.length > 120) s.trail.shift();
        if ((s.streakNow || 0) >= 3 && !s.made) {
          const fire = s.streakNow >= 5;
          for (let i = 0; i < (fire ? 4 : 2); i++) s.embers.push({ x: s.ball.x + rand(-0.06, 0.06), y: s.ball.y + rand(-0.06, 0.06), z: s.ball.z + rand(-0.06, 0.06), vx: rand(-0.2, 0.2), vy: rand(0.2, 0.8), life: rand(0.25, fire ? 0.6 : 0.4), age: 0, fire });
        }
        if (s.flightT > 3.2 || s.floorHits >= 2 || s.ball.z > s.rim.z + 4 || s.ball.z < -2) finishShot();
      } else if (s.phase === 'result') {
        s.resultT += dt;
        if (s.floorHits < 4) for (let i = 0; i < 6; i++) stepBall(dt / 6);
        if (s.resultT > 1.1) resetBall();
      }

      ctx.clearRect(0, 0, W, H);
      ctx.save();
      if (s.shake > 0.1) { ctx.translate(rand(-s.shake, s.shake), rand(-s.shake, s.shake)); s.shake *= 0.86; }
      const hoop = drawScene();
      if (LEVELS[levelRef.current].drag && Math.abs(S.current.aim) > 0.3) drawAim();
      const behind = S.current.ball.z > S.current.rim.z;
      if (behind) { drawBall(); hoop.drawFront(); } else { hoop.drawFront(); drawBall(); }
      drawFx();
      ctx.restore();

      // the release bar: a cursor rides the jump; the green window is the top
      {
        const st = S.current, L = LEVELS[levelRef.current];
        const show = st.phase === 'set' || st.phase === 'charge' || (st.phase === 'flight' && st.showBarT < 1.2) || (st.phase === 'result' && st.resultT < 0.4);
        if (show) {
          const bw = Math.min(W * 0.7, 340), bh = 14, bx = (W - bw) / 2, by = H - 78;
          const band = st.phase === 'charge' || st.phase === 'set' ? L.band * (st.phase === 'charge' ? (st.rhythm ? 1.15 : 0.7) : 1) : st.band;
          ctx.fillStyle = 'rgba(2,6,23,0.7)'; ctx.beginPath(); ctx.roundRect(bx - 6, by - 6, bw + 12, bh + 12, 10); ctx.fill();
          const tg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
          tg.addColorStop(0, '#475569'); tg.addColorStop(0.5, '#94a3b8'); tg.addColorStop(1, '#475569');
          ctx.fillStyle = tg; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 7); ctx.fill();
          const g0 = bx + bw * (0.5 - band / 2), g1 = bx + bw * (0.5 + band / 2);
          ctx.fillStyle = '#22c55e'; ctx.fillRect(g0, by, g1 - g0, bh);
          ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(bx + bw / 2 - 1, by - 3, 2, bh + 6);
          let c = null;
          if (st.phase === 'charge') c = Math.min(1, st.hold / (2 * JUMP_T));
          else if (st.phase === 'flight' || st.phase === 'result') c = (st.e + 1) / 2;
          if (c !== null) {
            const cx2 = bx + bw * c;
            ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(cx2, by - 4); ctx.lineTo(cx2 - 7, by - 13); ctx.lineTo(cx2 + 7, by - 13); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillRect(cx2 - 1.5, by - 2, 3, bh + 4);
          }
          ctx.fillStyle = 'rgba(226,232,240,0.75)'; ctx.font = '700 9px ui-sans-serif,system-ui'; ctx.textAlign = 'center';
          ctx.fillText('JUMP', bx + 16, by + bh + 14); ctx.fillText('TOP', bx + bw / 2, by + bh + 14); ctx.fillText('LAND', bx + bw - 16, by + bh + 14); ctx.textAlign = 'left';
        }
      }

      hudT += dt;
      if (hudT > 0.08) {
        hudT = 0;
        const d = Math.hypot(s.rim.x - RELEASE.x, s.rim.z - RELEASE.z);
        const prompt =
          s.phase === 'ready' ? 'Tap to dribble · 2 bounces' :
          s.phase === 'dribble' ? (s.dribbles < 2 ? 'One more bounce…' : 'Gather…') :
          s.phase === 'set' ? (LEVELS[levelRef.current].drag ? 'Hold to jump · drag to adjust · let go in the green' : 'Hold to jump · let go in the green') :
          s.phase === 'charge' ? '' : '';
        const scn = SCENES[sceneRef.current];
        const portLabel = scn.ports ? scn.ports[portIndex() % scn.ports.length].label : (scn.place || null);
        if (scn.active && s.skyNow) setSkyInfo({ time: s.skyNow.when.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }), alt: Math.round(s.skyNow.alt) });
        setHud({ portLabel, isPort: !!scn.ports, prompt, dist: Math.round(d * M_TO_FT), angle: Math.round((s.rim.yaw * 180) / Math.PI), power: s.phase === 'charge' ? Math.min(1, s.hold / 1.05) : 0, phase: s.phase, dribbles: s.dribbles, aim: s.aim });
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [active]);

  // announce each new port for a few seconds, then keep it quietly in the distance card
  const [portShown, setPortShown] = useState(null);
  useEffect(() => {
    if (!hud.portLabel) return;
    setPortShown(hud.portLabel);
    const id = setTimeout(() => setPortShown(null), 3500);
    return () => clearTimeout(id);
  }, [hud.portLabel]);
  useEffect(() => { if (!flash) return; const id = setTimeout(() => setFlash(null), 1400); return () => clearTimeout(id); }, [flash]);

  const pct = stats.att ? Math.round((stats.makes / stats.att) * 100) : 0;

  return (
    <div className="p-3 md:p-8 max-w-3xl mx-auto space-y-3 animate-in fade-in duration-500">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black italic text-white flex items-center gap-2"><Target className="text-orange-500" /> SHOOTING BOOTH</h2>
          <p className="text-slate-400 text-xs mt-1">Two dribbles, rise, release. Start close, step back as you make them.</p>
        </div>
        <button onClick={() => setMuted(m => !m)} className="p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white" aria-label={muted ? 'Sound on' : 'Sound off'}>
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </div>

      <div className="flex bg-slate-900 border border-slate-800 rounded-xl p-1">
        {Object.entries(MODES).map(([k, m]) => (
          <button key={k} onClick={() => setMode(k)} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${mode === k ? 'bg-orange-500 text-white shadow-[0_0_12px_rgba(249,115,22,0.4)]' : 'text-slate-400 hover:text-slate-200'}`}>
            {m.label}<span className="hidden sm:inline font-normal opacity-80"> · {m.note}</span>
          </button>
        ))}
      </div>

      {mode === 'still' && (() => {
        const ladder = LADDER(COURTS[court]);
        return (
          <div className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2">
            <div className="flex items-center gap-2">
              <button onClick={() => goSpot(spot - 1)} disabled={spot === 0} className="w-8 h-8 rounded-lg bg-slate-800 text-white font-black disabled:opacity-30" aria-label="Move in">‹</button>
              <div className="flex-1 flex items-center justify-center gap-2 min-w-0">
                <span className="text-[10px] text-slate-500 font-bold tracking-widest">SPOT {spot + 1}/{ladder.length}</span>
                <span className="text-white font-black">{ladder[spot].label}</span>
                <span className={`flex gap-1 ml-1 ${drill === 'world' ? 'hidden' : ''}`} title={`${STEP_BACK} in a row to step back`}>
                  {Array.from({ length: STEP_BACK }, (_, i) => <span key={i} className={`w-2 h-2 rounded-full ${inRow > i ? 'bg-green-400' : 'bg-slate-700'}`} />)}
                </span>
              </div>
              <button onClick={() => goSpot(spot + 1)} disabled={spot === ladder.length - 1} className="w-8 h-8 rounded-lg bg-slate-800 text-white font-black disabled:opacity-30" aria-label="Move back">›</button>
            </div>
            <div className="flex gap-1 mt-1.5 px-1">
              {ladder.map((l, i) => <span key={i} className={`flex-1 h-1 rounded-full ${i < spot ? 'bg-green-500' : i === spot ? 'bg-orange-500' : 'bg-slate-800'}`} />)}
            </div>
            <div className="flex items-center gap-3 mt-2">
              {/* mini half court: tap a spot to stand there */}
              <svg viewBox="-60 -8 120 62" className="w-36 h-[74px] shrink-0" aria-label="Choose where to stand">
                <rect x="-58" y="-6" width="116" height="58" rx="4" fill="#0f172a" stroke="#334155" />
                <line x1="-58" y1="0" x2="58" y2="0" stroke="#64748b" />
                <rect x="-10" y="0" width="20" height="24" fill="rgba(194,65,12,0.35)" stroke="#64748b" />
                <path d="M -36 0 L -36 9 A 38 38 0 0 0 36 9 L 36 0" fill="none" stroke="#64748b" />
                <circle cx="0" cy="5" r="2.2" fill="none" stroke="#f97316" />
                {ANGLES.map((a, i) => {
                  const d = Math.min(46, 16 + spot * 4.2);
                  const th = (a.deg * Math.PI) / 180;
                  const cx = Math.sin(th) * d, cy = 5 + Math.cos(th) * d * 0.95;
                  return (
                    <g key={a.key} onClick={() => goAngle(i)} className="cursor-pointer">
                      <circle cx={cx} cy={Math.min(48, cy)} r="7" fill="transparent" />
                      <circle cx={cx} cy={Math.min(48, cy)} r={i === angle ? 4.2 : 3} fill={i === angle ? '#f97316' : '#e2e8f0'} stroke="#0f172a" strokeWidth="1" />
                    </g>
                  );
                })}
              </svg>
              <div className="flex-1 min-w-0">
                <p className="text-white font-bold text-sm leading-tight">{ANGLES[angle].label}</p>
                <p className="text-[11px] text-slate-400">{Math.round(spotDist(COURTS[court], spot, angle) * M_TO_FT)} ft · tap a dot to move</p>
                <div className="flex bg-slate-800 rounded-lg p-0.5 mt-1.5 text-[11px] font-bold">
                  <button onClick={() => setDrill('ladder')} className={`flex-1 py-1 rounded-md ${drill === 'ladder' ? 'bg-slate-100 text-slate-900' : 'text-slate-400'}`}>Ladder</button>
                  <button onClick={() => { setDrill('world'); goAngle(0); }} className={`flex-1 py-1 rounded-md ${drill === 'world' ? 'bg-slate-100 text-slate-900' : 'text-slate-400'}`}>Around the World</button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <div className="grid grid-cols-3 gap-2">
        <label className="block">
          <span className="block text-[9px] text-slate-500 font-bold tracking-widest mb-1">LEVEL</span>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full bg-slate-900 border border-slate-800 text-white text-xs font-bold rounded-lg px-2 py-2 focus:outline-none focus:border-orange-500">
            {Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l.label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="block text-[9px] text-slate-500 font-bold tracking-widest mb-1">COURT</span>
          <select value={court} onChange={(e) => setCourt(e.target.value)} className="w-full bg-slate-900 border border-slate-800 text-white text-xs font-bold rounded-lg px-2 py-2 focus:outline-none focus:border-orange-500">
            {Object.entries(COURTS).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="block text-[9px] text-slate-500 font-bold tracking-widest mb-1">SCENE</span>
          <select value={scene} onChange={(e) => setScene(e.target.value)} className="w-full bg-slate-900 border border-slate-800 text-white text-xs font-bold rounded-lg px-2 py-2 focus:outline-none focus:border-orange-500">
            {Object.entries(SCENES).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
          </select>
        </label>
      </div>

      {SCENES[scene].active && (
        <div className="flex items-center gap-2 text-xs -mt-1">
          <span className="text-[9px] text-slate-500 font-bold tracking-widest">SKY</span>
          <div className="flex bg-slate-900 border border-slate-800 rounded-lg p-0.5 font-bold">
            <button onClick={() => setSkyMode('live')} className={`px-3 py-1 rounded-md ${skyMode === 'live' ? 'bg-sky-500 text-white' : 'text-slate-400'}`}>☀ Live</button>
            <button onClick={() => setSkyMode('lapse')} className={`px-3 py-1 rounded-md ${skyMode === 'lapse' ? 'bg-sky-500 text-white' : 'text-slate-400'}`}>⏩ Time-lapse</button>
          </div>
          {SCENES[scene].heli && <button onClick={() => { audioRef.current.unlock(); S.current.heli = { t0: performance.now() }; }} className="px-3 py-1 rounded-lg font-bold bg-slate-900 border border-slate-800 text-slate-200 hover:border-emerald-500">🚁 Marine One</button>}
          {skyInfo && <span className="text-slate-400 font-mono">{SCENES[scene].world && SCENES[scene].world.screens ? 'New York' : 'Washington'} {skyInfo.time} · sun {skyInfo.alt > 0 ? `${skyInfo.alt}° up` : 'down'}</span>}
        </div>
      )}

      <div ref={wrapRef} className="relative rounded-2xl overflow-hidden border border-slate-800 shadow-2xl select-none touch-none bg-slate-950">
        <canvas
          ref={canvasRef}
          className="block w-full cursor-pointer"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        />

        <div className="absolute top-3 left-3 bg-slate-950/70 backdrop-blur rounded-xl px-3 py-2 border border-slate-700/60 pointer-events-none">
          <p className="text-[10px] text-slate-400 font-bold tracking-widest">DISTANCE</p>
          <p className="text-xl font-black text-white font-mono leading-none mt-0.5">{hud.dist}<span className="text-xs text-slate-400"> ft</span></p>
          {hud.portLabel && <p className="text-[10px] text-sky-300 font-bold mt-1 max-w-[150px] truncate">{hud.isPort ? '⚓' : '🏛'} {hud.portLabel}</p>}
          <p className="text-[10px] text-slate-500 font-mono mt-1">rim turned {Math.abs(hud.angle)}° {hud.angle > 2 ? 'right' : hud.angle < -2 ? 'left' : ''}</p>
        </div>

        <div className="absolute top-3 right-3 bg-slate-950/70 backdrop-blur rounded-xl px-3 py-2 border border-slate-700/60 text-right pointer-events-none">
          <p className="text-[10px] text-slate-400 font-bold tracking-widest">MAKES</p>
          <p className="text-xl font-black text-white font-mono leading-none mt-0.5">{stats.makes}<span className="text-slate-500">/{stats.att}</span></p>
          <p className="text-[10px] text-orange-400 font-mono mt-1">{pct}% · streak {stats.streak}</p>
        </div>


        {(hud.phase === 'ready' || hud.phase === 'dribble') && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-16 flex gap-2 pointer-events-none">
            {[0, 1].map(i => <span key={i} className={`w-3 h-3 rounded-full border-2 ${hud.dribbles > i ? 'bg-orange-500 border-orange-500' : 'border-slate-400'}`} />)}
          </div>
        )}

        {hud.prompt && (
          <div className="absolute left-0 right-0 bottom-4 text-center pointer-events-none">
            <span className="inline-block bg-slate-950/75 backdrop-blur text-white text-sm font-bold px-4 py-2 rounded-full border border-slate-700/60">{hud.prompt}</span>
          </div>
        )}

        {hud.portLabel && portShown === hud.portLabel && (
          <div className="absolute left-1/2 -translate-x-1/2 top-[74px] pointer-events-none">
            <span className="whitespace-nowrap bg-white/85 text-slate-900 text-[10px] font-black tracking-widest px-3 py-1 rounded-full shadow">{hud.isPort ? '⚓ PORT OF CALL · ' : '🏛 '}{hud.portLabel.toUpperCase()}</span>
          </div>
        )}

        {flash && (
          <div key={flash.id} className="absolute inset-x-0 top-1/3 text-center pointer-events-none animate-in zoom-in-75 fade-in duration-200">
            <p className={`text-5xl font-black italic drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] ${flash.good ? 'text-green-400' : 'text-orange-400'}`}>{flash.big}</p>
            <p className="text-white font-bold mt-1 drop-shadow">{flash.small} · {flash.ft} ft</p>
          </div>
        )}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4">
        <div className="flex gap-1.5 flex-wrap">
          {stats.last.length === 0 && <span className="text-xs text-slate-500">Your last 12 shots show here.</span>}
          {stats.last.map((s, i) => (
            <span key={i} title={`${s.ft} ft`} className={`w-7 h-7 rounded-full text-[9px] font-black flex items-center justify-center ${s.made ? 'bg-green-500/20 text-green-400 border border-green-500/40' : 'bg-slate-800 text-slate-500 border border-slate-700'}`}>{s.ft}</span>
          ))}
        </div>
        <div className="text-right shrink-0">
          <p className="text-[10px] text-slate-500 font-bold tracking-widest">BEST STREAK</p>
          <p className="text-lg font-black text-orange-500 font-mono">{stats.best}</p>
        </div>
        <button onClick={() => setStats({ makes: 0, att: 0, streak: 0, best: 0, last: [] })} className="p-2 rounded-lg text-slate-500 hover:text-white hover:bg-slate-800" aria-label="Reset stats"><RotateCcw size={16} /></button>
      </div>

      {SCENES[scene].world && (
        <details className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-xs text-slate-400">
          <summary className="cursor-pointer font-bold text-slate-200">🏛 How this place was built · sources</summary>
          <p className="mt-2 leading-relaxed">{SCENES[scene].world.notes}</p>
          <ul className="mt-2 space-y-1">
            {SCENES[scene].world.sources.map(([t, u]) => <li key={u}><a href={u} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline">{t}</a></li>)}
          </ul>
        </details>
      )}

      <p className="text-xs text-slate-500 leading-relaxed">
        Dribble twice in an even rhythm and go straight up: a smooth rhythm widens the green window, a hitch shrinks it. Let go at the top of your jump. Early floats high and short, late goes flat and long. A turned rim brings the glass into play.
      </p>
    </div>
  );
}
