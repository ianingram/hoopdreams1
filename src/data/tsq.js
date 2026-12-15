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
// materials and colours; road widths (by street class); the signs — every face that looks onto the square
// between 42nd and 47th carries a screen at a schematic size, and One Times Square is wrapped in them, as it
// is. The screens show Hoop Dreams, not anyone's advertising.
import DATA from './tsq.json';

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
  notes: 'Every building is its OpenStreetMap footprint at its true place, extruded to its recorded height (mostly New York City building data). Buildings without a height are estimated from their floors. Facade colours, road widths and the screens are schematic, and the screens show Hoop Dreams rather than real advertising.',
};

// the two hoops of the court, 12.7 m either side of centre along the Manhattan grid
const AZ = 29 * Math.PI / 180, R = 12.7;
export const TSQ_NORTH = { e: Math.sin(AZ) * R, n: Math.cos(AZ) * R };
export const TSQ_SOUTH = { e: -Math.sin(AZ) * R, n: -Math.cos(AZ) * R };
