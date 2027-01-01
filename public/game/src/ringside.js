/* ==== ringside (31 Dec 2026, Ian: "around the ring itself we need seating and some small urns with fountain grass")
   Round the slab's edge, in the four gaps between the cages where the floodlight masts stand (and the fifth gap on the
   near side), curved teak benches face the ring, two to a gap, and small stone urns of fountain grass stand at their ends.
   The ring is the same in every venue, so this goes with it everywhere. The fountain grass is drawn here: arching blades,
   dark green at the crown paling to straw at the tips, with a few soft plumes nodding out of it. */
import * as THREE from 'three';

const RAD = Math.PI / 180;
export const SEAT_R = 20.4;                                           // the benches' arc, 2 m off the slab
const GAPS = [54.5, 126, -162, -89.5, -17];                             // between the cages (degrees, x = cos, z = sin)
const MASTS = [54, -18, -162, 126];

function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

/* one clump of fountain grass, about a metre across, its foot at the origin */
export function fountainGrass() {
  const r = rng(29), pos = [], col = [], idx = [];
  const base = new THREE.Color(0x2f4a22), mid = new THREE.Color(0x5f7d3c), tip = new THREE.Color(0xbfb68a);
  const blade = (az, el0, len, w, c0, c1, plume) => {
    const seg = plume ? 7 : 6, v0 = pos.length / 3; let x = 0, y = 0, z = 0, el = el0;
    const dx = Math.cos(az), dz = Math.sin(az), sx = -dz, sz = dx;
    for (let i = 0; i <= seg; i++) { const t = i / seg, ww = plume ? w * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) : w * (1 - t * 0.9);
      pos.push(x + sx * ww, y, z + sz * ww, x - sx * ww, y, z - sz * ww);
      const c = c0.clone().lerp(c1, Math.pow(t, plume ? 0.5 : 1.3)); col.push(c.r, c.g, c.b, c.r * 0.9, c.g * 0.9, c.b * 0.9);
      const step = len / seg; x += dx * Math.cos(el) * step; z += dz * Math.cos(el) * step; y += Math.sin(el) * step; el -= (plume ? 0.2 : 0.34) * (0.6 + t);   // arching over under its own weight
      if (i < seg) { const a = v0 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } };
  for (let i = 0; i < 170; i++) blade(r() * Math.PI * 2, (58 + r() * 26) * RAD, 0.7 + r() * 0.45, 0.008 + r() * 0.006, base, r() < 0.75 ? mid : tip);
  const pl = new THREE.Color(0xb39483), plTip = new THREE.Color(0xeadfce);
  for (let i = 0; i < 24; i++) blade(r() * Math.PI * 2, (62 + r() * 20) * RAD, 0.95 + r() * 0.35, 0.045 + r() * 0.02, pl, plTip, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* a curved bench on the arc: teak slats on two dark steel frames, with a back on the ring's far side so the seat faces in */
function benchParts(a0, a1) {
  const out = { slat: [], steel: [] }, R = SEAT_R;
  for (let k = 0; k < 5; k++) {   // the seat: five slats round the arc, then three in the back
    const rr = R - 0.2 + k * 0.1; out.slat.push({ kind: 'arc', r: rr, y: 0.45, a0, a1, w: 0.075, h: 0.035 }); }
  for (let k = 0; k < 3; k++) out.slat.push({ kind: 'arc', r: R + 0.28, y: 0.62 + k * 0.14, a0, a1, w: 0.03, h: 0.09 });
  for (const t of [0.12, 0.5, 0.88]) { const a = a0 + (a1 - a0) * t; out.steel.push({ a }); }
  return out;
}

/* a thick arc piece: r0..r1 across, y0..y1 up, between angles lo..hi */
function arcBox(r0, r1, y0, y1, lo, hi, N = 24) {
  const sh = new THREE.Shape();
  for (let i = 0; i <= N; i++) { const a = lo + (hi - lo) * i / N; (i ? sh.lineTo : sh.moveTo).call(sh, Math.cos(a) * r1, Math.sin(a) * r1); }
  for (let i = N; i >= 0; i--) { const a = lo + (hi - lo) * i / N; sh.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: true, bevelThickness: Math.min(0.03, (y1 - y0) / 3), bevelSize: 0.025, bevelSegments: 2, curveSegments: 1 });
  g.rotateX(Math.PI / 2); g.translate(0, y1, 0); return g;
}

export function makeRingside(scene, urnReady) {
  const group = new THREE.Group(); group.name = 'ringside'; scene.add(group);
  const park = new THREE.Group(), lux = new THREE.Group(); group.add(park, lux);
  /* the luxury seat (the ship, the city, the mall): a curved banquette on a teak plinth, deep white cushions, a back
     cushion against a low teak back, and cushions in navy and coral thrown along it */
  const fabric = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.95 }), plinth = new THREE.MeshStandardMaterial({ color: 0x7a4f2c, roughness: 0.5 });
  const pillowM = [new THREE.MeshStandardMaterial({ color: 0x1f3557, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0xe0775a, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0xd8c9a8, roughness: 0.9 })];
  const luxSeat = (lo, hi) => { const R = SEAT_R;
    lux.add(new THREE.Mesh(arcBox(R - 0.45, R + 0.45, 0.04, 0.3, lo, hi), plinth));
    const seat = new THREE.Mesh(arcBox(R - 0.42, R + 0.3, 0.3, 0.46, lo + 0.002, hi - 0.002), fabric); seat.castShadow = true; lux.add(seat);
    lux.add(new THREE.Mesh(arcBox(R + 0.32, R + 0.45, 0.3, 0.88, lo, hi), plinth));
    const back = new THREE.Mesh(arcBox(R + 0.14, R + 0.32, 0.46, 0.82, lo + 0.002, hi - 0.002), fabric); back.castShadow = true; lux.add(back);
    const n = 4; for (let i = 0; i < n; i++) { const a = lo + (hi - lo) * (i + 0.5) / n, c = Math.cos(a), s = Math.sin(a);
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.13, 3, 3, 1), pillowM[(i + Math.round(lo * 10)) % 3]);
      const pg = p.geometry, pp = pg.attributes.position; for (let k = 0; k < pp.count; k++) { const x = pp.getX(k), y = pp.getY(k); pp.setZ(k, pp.getZ(k) * (1 - Math.pow(Math.max(Math.abs(x) / 0.23, Math.abs(y) / 0.21), 4) * 0.7)); } pg.computeVertexNormals();
      p.position.set(c * (SEAT_R + 0.08), 0.66, s * (SEAT_R + 0.08)); p.lookAt(0, 0.9, 0); p.rotateX(-0.25); p.rotateZ((i % 2 ? 1 : -1) * 0.12); lux.add(p); } };
  const teak = new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.55 }), steel = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.45, metalness: 0.6 });
  const spots = [], urns = [], M = new THREE.Matrix4();
  // each gap: a bench either side of its middle (clear of the mast where one stands)
  for (const gdeg of GAPS) { const mast = MASTS.some(m => Math.abs(((m - gdeg + 540) % 360) - 180) < 3);
    const half = 10, gap = mast ? 3.2 : 1.4;   // degrees: the bench's length, and the space kept either side of the middle
    for (const side of [-1, 1]) { const a0 = (gdeg + side * gap) * RAD, a1 = (gdeg + side * (gap + half)) * RAD, lo = Math.min(a0, a1), hi = Math.max(a0, a1);
      const P = benchParts(lo, hi);
      for (const s of P.slat) {
        // a thin ring sector: build it as a flat annulus piece with some thickness
        const sh = new THREE.Shape(); const r0 = s.r - s.w / 2, r1 = s.r + s.w / 2, N = 24;
        for (let i = 0; i <= N; i++) { const a = lo + (hi - lo) * i / N; (i ? sh.lineTo : sh.moveTo).call(sh, Math.cos(a) * r1, Math.sin(a) * r1); }
        for (let i = N; i >= 0; i--) { const a = lo + (hi - lo) * i / N; sh.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); }
        const eg = new THREE.ExtrudeGeometry(sh, { depth: s.h, bevelEnabled: false, curveSegments: 1 }); eg.rotateX(Math.PI / 2); eg.translate(0, s.y + s.h, 0);
        const m = new THREE.Mesh(eg, teak); m.castShadow = true; m.receiveShadow = true; park.add(m); }
      for (const f of P.steel) { const c = Math.cos(f.a), sn = Math.sin(f.a);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.5), steel); leg.position.set(c * SEAT_R, 0.225, sn * SEAT_R); leg.rotation.y = -f.a + Math.PI / 2; park.add(leg);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), steel); back.position.set(c * (SEAT_R + 0.28), 0.68, sn * (SEAT_R + 0.28)); park.add(back); }
      luxSeat(lo, hi);
      // a person is kept off the bench: points along it for the walker to step round
      for (let t = 0; t <= 1.001; t += 0.12) { const a = lo + (hi - lo) * t; spots.push(new THREE.Vector3(Math.cos(a) * SEAT_R, 0, Math.sin(a) * SEAT_R)); }
      // an urn at the bench's outer end, and at its inner end where there is no mast
      urns.push((side > 0 ? hi : lo) + side * 1.6 * RAD); if (!mast) urns.push((side > 0 ? lo : hi) - side * 0.6 * RAD); } }
  const urnPos = urns.map(a => new THREE.Vector3(Math.cos(a) * SEAT_R, 0, Math.sin(a) * SEAT_R)); spots.push(...urnPos);
  // the fountain grass in each urn (urnReady gives the urn model's height once it is loaded; until then a plain stone bowl)
  const grassG = fountainGrass(), grassM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const grass = new THREE.InstancedMesh(grassG, grassM, urnPos.length); grass.castShadow = true; group.add(grass);
  const setGrass = (top) => { urnPos.forEach((p, i) => { M.makeRotationY(i * 2.39).setPosition(p.x, top, p.z); grass.setMatrixAt(i, M); }); grass.instanceMatrix.needsUpdate = true; };
  setGrass(0.55);
  if (urnReady) urnReady(urnPos, setGrass);
  console.log('[hoop dreams] ringside: ' + (GAPS.length * 2) + ' benches, ' + urnPos.length + ' urns of fountain grass');
  lux.visible = false;
  return { group, spots, setStyle(s) { park.visible = s === 'park'; lux.visible = s !== 'park'; } };
}
