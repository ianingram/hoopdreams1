// THE NATIONAL MALL — a register for the Shooting Booth, built the Halo-Deck way.
// Every piece is placed by its real latitude/longitude and built to published measurements.
// Places are metres EAST and NORTH of the hoop, which stands on the central grass panel of the Mall
// at 38.88979 N, 77.0301 W (between 14th and 12th Streets, 30 m north of the axis, about 450 m east of
// the Washington Monument), the backboard toward the Monument. Down the axis the backboard would hide
// the obelisk, so the court sits north of it, near the north elm panel: the Monument rises beside the glass
// and the gravel walk runs off under the elms on the right.
//
// What is MEASURED (sources below): the Washington Monument's height (555 ft 5 1/8 in), its base
// (55 ft 1.5 in square) and shaft top (just under 40 ft square at 500 ft), the 55 ft pyramidion;
// the Lincoln Memorial's colonnade (188 ft 4 in by 118 ft 6 in), its 99 ft height above grade, its
// 257 by 187 ft retaining wall 14 ft high, its 36 Doric columns 44 ft tall; the Capitol's 751 ft 4 in
// length, 350 ft depth and 288 ft to the top of the Statue of Freedom; the Natural History Museum's
// 561 ft frontage, 365 ft depth, 82 ft height and 75 ft dome rising to 165 ft; the Castle's towers
// (145 ft north tower, 117 ft campanile 17 ft square, 91 ft south tower 37 ft square); the Reflecting
// Pool (2,029 by 167 ft); the Mall's four rows of American elms a side, about six hundred trees, with
// a 300 ft vista between the inner rows.
//
// What is NOT measured (schematic): the Capitol's wing and roof heights and the drum/dome split under
// the 288 ft total; the Castle's overall length and main-block height; the spacing between the outer
// elm rows and between trees in a row (set so the count comes out near six hundred); the elms' size
// (a mature American elm, about 22 m); the museums' cornice details. Buildings are simple solids, not
// facades: columns are drawn as bands, windows are not drawn.

const LAT0 = 38.88979, LON0 = -77.0301;   // 30 m north of the Mall axis (38.88952 here, between the Monument and the Capitol), about 450 m east of the Monument
const M_LAT = 110574, M_LON = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const at = (lat, lon) => ({ e: (lon - LON0) * M_LON, n: (lat - LAT0) * M_LAT });
const ft = (f) => f * 0.3048;

const MARBLE = '#ece6d8', WHITE = '#f1eee6', SANDSTONE = '#9b4a3a', GRANITE = '#d9d3c7', ROOF = '#7c8a8f', DOME = '#f3f1ec';

// Solids: box {e,n,w (east-west), d (north-south), y0, h, col}
//         frustum {e,n, b (base side), t (top side), y0, h, col}
//         pyramid {e,n, b, y0, h, col}
//         dome {e,n, r, y0, h, col}  (a half-ellipsoid)
//         cyl {e,n, r, y0, h, col}
//         bands: column stripes drawn on a box's faces {n: count, col}
const P = {};

// The Washington Monument (38.88944 N, 77.03528 W)
P.monument = { ...at(38.88944, -77.03528), name: 'The Washington Monument', parts: (o) => [
  { k: 'frustum', e: o.e, n: o.n, b: ft(55.125), t: ft(39.8), y0: 0, h: ft(500), col: MARBLE },
  { k: 'pyramid', e: o.e, n: o.n, b: ft(39.8), y0: ft(500), h: ft(55.43), col: MARBLE },
] };

// The Lincoln Memorial (38.889278 N, 77.050139 W). Long axis north-south.
P.lincoln = { ...at(38.889278, -77.050139), name: 'The Lincoln Memorial', parts: (o) => [
  { k: 'box', e: o.e, n: o.n, w: ft(187), d: ft(257), y0: 0, h: ft(14), col: GRANITE },
  { k: 'box', e: o.e, n: o.n, w: ft(118.5), d: ft(188.33), y0: ft(14), h: ft(44 + 12), col: MARBLE, bands: { n: 12, col: 'rgba(60,55,50,0.45)', top: ft(14 + 44) } },
  { k: 'box', e: o.e, n: o.n, w: ft(96), d: ft(166), y0: ft(70), h: ft(29), col: MARBLE },
] };

// The Reflecting Pool, centred between the Memorial and 17th Street, 2,029 by 167 ft
P.pool = { ...at(38.88935, -77.04435), name: 'The Reflecting Pool', flat: { w: ft(2029), d: ft(167), col: '#8fb3c9' } };

// The United States Capitol (38.88986 N, 77.00905 W). Long axis north-south.
P.capitol = { ...at(38.88986, -77.00905), name: 'The United States Capitol', parts: (o) => [
  { k: 'box', e: o.e, n: o.n, w: ft(240), d: ft(751.33), y0: 0, h: ft(70), col: WHITE },          // schematic wing height
  { k: 'box', e: o.e - ft(25), n: o.n, w: ft(350) - ft(50), d: ft(300), y0: 0, h: ft(80), col: WHITE }, // central block, schematic
  { k: 'cyl', e: o.e, n: o.n, r: ft(135) / 2, y0: ft(80), h: ft(98), col: DOME, bands: { n: 36, col: 'rgba(80,80,80,0.35)' } }, // the peristyle drum (schematic split)
  { k: 'dome', e: o.e, n: o.n, r: ft(110) / 2, y0: ft(178), h: ft(70), col: DOME },
  { k: 'cyl', e: o.e, n: o.n, r: ft(12), y0: ft(248), h: ft(20), col: DOME },                     // the tholos
  { k: 'cyl', e: o.e, n: o.n, r: ft(3), y0: ft(268), h: ft(20), col: '#5b4b3a' },                 // Freedom, 19 ft 6 in, on her pedestal
] };

// The National Museum of Natural History (38.8913 N, 77.0261 W)
P.nmnh = { ...at(38.8913, -77.0261), name: 'National Museum of Natural History', parts: (o) => [
  { k: 'box', e: o.e, n: o.n, w: ft(561), d: ft(365), y0: 0, h: ft(82), col: GRANITE },
  { k: 'box', e: o.e, n: o.n - ft(182) - ft(20), w: ft(110), d: ft(40), y0: 0, h: ft(70), col: GRANITE, bands: { n: 8, col: 'rgba(60,55,50,0.4)', top: ft(58) } }, // the portico, schematic
  { k: 'cyl', e: o.e, n: o.n - ft(60), r: ft(75) / 2 + 3, y0: ft(82), h: ft(30), col: GRANITE },
  { k: 'dome', e: o.e, n: o.n - ft(60), r: ft(75) / 2 + 3, y0: ft(112), h: ft(53), col: '#8f9a92' },
] };

// The Smithsonian Institution Building, the Castle (38.8887472 N, 77.0259972 W)
P.castle = { ...at(38.8887472, -77.0259972), name: 'The Smithsonian Castle', parts: (o) => [
  { k: 'box', e: o.e, n: o.n, w: ft(447), d: ft(80), y0: 0, h: ft(58), col: SANDSTONE },                      // schematic length and height
  { k: 'box', e: o.e + ft(10), n: o.n + ft(40) + ft(6), w: ft(30), d: ft(28), y0: 0, h: ft(145), col: SANDSTONE }, // the north towers, the taller 145 ft
  { k: 'pyramid', e: o.e + ft(10), n: o.n + ft(46), b: ft(30), y0: ft(145), h: ft(18), col: '#6d3428' },
  { k: 'box', e: o.e + ft(150), n: o.n + ft(30), w: ft(17), d: ft(17), y0: 0, h: ft(117), col: SANDSTONE },     // the campanile, 17 ft square, 117 ft
  { k: 'pyramid', e: o.e + ft(150), n: o.n + ft(30), b: ft(17), y0: ft(117), h: ft(14), col: '#6d3428' },
  { k: 'box', e: o.e, n: o.n - ft(40) - ft(18), w: ft(37), d: ft(37), y0: 0, h: ft(91), col: SANDSTONE },       // the south tower, 37 ft square, 91 ft
  { k: 'box', e: o.e - ft(200), n: o.n, w: ft(40), d: ft(70), y0: 0, h: ft(74), col: SANDSTONE },               // west tower, schematic
] };

// The elms: four rows a side; the inner rows 150 ft either side of the centre line (the 300 ft vista).
// Outer-row spacing and tree spacing are schematic. They run from 14th Street (77.0323 W) to 3rd Street (77.0137 W).
const ELMS = [];
{
  const w0 = at(LAT0, -77.0323).e, w1 = at(LAT0, -77.0137).e, axis = at(38.88952, LON0).n;
  const rows = [ft(150), ft(150) + 8, ft(150) + 24, ft(150) + 32];   // two rows either side of the gravel walk
  rows.forEach((r, ri) => [-1, 1].forEach((sd) => {
    for (let e = w0 + (ri % 2) * 10; e <= w1; e += 21) {
      // gaps where the cross streets run through
      const gap = [-77.0285, -77.0242, -77.0218, -77.0196, -77.0163].some((lon) => Math.abs(e - at(LAT0, lon).e) < 9);
      if (!gap) ELMS.push({ e, n: axis + sd * r, h: 20 + ((e * 13 + r * 7) % 5), r: 8 + ((e * 7) % 3), seed: Math.abs(Math.sin(e * 12.9898 + r * 78.233)) });
    }
  }));
}

// A second court for the Capitol view: on the lawn near 4th Street, 30 m south of the axis (by the south elm panel), about 730 m from the Capitol.
export const MALL_EAST_SPOT = at(38.88925, -77.0175);
export const MALL = {
  origin: { lat: LAT0, lon: LON0 },
  places: [P.pool, P.lincoln, P.monument, P.castle, P.nmnh, P.capitol],
  elms: ELMS,
  // The walks, from the NPS Cultural Landscape Inventory: the two former inner Mall drives are now gravel walks running
  // under the elms (here between the second and third rows); Madison and Jefferson Drives, 40 ft wide, bound the Mall,
  // with sidewalks paved half in gravel and half in exposed-aggregate concrete. Widths of the walks are schematic.
  walks: (() => {
    const ax = at(38.88952, LON0).n, out = [];
    for (const sd of [-1, 1]) {
      out.push({ n: ax + sd * (ft(150) + 16), w: 10, col: 'rgba(222,205,166,0.97)' });            // the gravel walk under the elms
      out.push({ n: ax + sd * (ft(150) + 38), w: 2.6, col: 'rgba(206,190,156,0.92)' });           // the drive's sidewalk: gravel half
      out.push({ n: ax + sd * (ft(150) + 40.6), w: 2.6, col: 'rgba(196,192,183,0.95)' });         // and concrete half
      out.push({ n: ax + sd * (ft(150) + 41.9 + ft(20)), w: ft(40), col: 'rgba(72,76,82,0.96)' }); // Madison / Jefferson Drive
    }
    return out;
  })(),
  // benches line the walks, both sides, every 35 m (spacing schematic)
  benches: (() => {
    const ax = at(38.88952, LON0).n, w0 = at(LAT0, -77.0323).e, w1 = at(LAT0, -77.0137).e, out = [];
    for (const sd of [-1, 1]) for (const edge of [-1, 1]) for (let e = w0 + 12; e < w1; e += 35)
      out.push({ e, n: ax + sd * (ft(150) + 16) + edge * 5.6 });
    return out;
  })(),
  // painted American elms (Gemini, keyed from magenta), used as sprites at each tree's true place and height
  elmSprites: [0, 1, 2, 3].map((i) => `booth/mall/elm-${i}.webp`),
  sun: { az: 235, el: 38 },   // a summer afternoon, the sun in the south-west
  sources: [
    ['Washington Monument — NPS FAQ (555 ft 5 1/8 in, 55 ft at the base)', 'https://home.nps.gov/wamo/faqs.htm'],
    ['Washington Monument — NOAA National Geodetic Survey, 2013–14', 'https://geodesy.noaa.gov/surveys/ngs/wm2013/'],
    ['Washington Monument — ASCE landmark (pyramidion at 500 ft, shaft top just under 40 ft)', 'https://www.asce.org/about-civil-engineering/history-and-heritage/historic-landmarks/washington-monument'],
    ['Lincoln Memorial — NPS building statistics', 'https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm'],
    ['Lincoln Memorial — NPS features (36 columns, 44 ft)', 'https://home.nps.gov/linc/learn/historyculture/memorial-features.htm'],
    ['U.S. Capitol — Architect of the Capitol (751 ft 4 in, 350 ft, 288 ft)', 'https://www.aoc.gov/capitol-buildings/about-us-capitol-building'],
    ['Capitol Dome — AOC, by the numbers', 'https://aoc.gov/dome/by-the-numbers'],
    ['Natural History Museum — DC History Matters (561 by 365 ft, 82 ft)', 'https://dchistorymatters.org/introduction.php%3Fmod=142.html'],
    ['Natural History Museum — SAH Archipedia (dome 75 ft, 165 ft)', 'https://sah-archipedia.org/node/10034'],
    ['Smithsonian Castle — Wikipedia / NRHP (towers)', 'https://en.wikipedia.org/wiki/Smithsonian_Institution_Building'],
    ['Reflecting Pool — Ben’s Guide, GPO (2,029 by 167 ft)', 'https://bensguide.gpo.gov/j-lincoln-memorial'],
    ['The Mall’s elms — NPS (four rows each side, ~600 trees)', 'https://nps.gov/articles/600213.htm'],
    ['The Mall’s widths — Wikipedia (300 ft vista between inner elm rows)', 'https://en.wikipedia.org/wiki/National_Mall'],
    ['Marine One — VH-92A, U.S. Navy fact file', 'https://www.navy.mil/Resources/Fact-Files/Display-FactFiles/Article/2809749/vh-92a'],
    ['Marine One — Sikorsky VH-92 (S-92: rotor 56 ft 4 in, height 15 ft 5 in)', 'https://en.wikipedia.org/wiki/Sikorsky_VH-92'],
  ],
  notes: 'Placed by real latitude and longitude and built to published measurements. Columns are drawn as bands and windows are left out. Marine One is the VH-92A at its published rotor size and height; her fuselage shapes are schematic. The Capitol’s wing and roof heights, the Castle’s length, and the spacing of the outer elm rows are schematic.',
};
