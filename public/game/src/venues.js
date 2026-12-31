/* ==== venues: the ring is the same everywhere; the place around it changes. Each venue builds its own group of
   things around the slab (which reaches 18.4 m from the centre, and 26 m along the pitching strip) and sets the sky,
   the light and the ground. Unlocked as the player's level rises. */
import * as THREE from 'three';

const TAU = Math.PI * 2;
function canvasTex(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; }
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const clearOfStrip = (x, z, pad = 4) => { // keep things off the pitching strip (from (-14.3, 4.7) to (-27.4, 8.9), 10.7 m wide)
  const ax = -14.31, az = 4.65, bx = -27.4, bz = 8.9, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), px = ax + dx * t, pz = az + dz * t; return Math.hypot(x - px, z - pz) > 5.35 + pad; };

function skyDome(top, bottom, glow) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(bottom) }, g: { value: new THREE.Color(glow || bottom) } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 a; uniform vec3 b; uniform vec3 g; varying vec3 p; void main(){ float h = clamp(p.y,0.,1.); vec3 c = mix(b, a, pow(h,0.55)); c = mix(c, g, exp(-h*9.)*0.6); gl_FragColor = vec4(c,1.); }' });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), m); s.renderOrder = -2; return s;
}

/* ---------------------------------------------------------------- the city park */
function park(ctx) {
  const g = ctx.group; ctx.sky(0x7fb2e0, 0xdbe9f3); ctx.light({ hemi: 1.35, sun: 2.4, sunPos: [-22, 40, 26], fog: [0xdbe9f3, 70, 320], exposure: 1 });
  ctx.ground(0x6f9a55, canvasTex(512, 512, (q, w, h) => { q.fillStyle = '#6f9a55'; q.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { q.fillStyle = `rgba(${40 + rnd() * 60},${90 + rnd() * 60},${30 + rnd() * 40},.5)`; q.fillRect(rnd() * w, rnd() * h, 2, 3); } }, [120, 120]));
  // paths: a ring walk round the slab and two paths off it
  const path = new THREE.MeshStandardMaterial({ color: 0xcdbf9f, roughness: 1 });
  const walk = new THREE.Mesh(new THREE.RingGeometry(24, 27, 128), path); walk.rotation.x = -Math.PI / 2; walk.position.y = 0.003;   // under the pitching strip, which crosses it walk.receiveShadow = true; g.add(walk);
  for (const a of [0.6, 3.9]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3, 80), path); p.rotation.set(-Math.PI / 2, 0, a); p.position.set(Math.sin(a) * 66, 0.005, Math.cos(a) * 66); p.receiveShadow = true; g.add(p); }
  // trees, benches, lamp posts
  const trunk = new THREE.MeshStandardMaterial({ color: 0x5b4330, roughness: 1 }), leaf = new THREE.MeshStandardMaterial({ color: 0x3f6b35, roughness: 1 }), leaf2 = new THREE.MeshStandardMaterial({ color: 0x55803f, roughness: 1 });
  const tg = new THREE.CylinderGeometry(0.25, 0.35, 3, 8), lg = new THREE.IcosahedronGeometry(2.6, 1);
  seed = 7;
  for (let i = 0; i < 110; i++) { const a = rnd() * TAU, r = 32 + rnd() * 90, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!clearOfStrip(x, z, 6)) continue;
    const s = 0.8 + rnd() * 0.9, t = new THREE.Mesh(tg, trunk); t.position.set(x, 1.5 * s, z); t.scale.setScalar(s); t.castShadow = true; g.add(t);
    const l = new THREE.Mesh(lg, rnd() < 0.5 ? leaf : leaf2); l.position.set(x, 4.2 * s, z); l.scale.set(s, s * (0.9 + rnd() * 0.4), s); l.castShadow = true; g.add(l); }
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.9 }), iron = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.5, metalness: 0.6 });
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + 0.1, r = 28.2, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!clearOfStrip(x, z, 2)) continue;
    const b = new THREE.Group(); const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.45), wood); seat.position.y = 0.45; b.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.4, 0.06), wood); back.position.set(0, 0.75, -0.22); b.add(back);
    for (const sx of [-0.8, 0.8]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.4), iron); leg.position.set(sx, 0.22, 0); b.add(leg); }
    b.position.set(x, 0, z); b.lookAt(0, 0, 0); b.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.add(b);
    if (i % 2 === 0) { const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4, 8), iron); lamp.position.set(Math.cos(a + 0.2) * 28.5, 2, Math.sin(a + 0.2) * 28.5); g.add(lamp);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff2cc, emissive: 0x665533 })); head.position.set(lamp.position.x, 4.1, lamp.position.z); g.add(head); ctx.lamps.push(head); } }
  // a skyline beyond the trees
  // windows light up after dark
  const win = canvasTex(64, 128, (q, w, h) => { q.fillStyle = '#000'; q.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 8) for (let x = 3; x < w; x += 8) if (rnd() < 0.4) { q.fillStyle = rnd() < 0.8 ? '#ffd49a' : '#cfe6ff'; q.fillRect(x, y, 4, 4); } });
  win.wrapS = win.wrapT = THREE.RepeatWrapping;
  const sk = new THREE.MeshStandardMaterial({ color: 0x9fb1c4, roughness: 1, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 0 }); sk.userData.night = 1.4; ctx.lamps.push(sk);
  for (let i = 0; i < 40; i++) { const a = 2.2 + rnd() * 2.2, r = 260 + rnd() * 60, w = 12 + rnd() * 20, h = 30 + rnd() * 90;
    const geo = new THREE.BoxGeometry(w, h, w), uv = geo.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * w / 8, uv.getY(j) * h / 16);
    const b = new THREE.Mesh(geo, sk); b.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); g.add(b); }
}

/* ---------------------------------------------------------------- the mall */
const SHOPS = ['Shoes', 'Café', 'Books', 'Sports', 'Toys', 'Music', 'Phones', 'Noodles', 'Juice', 'Games', 'Denim', 'Optics', 'Bakery', 'Tea', 'Pizza', 'Gifts', 'Watches', 'Kicks', 'Tacos', 'Comics'];
function shopFront(name, hue) {
  return canvasTex(512, 320, (q, w, h) => {
    q.fillStyle = `hsl(${hue},25%,18%)`; q.fillRect(0, 0, w, h);
    const gr = q.createLinearGradient(0, 70, 0, h); gr.addColorStop(0, `hsl(${hue},45%,78%)`); gr.addColorStop(1, `hsl(${hue},35%,55%)`); q.fillStyle = gr; q.fillRect(14, 74, w - 28, h - 88);
    for (let i = 0; i < 9; i++) { q.fillStyle = `hsla(${(hue + i * 37) % 360},60%,${40 + rnd() * 30}%,.9)`; const sx = 30 + rnd() * (w - 90), sy = 150 + rnd() * 110; q.fillRect(sx, sy, 22 + rnd() * 40, 30 + rnd() * 40); }
    q.strokeStyle = 'rgba(255,255,255,.55)'; q.lineWidth = 5; q.strokeRect(14, 74, w - 28, h - 88); q.beginPath(); q.moveTo(w / 2, 74); q.lineTo(w / 2, h - 14); q.stroke();
    q.fillStyle = `hsl(${hue},70%,62%)`; q.fillRect(0, 0, w, 62); q.fillStyle = '#fff'; q.font = 'bold 40px system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(name.toUpperCase(), w / 2, 33);
  });
}
function mall(ctx) {
  const g = ctx.group; ctx.indoor = true; ctx.sky(0x9cc6ec, 0xe6f0f7); ctx.light({ hemi: 1.15, hemiSky: 0xfff4e0, hemiGround: 0xb9a68a, sun: 1.6, sunPos: [10, 60, 8], fog: null, exposure: 1.05 });
  ctx.ground(0xe9e2d6, canvasTex(512, 512, (q, w, h) => { q.fillStyle = '#ebe4d8'; q.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { q.fillStyle = `rgba(160,140,120,${rnd() * 0.08})`; q.fillRect(rnd() * w, rnd() * h, 3, 2); }
    q.strokeStyle = 'rgba(150,135,115,.6)'; q.lineWidth = 2; for (let k = 0; k <= w; k += 128) { q.beginPath(); q.moveTo(k, 0); q.lineTo(k, h); q.stroke(); q.beginPath(); q.moveTo(0, k); q.lineTo(w, k); q.stroke(); } }, [60, 60]), 0.35);
  const R = 38, N = 24, H1 = 5.5, H2 = 11, roofY = 16;
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf3efe7, roughness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe3f2, transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  seed = 21;
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, w = TAU * R / N - 0.8, x = Math.cos(a) * R, z = Math.sin(a) * R;
    for (const [lvl, y0] of [[0, 0], [1, H1 + 0.6]]) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w, 4.8), new THREE.MeshStandardMaterial({ map: shopFront(SHOPS[(i * 2 + lvl) % SHOPS.length], (i * 47 + lvl * 120) % 360), emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.6 }));
      f.material.emissiveMap = f.material.map; f.position.set(x, y0 + 2.4, z); f.lookAt(0, y0 + 2.4, 0); g.add(f); ctx.glow.push(f);
    }
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.7, roofY, 0.7), wallMat); const a2 = a + Math.PI / N; col.position.set(Math.cos(a2) * (R - 0.3), roofY / 2, Math.sin(a2) * (R - 0.3)); col.castShadow = true; g.add(col);
  }
  // the upper walkway and its glass rail
  const walk = new THREE.Mesh(new THREE.RingGeometry(R - 5, R, 96), new THREE.MeshStandardMaterial({ color: 0xe9e3d8, roughness: 0.7, side: THREE.DoubleSide })); walk.rotation.x = -Math.PI / 2; walk.position.y = H1 + 0.6; walk.receiveShadow = true; g.add(walk);
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(R - 5, R - 5, 0.6, 96, 1, true), wallMat); edge.position.y = H1 + 0.3; g.add(edge);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(R - 5.05, R - 5.05, 1.05, 96, 1, true), glass); rail.position.y = H1 + 1.15; g.add(rail);
  const top = new THREE.Mesh(new THREE.TorusGeometry(R - 5.05, 0.04, 6, 128), dark); top.rotation.x = Math.PI / 2; top.position.y = H1 + 1.68; g.add(top);
  const wallUp = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.3, R + 0.3, roofY - H2, 96, 1, true), new THREE.MeshStandardMaterial({ color: 0xf0ebe2, side: THREE.BackSide })); wallUp.position.y = H2 + (roofY - H2) / 2; g.add(wallUp);
  // the roof with its round skylight
  const roof = new THREE.Mesh(new THREE.RingGeometry(26, R + 0.4, 96), new THREE.MeshStandardMaterial({ color: 0xf6f2ea, side: THREE.DoubleSide })); roof.rotation.x = Math.PI / 2; roof.position.y = roofY; g.add(roof);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 52), dark); b.position.y = roofY + 0.2; b.rotation.y = a; g.add(b); }
  for (const r of [9, 18, 26]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 6, 96), dark); t.rotation.x = Math.PI / 2; t.position.y = roofY + 0.2; g.add(t); }
  // food court: tables and chairs, kiosks, planters
  const tableTop = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), chairM = new THREE.MeshStandardMaterial({ color: 0xe8742a, roughness: 0.6 });
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = 22 + rnd() * 9, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!clearOfStrip(x, z, 1.5)) continue;
    const t = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 20), tableTop); top.position.y = 0.75; t.add(top);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 8), dark); st.position.y = 0.37; t.add(st);
    for (let c = 0; c < 4; c++) { const ca = c / 4 * TAU, ch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), chairM); ch.position.set(Math.cos(ca) * 0.95, 0.23, Math.sin(ca) * 0.95); t.add(ch);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.06), chairM); back.position.set(Math.cos(ca) * 1.18, 0.65, Math.sin(ca) * 1.18); back.lookAt(0, 0.65, 0); t.add(back); }
    t.position.set(x, 0, z); t.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.add(t); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3, x = Math.cos(a) * 30.5, z = Math.sin(a) * 30.5; if (!clearOfStrip(x, z, 2)) continue;
    const k = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 2.6), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL((i * 0.17) % 1, 0.55, 0.55) })); k.position.set(x, 1.2, z); k.castShadow = true; g.add(k);
    const aw = new THREE.Mesh(new THREE.ConeGeometry(2.3, 0.9, 4), new THREE.MeshStandardMaterial({ color: 0xffffff })); aw.position.set(x, 2.85, z); aw.rotation.y = Math.PI / 4; g.add(aw); }
  const pot = new THREE.MeshStandardMaterial({ color: 0x8a8378 }), green = new THREE.MeshStandardMaterial({ color: 0x3e7a3a, roughness: 1 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.15, x = Math.cos(a) * 33.5, z = Math.sin(a) * 33.5; if (!clearOfStrip(x, z, 0.5)) continue;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.55, 0.9, 12), pot); p.position.set(x, 0.45, z); g.add(p);
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), green); b.position.set(x, 1.6, z); b.scale.y = 1.4; g.add(b); }
  // escalators to the upper level
  for (const a of [1.2, 4.4]) { const e = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 11), new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.5, roughness: 0.3 }));
    e.position.set(Math.cos(a) * 31, H1 / 2 + 0.2, Math.sin(a) * 31); e.rotation.y = -a; e.rotateX(-Math.atan2(H1, 11)); g.add(e); }
  ctx.camShift = { hub: [6, 11, -23], phone: [9, 14.5, -30] };
  // warm downlights round the atrium
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, l = new THREE.PointLight(0xffe2b8, 40, 30, 2); l.position.set(Math.cos(a) * 30, H1 - 0.4, Math.sin(a) * 30); g.add(l); }
}

/* ---------------------------------------------------------------- the cruise ship */
function ship(ctx) {
  const g = ctx.group; ctx.sky(0x3f7fc8, 0xf2d7b0, 0xffc58a); ctx.light({ hemi: 1.1, hemiSky: 0xcfe2ff, hemiGround: 0x6a7f99, sun: 2.6, sunColor: 0xffe1b8, sunPos: [-40, 28, -30], fog: [0xd9cfc0, 160, 900], exposure: 1.02 });
  const W = 72, L = 150, deckY = 0;
  // teak deck
  ctx.ground(0xb78a5c, canvasTex(512, 512, (q, w, h) => { q.fillStyle = '#b5885a'; q.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { q.fillStyle = `rgba(${120 + rnd() * 40},${80 + rnd() * 30},${45 + rnd() * 20},.35)`; q.fillRect(0, y, w, 14); q.fillStyle = 'rgba(40,28,18,.8)'; q.fillRect(0, y + 14, w, 2); }
    for (let i = 0; i < 60; i++) { q.fillStyle = 'rgba(40,28,18,.6)'; q.fillRect(rnd() * w, Math.floor(rnd() * 32) * 16, 2, 14); } }, [40, 70]), 0.0, { w: W, l: L });
  // the hull, white over blue, down to the sea
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 }), navy = new THREE.MeshStandardMaterial({ color: 0x1d2f55, roughness: 0.5 });
  const hullShape = new THREE.Shape(); hullShape.moveTo(-W / 2, -L / 2 + 10); hullShape.lineTo(-W / 2, L / 2 - 6); hullShape.quadraticCurveTo(-W / 2, L / 2, -W / 2 + 6, L / 2); hullShape.lineTo(W / 2 - 6, L / 2);
  hullShape.quadraticCurveTo(W / 2, L / 2, W / 2, L / 2 - 6); hullShape.lineTo(W / 2, -L / 2 + 10); hullShape.quadraticCurveTo(W / 2, -L / 2 - 20, 0, -L / 2 - 46); hullShape.quadraticCurveTo(-W / 2, -L / 2 - 20, -W / 2, -L / 2 + 10);
  const up = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 9, bevelEnabled: false }), white); up.rotation.x = Math.PI / 2; up.position.y = -0.05; g.add(up);
  const low = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 9, bevelEnabled: false }), navy); low.rotation.x = Math.PI / 2; low.position.y = -9.05; g.add(low);
  // the bow deck (beyond the teak) in white
  const bowDeck = new THREE.Mesh(new THREE.ShapeGeometry(hullShape), new THREE.MeshStandardMaterial({ color: 0xe7e4de, roughness: 0.8, side: THREE.DoubleSide })); bowDeck.rotation.x = Math.PI / 2; bowDeck.position.y = -0.03; bowDeck.receiveShadow = true; g.add(bowDeck);
  // rails all round
  const railM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.4 }), glassM = new THREE.MeshStandardMaterial({ color: 0x9fd2e8, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
  const pts = hullShape.getSpacedPoints(160); const rp = pts.map(p => new THREE.Vector3(p.x, 1.1, p.y));
  const railTube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp, true), 400, 0.05, 6, true), railM); g.add(railTube);
  for (let i = 0; i < rp.length; i += 2) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), railM); post.position.set(rp[i].x, 0.55, rp[i].z); g.add(post); }
  // the superstructure aft: decks of cabins with windows, the bridge, the funnel
  const winTex = canvasTex(256, 64, (q, w, h) => { q.fillStyle = '#f4f4f2'; q.fillRect(0, 0, w, h); q.fillStyle = '#29465f'; for (let x = 6; x < w; x += 22) q.fillRect(x, 20, 14, 24); }, [12, 1]);
  for (let d = 0; d < 5; d++) { const ww = W - 4 - d * 3, dd = 38 - d * 4, b = new THREE.Mesh(new THREE.BoxGeometry(ww, 3.2, dd), [white, white, white, white, new THREE.MeshStandardMaterial({ map: winTex }), new THREE.MeshStandardMaterial({ map: winTex })]);
    b.position.set(0, 1.6 + d * 3.2, L / 2 - 4 - dd / 2); b.castShadow = true; b.receiveShadow = true; g.add(b); }
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.2, 12, 24), new THREE.MeshStandardMaterial({ color: 0xc8323c })); funnel.position.set(0, 22, L / 2 - 22); funnel.scale.z = 1.5; funnel.castShadow = true; g.add(funnel);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.45, 2.2, 24), new THREE.MeshStandardMaterial({ color: 0x15181c })); cap.position.set(0, 27.4, L / 2 - 22); cap.scale.z = 1.5; g.add(cap);
  // lifeboats along each side, a pool forward, sun loungers
  const boat = new THREE.MeshStandardMaterial({ color: 0xf28a1e, roughness: 0.5 });
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 6, 6, 12), boat); b.rotation.x = Math.PI / 2; b.position.set(sx * (W / 2 + 0.9), 4.2, L / 2 - 12 - i * 9); g.add(b); }
  const pool = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 22), new THREE.MeshStandardMaterial({ color: 0x3fb7d8, roughness: 0.1, metalness: 0.2 })); pool.position.set(0, 0.16, -50); g.add(pool);
  const poolRim = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.28, 23.4), white); poolRim.position.set(0, 0.12, -50); g.add(poolRim);
  const lounge = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), towel = new THREE.MeshStandardMaterial({ color: 0x2e7fb8 });
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 2), lounge); l.position.set(sx * 10.5, 0.2, -60 + i * 4); g.add(l);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 1.4), towel); t.position.set(sx * 10.5, 0.4, -60 + i * 4); g.add(t); }
  // the open sea
  const sea = new THREE.Mesh(new THREE.CircleGeometry(1800, 96), new THREE.ShaderMaterial({ fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, deep: { value: new THREE.Color(0x1b4f7a) }, shallow: { value: new THREE.Color(0x3d86b0) }, sun: { value: new THREE.Color(0xffe3b5) } }]),
    vertexShader: '#include <fog_pars_vertex>\nvarying vec3 wp; void main(){ vec4 w = modelMatrix*vec4(position,1.); wp = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition; \n#include <fog_vertex>\n}',
    fragmentShader: '#include <fog_pars_fragment>\nuniform float t; uniform vec3 deep; uniform vec3 shallow; uniform vec3 sun; varying vec3 wp; void main(){ float w = sin(wp.x*.08+t*.9)*.5+sin(wp.z*.11-t*1.3)*.5+sin((wp.x+wp.z)*.23+t*1.7)*.25; vec3 c = mix(deep, shallow, .5+.25*w); float d = length(wp.xz); float glint = pow(max(0.,w),6.)*smoothstep(200.,40.,abs(wp.x+wp.z*0.6+d*0.2-60.))*0.0; gl_FragColor = vec4(c + sun*glint,1.); \n#include <fog_fragment>\n}' }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -12; g.add(sea);
  ctx.onUpdate((dt, t) => { sea.material.uniforms.t.value = t; });
  // a far coastline
  const land = new THREE.MeshStandardMaterial({ color: 0x6f8a78, roughness: 1 });
  for (let i = 0; i < 9; i++) { const h = 30 + rnd() * 60, m = new THREE.Mesh(new THREE.ConeGeometry(60 + rnd() * 60, h, 7), land); const a = 0.7 + i * 0.12; m.position.set(Math.cos(a) * 1100, -12 + h / 2 - 8, Math.sin(a) * 1100); g.add(m); }
  ctx.camShift = { hub: [30, 9, 38], phone: [22, 40, 28] };
}

/* ---------------------------------------------------------------- the future city: hazy blue by day, neon at night */
function city(ctx) {
  const g = ctx.group; ctx.sky(0x4f86d0, 0xcfd9ec, 0xf2c9a8); ctx.light({ hemi: 1.05, hemiSky: 0xdfe8ff, hemiGround: 0x3a4260, sun: 2.0, sunColor: 0xfff0dc, sunPos: [30, 50, -20], fog: [0xb9c6dc, 140, 800], exposure: 1.0 });
  ctx.night = { sky: [0x060b1f, 0x1c2a58, 0x5b3d7a], hemi: 0.55, hemiSky: 0x7a9cff, hemiGround: 0x1a1030, fog: 0x1a2148, exposure: 1.1 };
  ctx.ground(null);   // no ground: the slab stands on a platform over the city
  const PR = 31;
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR * 0.7, 6, 96), new THREE.MeshStandardMaterial({ color: 0x2a3348, roughness: 0.5, metalness: 0.4 })); plat.position.y = -3.02; plat.receiveShadow = true; g.add(plat);
  const deck = new THREE.Mesh(new THREE.CircleGeometry(PR, 96), new THREE.MeshStandardMaterial({ color: 0x2c3550, roughness: 0.35, metalness: 0.5 })); deck.rotation.x = -Math.PI / 2; deck.position.y = 0.004; deck.receiveShadow = true; g.add(deck);
  const glow = new THREE.MeshBasicMaterial({ color: 0x4fe0ff });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(PR, 0.12, 8, 160), glow); rim.rotation.x = Math.PI / 2; rim.position.y = 0.05; g.add(rim);
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(18.5, 0.05, 6, 160), glow); rim2.rotation.x = Math.PI / 2; rim2.position.y = 0.03; g.add(rim2);
  const railG = new THREE.MeshStandardMaterial({ color: 0x8fe8ff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(PR - 0.2, PR - 0.2, 1.1, 128, 1, true), railG); rail.position.y = 0.55; g.add(rail);
  const railTop = new THREE.Mesh(new THREE.TorusGeometry(PR - 0.2, 0.03, 6, 160), glow); railTop.rotation.x = Math.PI / 2; railTop.position.y = 1.1; g.add(railTop);
  // hub lights so the players and cages read at night
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, l = new THREE.PointLight(0x9fe9ff, 9, 26, 2); l.position.set(Math.cos(a) * 8, 6, Math.sin(a) * 8); g.add(l); }
  const top = new THREE.PointLight(0xdfe8ff, 22, 40, 2); top.position.set(0, 14, 0); g.add(top);
  // the painted skyline, all round
  const band = new THREE.TextureLoader().load(ctx.asset('city-band.jpg')); band.colorSpace = THREE.SRGBColorSpace; band.wrapS = THREE.RepeatWrapping; band.repeat.x = -1;
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(520, 520, 240, 64, 1, true), new THREE.MeshBasicMaterial({ map: band, side: THREE.BackSide, fog: false, transparent: true }));
  sky.position.y = 40; g.add(sky); ctx.dayFade.push(sky.material);
  // towers between the platform and the painted skyline: dark glass by day, floor after floor lit at night, light strips up the corners
  const floors = canvasTex(128, 512, (q, w, h) => { q.fillStyle = '#000'; q.fillRect(0, 0, w, h);
    for (let y = 0, f = 0; y < h; y += 16, f++) { if (rnd() < 0.22) continue; const warm = rnd() < 0.75; for (let x = 4; x < w; x += 12) if (rnd() < 0.9) { q.fillStyle = warm ? '#ffd9a0' : '#a8ecff'; q.fillRect(x, y + 5, 8, 7); } } });
  floors.wrapS = floors.wrapT = THREE.RepeatWrapping;
  const glass = new THREE.MeshStandardMaterial({ color: 0x9db3cf, metalness: 0.35, roughness: 0.32, emissive: 0xffffff, emissiveMap: floors, emissiveIntensity: 0 }); glass.userData.night = 1.3; ctx.lamps.push(glass);
  const strip = new THREE.MeshBasicMaterial({ color: 0x6fe8ff, toneMapped: false, fog: false });
  seed = 31;
  for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU + (rnd() - 0.5) * 0.18, r = 200 + rnd() * 200, w = 16 + rnd() * 22, h = 90 + rnd() * 170, round = rnd() < 0.3;
    const geo = round ? new THREE.CylinderGeometry(w * 0.5, w * 0.58, h, 24, 1) : new THREE.BoxGeometry(w, h, w * (0.7 + rnd() * 0.5)), uv = geo.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * (round ? w * 1.6 : w) / 14, uv.getY(j) * h / 30);
    const t = new THREE.Mesh(geo, glass); t.position.set(Math.cos(a) * r, -60 + h / 2, Math.sin(a) * r); t.rotation.y = rnd() * TAU; g.add(t);
    if (!round && rnd() < 0.6) for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.6, h, 0.6), strip); s.position.set(sx * w / 2, 0, w * 0.35); t.add(s); }
    if (rnd() < 0.35) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, w * 0.3, 16, 8), glow); cap.position.set(t.position.x, -60 + h + 8, t.position.z); g.add(cap); } }
  // the city floor far below, a lit grid
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, (q, w, h) => { q.fillStyle = '#5a6a86'; q.fillRect(0, 0, w, h); q.strokeStyle = 'rgba(79,224,255,.35)'; q.lineWidth = 2; for (let k = 0; k <= w; k += 64) { q.beginPath(); q.moveTo(k, 0); q.lineTo(k, h); q.stroke(); q.beginPath(); q.moveTo(0, k); q.lineTo(w, k); q.stroke(); } }, [40, 40]) }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -60; g.add(floor);
  ctx.dayTint.push([floor.material, 0xc4d0e2, 0x161d30]);   // hazy streets far below by day, dark at night
  // holographic boards and flying craft
  const holoTex = canvasTex(512, 256, (q, w, h) => { q.fillStyle = 'rgba(10,40,70,.35)'; q.fillRect(0, 0, w, h); q.strokeStyle = '#4fe0ff'; q.lineWidth = 6; q.strokeRect(8, 8, w - 16, h - 16);
    q.fillStyle = '#e8742a'; q.font = 'bold 72px system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('HOOP DREAMS', w / 2, h / 2 - 14); q.fillStyle = '#9fe9ff'; q.font = '30px system-ui, sans-serif'; q.fillText('five cages · ten balls', w / 2, h / 2 + 50); });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.4, h = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshBasicMaterial({ map: holoTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    h.position.set(Math.cos(a) * 95, 30 + (i % 2) * 14, Math.sin(a) * 95); h.lookAt(0, 20, 0); g.add(h); }
  const craftM = new THREE.MeshStandardMaterial({ color: 0x9aa6b8, metalness: 0.7, roughness: 0.3 }), lightM = new THREE.MeshBasicMaterial({ color: 0xff5a5a });
  const crafts = []; for (let i = 0; i < 12; i++) { const c = new THREE.Group(); const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.8, 3.5, 4, 8), craftM); body.rotation.z = Math.PI / 2; c.add(body);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), i % 3 ? new THREE.MeshBasicMaterial({ color: 0x8fe8ff }) : lightM); l.position.x = -2.4; c.add(l);
    c.userData = { r: 60 + rnd() * 160, y: 15 + rnd() * 60, s: (0.03 + rnd() * 0.05) * (rnd() < 0.5 ? 1 : -1), a: rnd() * TAU }; g.add(c); crafts.push(c); }
  ctx.onUpdate((dt) => { for (const c of crafts) { const u = c.userData; u.a += u.s * dt; c.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * u.r); c.rotation.y = -u.a + (u.s > 0 ? -Math.PI / 2 : Math.PI / 2); } });
  ctx.camShift = { hub: [9, 15, -32] }; ctx.floodScale = 0.45; ctx.masts = false;   // the platform's own lights; no poles on it
}

export const VENUES = {
  park: { name: 'City park', level: 1, blurb: 'Families on the lawn, lamps along the walk', build: park },
  mall: { name: 'The mall', level: 2, blurb: 'The atrium, food court all round', build: mall },
  ship: { name: 'Cruise ship', level: 3, blurb: 'On the top deck, out at sea', build: ship },
  city: { name: 'Future city', level: 4, blurb: 'A platform high above the city', build: city },
};
export const VENUE_ORDER = ['park', 'mall', 'ship', 'city'];
export { skyDome };
