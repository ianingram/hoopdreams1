/* ==== light that follows the clock
   The sun's height and bearing are worked out for New York from the real date and time, so a game at lunch is
   bright, one at six in December is dusk, and one at nine is night. Each venue gives its daylight look; the night
   look, the dusk warmth, moonlight, stars and floodlights come from here. "Live" follows the clock; the player can
   also pick day, dusk or night. Indoors (the mall) only the skylights and the shop fronts change. */
import * as THREE from 'three';

const RAD = Math.PI / 180, LAT = 40.71, LON = -74.0;
export function sunAt(date) {                // NOAA's short formulas: good to a degree, plenty here
  const jd = date.getTime() / 86400000 + 2440587.5, n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, eps = (23.439 - 0.0000004 * n) * RAD;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24, lst = (gmst * 15 + LON) * RAD, ha = lst - ra;
  const elev = Math.asin(Math.sin(LAT * RAD) * Math.sin(dec) + Math.cos(LAT * RAD) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(LAT * RAD) - Math.sin(LAT * RAD) * Math.cos(ha));
  return { elev: elev / RAD, az };          // az: radians from north, clockwise
}
/* the active sky (Moon Racer's grounds.html, SKY_KF): by the sun's height in degrees, the zenith, the horizon, the glow
   round the sun and how strong it is */
const SKY_KF = [[-18, 0x010207, 0x03050c, 0x000000, 0], [-12, 0x030716, 0x0b1124, 0x2a1c30, .15], [-6, 0x0e1b40, 0x2c3558, 0x9a4e3a, .55],
  [-2, 0x223a70, 0x6c6a80, 0xff7a3c, .95], [1, 0x345c9a, 0xb7a08e, 0xffa04c, 1.0], [6, 0x3a68aa, 0xc6c2b8, 0xffd08c, .5], [15, 0x2c5a9c, 0xc4d6e6, 0xfff0d0, .12]];
function skyKF(h, i) { let a = SKY_KF[0], b = SKY_KF[SKY_KF.length - 1];
  for (let j = 0; j < SKY_KF.length - 1; j++) if (h >= SKY_KF[j][0] && h <= SKY_KF[j + 1][0]) { a = SKY_KF[j]; b = SKY_KF[j + 1]; break; }
  if (h < SKY_KF[0][0]) b = a; if (h > b[0]) a = b; const t = b[0] > a[0] ? (h - a[0]) / (b[0] - a[0]) : 0;
  if (i === 4) return a[4] + (b[4] - a[4]) * t; return new THREE.Color(a[i]).lerp(new THREE.Color(b[i]), t); }
// the three picked looks, as sun heights
const PICK = { day: 38, dusk: 1.5, night: -18 };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function makeDaylight({ scene, renderer, hemi, sun }) {
  let dayFade = [], dayTint = [], floodScale = 1;
  let base = null, sky = null, mode = 'live', elev = 30, az = 3.6, extras = null, outdoor = true, nightLook = null, lamps = [], lampsOn = 0;
  const C = (a) => new THREE.Color(a);
  // floodlight masts round the slab, in the gaps between the cages; they come on as the light goes
  function masts(group, show = true) {
    const g = new THREE.Group(), pole = new THREE.MeshStandardMaterial({ color: 0x8a9099, metalness: 0.6, roughness: 0.4 });
    const lens = new THREE.MeshBasicMaterial({ color: 0x333333, toneMapped: false }), lights = [];
    for (const deg of [54, -18, -162, 126]) {   /* none on the near side, where the ring is looked at from */ const a = deg * RAD, x = Math.cos(a) * 21, z = Math.sin(a) * 21;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 14, 10), pole); p.position.set(x, 7, z); p.castShadow = true; g.add(p);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 16), pole); base.position.set(x, 0.06, z); g.add(base);
      const head = new THREE.Group(); head.position.set(x, 14.2, z); head.lookAt(0, 0, 0); g.add(head);
      const frameM = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 0.25), pole); head.add(frameM);
      for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14), lens); l.position.set(-0.75 + (i % 3) * 0.75, i < 3 ? 0.27 : -0.27, 0.14); head.add(l); }
      const s = new THREE.SpotLight(0xfff3dc, 0, 70, 0.62, 0.55, 1.1); s.position.set(x * 1.0, 14, z * 1.0); s.target.position.set(-x * 0.25, 0, -z * 0.25); g.add(s, s.target); lights.push(s); }
    if (!show) g.children.forEach(o => { if (!o.isLight && !(o.isObject3D && o.type === 'Object3D')) o.visible = false; });   // the lights stay, the poles go
    group.add(g); return { lights, lens };
  }
  function stars(group) {
    const sg = new THREE.BufferGeometry(), sp = []; let sd = 7; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1200; i++) { const a = r() * Math.PI * 2, e = 0.08 + r() * 1.45, R = 860; sp.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    const m = new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 }); const p = new THREE.Points(sg, m); group.add(p); return m;
  }
  function sunDisc(group) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0, toneMapped: false })); group.add(m); return m;
  }
  function moon(group) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf4f1e6, fog: false, transparent: true, opacity: 0 })); m.position.set(-300, 420, -520); group.add(m); return m;
  }

  // a venue was just built: take its daylight look
  function venue(v) {
    base = v.base; sky = v.sky; outdoor = v.outdoor !== false; nightLook = v.night || null; lamps = v.lamps || []; dayFade = v.dayFade || []; dayTint = v.dayTint || []; floodScale = v.floodScale ?? 1;
    extras = outdoor ? { masts: masts(v.group, v.masts !== false), stars: stars(v.group), moon: moon(v.group), sun: sunDisc(v.group) } : { glow: v.indoorGlow || [] };
    if (!outdoor) extras.stars = null;
    apply(true);
  }
  function setMode(m) { mode = m; apply(true); }
  function phase() { if (mode !== 'live') return { elev: PICK[mode], az: mode === 'dusk' ? 4.4 : 3.6 }; return sunAt(new Date()); }

  let hemiBase = 1, cur = { day: 1, warm: 0 };
  function apply() {
    if (!base) return; const p = phase(); elev = p.elev; az = p.az;
    const day = smooth(-5, 10, elev), warm = Math.max(0, 1 - Math.abs(elev - 1.5) / 10) * smooth(-9, -2, elev);
    cur = { day, warm, elev };
    const n = nightLook || { sky: [0x050a1c, 0x16224a, 0x2a2550], hemi: 0.22, hemiSky: 0x5a73b8, hemiGround: 0x15182a, fog: 0x0b1230, exposure: 1.15 };
    // the sky dome: night under day, with the low sun's warmth along the horizon (indoors it shows through the skylight)
    const top = C(n.sky[0]).lerp(C(base.sky[0]), day).lerp(C(0x3a4f90), warm * 0.55);
    const bot = C(n.sky[1]).lerp(C(base.sky[1]), day).lerp(C(0xffa064), warm * 0.85);
    const glow = C(n.sky[2]).lerp(C(base.sky[2] ?? base.sky[1]), day).lerp(C(0xff7a3c), warm);
    const U = sky && sky.material.uniforms, sdir = new THREE.Vector3(Math.sin(az) * Math.cos(elev * RAD), Math.sin(elev * RAD), -Math.cos(az) * Math.cos(elev * RAD));
    if (U && outdoor && U.gk) {   // outdoors: the active sky, by the sun's real height and bearing
      top.copy(skyKF(elev, 1)); bot.copy(skyKF(elev, 2)); glow.copy(skyKF(elev, 3));
      U.a.value.copy(top); U.b.value.copy(bot); U.g.value.copy(glow); U.gk.value = skyKF(elev, 4); U.sd.value.copy(sdir); U.saz.value = az;
      U.da.value.setHex(SKY_KF[6][1]); U.db.value.setHex(SKY_KF[6][2]);
    } else if (U) { U.a.value.copy(top); U.b.value.copy(bot); U.g.value.copy(glow); if (U.gk) U.gk.value = 0; }
    if (!outdoor) {          // the mall: lit inside either way; the shops glow more at night
      hemiBase = base.hemi * (0.8 + 0.2 * day); sun.intensity = base.sun * (0.2 + 0.8 * day);
      for (const g of extras.glow) g.material.emissiveIntensity = (g.userData.e0 ?? (g.userData.e0 = g.material.emissiveIntensity)) * (1 + 1.2 * (1 - day));
      renderer.toneMappingExposure = base.exposure || 1; return;
    }
    if (scene.fog && base.fog) scene.fog.color.copy(bot).lerp(top, 0.6 * (1 - day));   // the haze takes the sky's colour, darker as the light goes
    // the sun where it really is; below the horizon, the moon takes over in a cold blue
    const up = Math.max(elev, 4) * RAD, dir = new THREE.Vector3(Math.sin(az) * Math.cos(up), Math.sin(up), -Math.cos(az) * Math.cos(up));
    if (elev > -3) { sun.position.copy(dir.multiplyScalar(60)); sun.intensity = base.sun * smooth(-3, 12, elev); sun.color.copy(C(base.sunColor || 0xffffff)).lerp(C(0xff9a50), warm * 0.8); }
    else { sun.position.set(-25, 45, -30); sun.intensity = 0.45; sun.color.set(0x9db4ff); }
    hemiBase = n.hemi + (base.hemi - n.hemi) * day; hemi.color.copy(C(n.hemiSky).lerp(C(base.hemiSky || 0xffffff), day)); hemi.groundColor.copy(C(n.hemiGround).lerp(C(base.hemiGround || 0x8f8a80), day));
    renderer.toneMappingExposure = (n.exposure + ((base.exposure || 1) - n.exposure) * day);
    // stars, moon, floodlights and lamps as the light goes
    const dark = 1 - day; extras.stars.opacity = smooth(0.55, 0.95, dark); extras.moon.material.opacity = smooth(0.6, 1, dark);
    if (extras.sun) { extras.sun.position.copy(sdir).multiplyScalar(850); extras.sun.material.opacity = smooth(-0.8, 0.2, elev); const r = smooth(0, 8, elev); extras.sun.material.color.setRGB(3.2, 1.9 + 1.1 * r, 1.0 + 1.6 * r); }
    for (const [m, d, n2, w] of dayTint) { m.color.copy(C(n2)).lerp(C(d), day); if (w != null) m.color.lerp(C(w), warm * 0.85); }   // a fourth colour: the low sun's
    for (const m of dayFade) { m.opacity = 0.42 + 0.58 * smooth(0.2, 0.8, dark); m.color.setScalar(0.85 + 0.15 * dark); }
    const flood = smooth(0.35, 0.8, dark); for (const s of extras.masts.lights) s.intensity = 110 * floodScale * flood; extras.masts.lens.color.set(flood > 0.05 ? 0xfff3d6 : 0x333333);
    lampsOn = flood; for (const l of lamps) { if (l.isMaterial) l.emissiveIntensity = l.userData.night * smooth(0.3, 0.9, dark); else l.material.emissiveIntensity = 0.2 + 2.2 * flood; }
  }
  let acc = 0;
  function update(dt, busy) {
    acc += dt; if (acc > 5) { acc = 0; apply(); }
    if (!busy) hemi.intensity = hemiBase * (1 + (hemi.userData.boost || 0));
  }
  return { venue, setMode, update, apply, get mode() { return mode; }, get now() { return cur; } };
}
