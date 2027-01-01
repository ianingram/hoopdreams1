/* ==== venues: the ring is the same everywhere; the place around it changes. Each venue builds its own group of
   things around the slab (which reaches 18.4 m from the centre, and 26 m along the pitching strip) and sets the sky,
   the light and the ground. Unlocked as the player's level rises. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
function canvasTex(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; }
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const clearOfStrip = (x, z, pad = 4) => { // keep things off the pitching strip (from (-14.3, 4.7) to (-27.4, 8.9), 10.7 m wide)
  const ax = -14.31, az = 4.65, bx = -27.4, bz = 8.9, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), px = ax + dx * t, pz = az + dz * t; return Math.hypot(x - px, z - pz) > 5.35 + pad; };

function skyDome(top, bottom, glow) {
  /* (31 Dec, Ian: "we have the active sky where the sun goes down and the sky changes colors, we can use this here") The
     active sky of Moon Racer's grounds: the zenith and horizon colours and the glow round the sun all follow the sun's
     height (daylight.js, SKY_KF), the glow gathered toward the sun itself, gold and rose low in the west at sunset. A
     painted sky can lie in the dome too: its clouds keep their painted shapes and the active sky relights them, each colour
     by the ratio of the sky now to the day sky at that spot, so the clouds by the setting sun burn and those opposite go
     grey-blue; the band turns so its painted sun stands where the real sun is. */
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(bottom) }, g: { value: new THREE.Color(glow || bottom) }, gk: { value: 0 }, sd: { value: new THREE.Vector3(0, 1, 0) },
      da: { value: new THREE.Color(top) }, db: { value: new THREE.Color(bottom) },
      pt: { value: null }, pk: { value: 0 }, pz: { value: 0.07 }, ps: { value: 0.97 }, pu: { value: 0 }, saz: { value: 0 } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 a, b, g, da, db, sd; uniform sampler2D pt; uniform float gk, pk, pz, ps, pu, saz; varying vec3 p;
      vec3 grad(vec3 Z, vec3 H, float el) { return el > 0.0 ? mix(H, Z, pow(clamp(el / 1.4, 0.0, 1.0), 0.45)) : H * 0.85; }
      void main(){ float el = asin(clamp(p.y, -1., 1.)); vec3 c = grad(a, b, el);
        if (gk > 0.001) { float s = max(dot(p, sd), 0.0); c += g * gk * (pow(s, 7.0) * 0.8 + pow(s, 90.0) * 1.2) * (1.0 - smoothstep(0.0, 0.8, el)); }
        if (pk > 0.0) { float v = pz + el / ps;
          if (v > 0.0 && v < 1.0) { float u = fract((atan(p.x, -p.z) - saz) / 6.2831853 + pu);
            vec3 paint = texture2D(pt, vec2(u, v)).rgb, ratio = c / max(grad(da, db, el), vec3(0.03));
            float k = pk * smoothstep(1.0, 0.8, v) * smoothstep(-0.02, 0.01, el); c = mix(c, paint * ratio, k); } }
        gl_FragColor = vec4(c, 1.); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), m); s.renderOrder = -2; return s;
}
/* lay a painted sky band in the dome: file, the band's horizon (texture v from the bottom), its height in radians, and
   where across it the painted sun stands */
const AFTERNOON = { file: 'sky/afternoon.jpg', hz: 1 - 590 / 633, span: 633 / 4096 * TAU, sunU: 0.8 };   // the Cape's afternoon (Moon Racer cape-sky-afternoon.jpg)
function paintedSky(ctx, o = AFTERNOON) { skyPaint(ctx.skyMesh(), ctx.asset(o.file), o); }
function skyPaint(sky, url, o) { new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;   /* no mips: where the band wraps they left a dashed hairline up the sky */
  const U = sky.material.uniforms; U.pt.value = t; U.pz.value = o.hz; U.ps.value = o.span; U.pu.value = o.sunU; U.pk.value = 1; }); }

/* ---------------------------------------------------------------- the city park */
function park(ctx) {
  const g = ctx.group; ctx.sky(0x7fb2e0, 0xdbe9f3); ctx.light({ hemi: 1.35, sun: 2.4, sunPos: [-22, 40, 26], fog: [0xdbe9f3, 70, 320], exposure: 1 }); paintedSky(ctx); ctx.ringside = 'park';   // the park keeps park benches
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

/* ---- planting from models (31 Dec 2026): each model is loaded once (meshopt and webp allowed) and set out as instanced
   meshes, one draw per part however many are planted. list: [{ p: [x, y, z], h (height in m), r (turn) }]. A model
   made for the far distance (Verona's trees carry a "far" card tree) keeps only its near tree; unlit materials are lit. */
const GLB = {}, gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function glb(url) { return GLB[url] || (GLB[url] = new Promise((ok, no) => gltfLoader.load(url, ok, undefined, no))); }
function plant(ctx, file, list, opt = {}) {
  const g = ctx.group;
  return glb(ctx.asset(file)).then(gl => { if (!g.parent && !ctx.group.parent) return;
    const root = gl.scene; root.updateMatrixWorld(true); const box = new THREE.Box3(); const parts = [];
    root.traverse(o => { if (!o.isMesh || /far/i.test(o.name) || /far/i.test(o.parent && o.parent.name || '')) return; parts.push(o); box.expandByObject(o); });
    const size = box.getSize(new THREE.Vector3()), foot = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
    const M = new THREE.Matrix4(), S = new THREE.Matrix4(), T = new THREE.Matrix4();
    for (const part of parts) {
      let mat = part.material; if (mat.isMeshBasicMaterial) mat = new THREE.MeshLambertMaterial({ map: mat.map, color: mat.color, transparent: mat.transparent, alphaTest: mat.alphaTest, side: mat.side });
      if (opt.tint) { mat = mat.clone(); mat.color.multiply(new THREE.Color(opt.tint)); }
      let geo = part.geometry; if (!geo.attributes.normal && !mat.isMeshBasicMaterial) { geo = geo.clone(); geo.computeVertexNormals(); }
      const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = !!opt.shadow; im.receiveShadow = false; im.frustumCulled = false;
      list.forEach((it, i) => { const k = (it.h || opt.h || size.y) / size.y;
        T.makeTranslation(-foot.x, -foot.y, -foot.z); S.makeRotationY(it.r || 0).scale(new THREE.Vector3(k, k, k)); M.makeTranslation(...it.p).multiply(S).multiply(T).multiply(part.matrixWorld);
        im.setMatrixAt(i, M); });
      im.instanceMatrix.needsUpdate = true; g.add(im); }
    return size; }).catch(e => console.log('[hoop dreams] no ' + file + ': ' + e.message));
}

/* ---------------------------------------------------------------- the cruise ship */
function ship(ctx) {
  const g = ctx.group; ctx.sky(0x3f7fc8, 0xf2d7b0, 0xffc58a); ctx.light({ hemi: 1.1, hemiSky: 0xcfe2ff, hemiGround: 0x6a7f99, sun: 2.6, sunColor: 0xffe1b8, sunPos: [-40, 28, -30], fog: [0xd9cfc0, 900, 8000], exposure: 1.02 }); paintedSky(ctx);
  const W = 72, L = 150, deckY = 0; ctx.far = 11000;   // the sea runs out to the horizon, and the harbour round it
  // teak deck
  ctx.ground(0xb78a5c, canvasTex(512, 512, (q, w, h) => { q.fillStyle = '#b5885a'; q.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { q.fillStyle = `rgba(${120 + rnd() * 40},${80 + rnd() * 30},${45 + rnd() * 20},.35)`; q.fillRect(0, y, w, 14); q.fillStyle = 'rgba(40,28,18,.8)'; q.fillRect(0, y + 14, w, 2); }
    for (let i = 0; i < 60; i++) { q.fillStyle = 'rgba(40,28,18,.6)'; q.fillRect(rnd() * w, Math.floor(rnd() * 32) * 16, 2, 14); } }, [40, 70]), 0.0, { w: W, l: L });
  /* ---- the hull (1 Jan 2027, Ian: "let's work on the cruiser we are on"). The sports deck is the top of a real cruise
     ship now: the hull falls 40 m to the sea, its sides flaring out to the deck and its bow raked forward, twelve decks of
     balconies down the sides, two rows of portholes below them, a gold line and the navy boot-topping at the water.
     The bow itself is solid white with its hawse pipes. The hull is lofted from the deck's outline to a narrower,
     shorter waterline. */
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 }), navy = new THREE.MeshStandardMaterial({ color: 0x1d2f55, roughness: 0.5 });
  const hullShape = new THREE.Shape(); hullShape.moveTo(-W / 2, -L / 2 + 10); hullShape.lineTo(-W / 2, L / 2 - 6); hullShape.quadraticCurveTo(-W / 2, L / 2, -W / 2 + 6, L / 2); hullShape.lineTo(W / 2 - 6, L / 2);
  hullShape.quadraticCurveTo(W / 2, L / 2, W / 2, L / 2 - 6); hullShape.lineTo(W / 2, -L / 2 + 10); hullShape.quadraticCurveTo(W / 2, -L / 2 - 20, 0, -L / 2 - 46); hullShape.quadraticCurveTo(-W / 2, -L / 2 - 20, -W / 2, -L / 2 + 10);
  const SEA = -40, HULLN = 480, top = hullShape.getSpacedPoints(HULLN);
  const waterAt = p => { const bow = Math.max(0, (-L / 2 + 10 - p.y) / 56);   // the waterline: 4% narrower, and the bow drawn back (raked) up to 14 m
    return new THREE.Vector2(p.x * (0.955 - bow * 0.25), p.y + bow * bow * 14 + (p.y > L / 2 - 8 ? -1.5 : 0)); };
  const bay = 6;   // one balcony bay across
  const sideTex = canvasTex(256, 1024, (q, w, h) => { const Y = y => h - (y + 40) / 40 * h;   // y in metres from the sea (-40) to the deck (0)
    q.fillStyle = '#f4f4f2'; q.fillRect(0, 0, w, h);
    q.fillStyle = '#1d2f55'; q.fillRect(0, Y(-36.2), w, h - Y(-36.2));   // the boot-topping
    q.fillStyle = '#c9a24a'; q.fillRect(0, Y(-35.6), w, Y(-35.9) - Y(-35.6) + 3);   // the gold line
    q.fillStyle = '#20374f'; for (const yy of [-33.6, -31.2]) for (let x = 20; x < w; x += 64) { q.beginPath(); q.arc(x, Y(yy), 7, 0, 7); q.fill(); q.beginPath(); q.arc(x + 32, Y(yy), 7, 0, 7); q.fill(); }
    for (let d = 0; d < 9; d++) { const y0 = -28.6 + d * 2.95, yt = Y(y0 + 2.5), yb = Y(y0);
      q.fillStyle = '#2b4a63'; q.fillRect(0, yt, w, yb - yt);                                           // the balcony doors
      q.fillStyle = 'rgba(160,205,230,.55)'; q.fillRect(0, Y(y0 + 1.05), w, Y(y0) - Y(y0 + 1.05));     // the glass balustrade
      q.fillStyle = '#f4f4f2'; q.fillRect(0, Y(y0 + 1.1), w, 4); q.fillRect(0, yb - 5, w, 6);          // its rail and the slab
      q.fillStyle = '#eceae4'; q.fillRect(0, yt, 10, yb - yt); q.fillRect(w / 2 - 5, yt, 10, yb - yt); } // the partitions
    q.fillStyle = '#1d2f55'; q.fillRect(0, Y(-1.6), w, 6); });
  sideTex.wrapS = THREE.RepeatWrapping;
  const bowTex = canvasTex(256, 1024, (q, w, h) => { const Y = y => h - (y + 40) / 40 * h; q.fillStyle = '#f4f4f2'; q.fillRect(0, 0, w, h);
    q.fillStyle = '#1d2f55'; q.fillRect(0, Y(-36.2), w, h - Y(-36.2)); q.fillStyle = '#c9a24a'; q.fillRect(0, Y(-35.6), w, Y(-35.9) - Y(-35.6) + 3); q.fillStyle = '#1d2f55'; q.fillRect(0, Y(-1.6), w, 6); });
  bowTex.wrapS = THREE.RepeatWrapping;
  { const pos = [], uv = [], idx = [], groups = [[], []]; let run = 0;
    const BOWZ = -L / 2 + 8;
    for (let i = 0; i <= HULLN; i++) { const p = top[i % HULLN], w = waterAt(p); if (i) run += Math.hypot(p.x - top[i - 1].x, p.y - top[(i - 1) % HULLN].y);
      pos.push(p.x, 0, p.y, w.x, SEA, w.y, w.x, SEA - 8, w.y); uv.push(run / bay, 1, run / bay, 0, run / bay, -0.2); }
    for (let i = 0; i < HULLN; i++) { const a = i * 3, b = (i + 1) * 3, bowQ = top[i].y < BOWZ && top[i + 1 === HULLN ? 0 : i + 1].y < BOWZ ? 1 : 0;
      groups[bowQ].push(a, b, a + 1, b, b + 1, a + 1, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex([...groups[0], ...groups[1]]); geo.addGroup(0, groups[0].length, 0); geo.addGroup(groups[0].length, groups[1].length, 1); geo.computeVertexNormals();
    const hull = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.45, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ map: bowTex, roughness: 0.45, side: THREE.DoubleSide })]);
    hull.castShadow = true; hull.receiveShadow = true; g.add(hull);
    // the hawse pipes either side of the stem, and the name on the bow
    const hawse = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.6 });
    for (const sx of [-1, 1]) { const zz = -L / 2 - 30, x0 = waterAt(new THREE.Vector2(0, zz)).x; const ring = new THREE.Mesh(new THREE.CircleGeometry(0.9, 18), hawse); const p = top.reduce((b, q) => (Math.sign(q.x) === sx && Math.abs(q.y - zz) < Math.abs(b.y - zz) ? q : b), top[0]);
      ring.position.set(p.x * 0.985, -9, p.y + 0.5); ring.lookAt(p.x * 3, -9, p.y - 2); g.add(ring); }
    const name = canvasTex(1024, 128, (q, w, h) => { q.fillStyle = '#1d2f55'; q.font = 'bold 86px Georgia, serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('HOOP DREAMS', w / 2, h / 2 + 4); });
    for (const sx of [-1, 1]) { const zz = -L / 2 - 6, p = top.reduce((b, q) => (Math.sign(q.x) === sx && Math.abs(q.y - zz) < Math.abs(b.y - zz) ? q : b), top[0]);
      const nm = new THREE.Mesh(new THREE.PlaneGeometry(16, 2), new THREE.MeshBasicMaterial({ map: name, transparent: true })); nm.position.set(p.x + sx * 0.6, -3.6, p.y); nm.rotation.y = sx * Math.PI / 2 * 1.0 + (sx > 0 ? 0.32 : -0.32); g.add(nm); } }
  // the bow deck (beyond the teak) in white
  const bowDeck = new THREE.Mesh(new THREE.ShapeGeometry(hullShape), new THREE.MeshStandardMaterial({ color: 0xe7e4de, roughness: 0.8, side: THREE.DoubleSide })); bowDeck.rotation.x = Math.PI / 2; bowDeck.position.y = -0.03; bowDeck.receiveShadow = true; g.add(bowDeck);
  // rails all round
  const railM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.4 }), glassM = new THREE.MeshStandardMaterial({ color: 0x9fd2e8, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
  const pts = hullShape.getSpacedPoints(160); const rp = pts.map(p => new THREE.Vector3(p.x, 1.1, p.y));
  const railTube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp, true), 400, 0.05, 6, true), railM); g.add(railTube);
  for (let i = 0; i < rp.length; i += 2) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), railM); post.position.set(rp[i].x, 0.55, rp[i].z); g.add(post); }
  /* ---- the superstructure aft: a glass-fronted lounge on the sports deck looking forward over the ring, four decks of
     cabins stepping back above it with a terrace in front of each, the bridge on top with its wraparound windows and
     wings out over both sides, the radar mast, and a raked red funnel with its hood and the HOOP DREAMS logo. */
  { const Z1 = L / 2 - 1.5, tierM = (tex) => [new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })];
    const winTex = canvasTex(256, 128, (q, w, h) => { q.fillStyle = '#f4f4f2'; q.fillRect(0, 0, w, h); q.fillStyle = '#27445c'; q.fillRect(0, 28, w, 66); q.fillStyle = 'rgba(170,210,235,.6)'; q.fillRect(0, 70, w, 24);
      q.fillStyle = '#f4f4f2'; for (let x = 0; x < w; x += 64) q.fillRect(x, 28, 6, 66); q.fillRect(0, 94, w, 5); }, null);
    winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping; winTex.repeat.set(1 / 6, 1 / 3.2);
    const glassTex = canvasTex(256, 256, (q, w, h) => { const gr = q.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3e6683'); gr.addColorStop(1, '#1f3b52'); q.fillStyle = gr; q.fillRect(0, 0, w, h);
      q.fillStyle = 'rgba(255,255,255,.15)'; q.fillRect(0, 20, w, 30); q.fillStyle = '#e8e8e4'; for (let x = 0; x < w; x += 64) q.fillRect(x, 0, 5, h); q.fillRect(0, 0, w, 10); q.fillRect(0, h - 10, w, 10); }, null);
    glassTex.wrapS = glassTex.wrapT = THREE.RepeatWrapping; glassTex.repeat.set(1 / 4, 1 / 4.6);
    const tier = (w, zf, y0, h, tex, bulge = 6) => { const s = new THREE.Shape(); s.moveTo(-w / 2, Z1); s.lineTo(-w / 2, zf + bulge); s.quadraticCurveTo(-w / 2, zf, 0, zf); s.quadraticCurveTo(w / 2, zf, w / 2, zf + bulge); s.lineTo(w / 2, Z1); s.lineTo(-w / 2, Z1);
      const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 16 }); geo.rotateX(Math.PI / 2); geo.translate(0, y0 + h, 0);
      const m = new THREE.Mesh(geo, tierM(tex)); m.castShadow = true; m.receiveShadow = true; g.add(m);
      const lip = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false, curveSegments: 16 }).rotateX(Math.PI / 2).translate(0, y0 + h + 0.25, 0).scale(1.02, 1, 1), white); g.add(lip); return s; };
    tier(W - 6, 36, 0, 4.6, glassTex, 8);                       // the lounge, glass all round, looking over the ring
    for (let d = 0; d < 4; d++) tier(W - 10 - d * 6, 40 + d * 3.2, 4.85 + d * 3.45, 3.2, winTex, 6);
    // terrace rails along each step
    for (let d = 0; d < 4; d++) { const w = W - 6 - d * 6 + 0.2, zf = 36 + d * 3.2 - 0.3, y = 4.85 + d * 3.45 + 1.05;
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-w / 2, y, zf + 6), new THREE.Vector3(0, y, zf - 6), new THREE.Vector3(w / 2, y, zf + 6));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.05, 6, false), railM)); }
    // the bridge: a deck of dark wraparound windows, its wings reaching out past both sides
    const bY = 4.85 + 4 * 3.45, bridgeTex = canvasTex(256, 128, (q, w, h) => { q.fillStyle = '#f4f4f2'; q.fillRect(0, 0, w, h); q.fillStyle = '#16232f'; q.fillRect(0, 30, w, 56); q.fillStyle = '#f4f4f2'; for (let x = 0; x < w; x += 42) q.fillRect(x, 30, 4, 56); }, null);
    bridgeTex.wrapS = bridgeTex.wrapT = THREE.RepeatWrapping; bridgeTex.repeat.set(1 / 4, 1 / 3.2);
    tier(30, 53, bY, 3.2, bridgeTex, 4);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(W + 4, 3.0, 5), white); wing.position.set(0, bY + 1.5, 56); wing.castShadow = true; g.add(wing);
    const paneM = new THREE.MeshStandardMaterial({ color: 0x16232f, roughness: 0.15, metalness: 0.4 });
    for (const dz of [-2.52, 2.52]) { const band = new THREE.Mesh(new THREE.BoxGeometry(W + 3.6, 1.3, 0.05), paneM); band.position.set(0, bY + 1.7, 56 + dz); g.add(band); }
    for (const sx of [-1, 1]) { const end = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.3, 4.6), paneM); end.position.set(sx * (W / 2 + 2.02), bY + 1.7, 56); g.add(end); }
    const wingTop = new THREE.Mesh(new THREE.BoxGeometry(W + 4.4, 0.3, 5.4), white); wingTop.position.set(0, bY + 3.1, 56); g.add(wingTop);
    // the radar mast
    const mastM = new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.4, metalness: 0.3 });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 9, 10), mastM); mast.position.set(0, bY + 3.2 + 4.5, 60); g.add(mast);
    const yard = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 0.3), mastM); yard.position.set(0, bY + 10.5, 60); g.add(yard);
    for (const sx of [-1, 1]) { const dome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), mastM); dome.position.set(sx * 3.2, bY + 11.6, 60); g.add(dome); }
    const radar = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 0.6), new THREE.MeshStandardMaterial({ color: 0x222222 })); radar.position.set(0, bY + 12.7, 60); g.add(radar);
    ctx.onUpdate((dt) => { radar.rotation.y += dt * 1.6; });
    // the funnel: an elliptical stack raked aft, red with a white band and the logo, its black top and a flared hood
    const logo = canvasTex(1024, 256, (q, w, h) => { q.fillStyle = '#c8323c'; q.fillRect(0, 0, w, h); q.fillStyle = '#f4f4f2'; q.fillRect(0, 18, w, 14); q.fillRect(0, h - 32, w, 14);
      q.font = 'bold 74px system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; for (const cx of [w * 0.25, w * 0.75]) { q.fillText('HOOP DREAMS', cx, h / 2); } });
    logo.wrapS = THREE.RepeatWrapping; logo.offset.x = 0.125;   // each name centred on a side of the stack
    const fun = new THREE.Group(); fun.position.set(0, bY + 3.2, 66); fun.rotation.x = 0.16; g.add(fun);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.6, 13, 32, 1, false), [new THREE.MeshStandardMaterial({ map: logo, roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: 0xc8323c }), new THREE.MeshStandardMaterial({ color: 0xc8323c })]);
    stack.scale.z = 1.7; stack.position.y = 6.5; stack.castShadow = true; fun.add(stack);
    const black = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.6 });
    const topB = new THREE.Mesh(new THREE.CylinderGeometry(3.65, 3.6, 2, 32), black); topB.scale.z = 1.7; topB.position.y = 14; fun.add(topB);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 3.7, 0.6, 32), black); hood.scale.z = 1.75; hood.position.y = 15.2; fun.add(hood);
    for (const sx of [-0.8, 0.8]) { const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.6, 12), black); pipe.position.set(sx, 16.4, 0.6); fun.add(pipe); }
  }
  // the lifeboats: eight a side, in their davits halfway down the hull, under the promenade
  const boat = new THREE.MeshStandardMaterial({ color: 0xf28a1e, roughness: 0.5 }), boatTop = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 }), davM = new THREE.MeshStandardMaterial({ color: 0xdedcd6, roughness: 0.5 });
  for (const sx of [-1, 1]) for (let i = 0; i < 8; i++) { const z = 52 - i * 11, xo = sx * (W / 2 * 0.99 + 1.6);
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 7, 6, 12), boat); b.rotation.x = Math.PI / 2; b.scale.set(1, 1, 0.75); b.position.set(xo, -17, z); g.add(b);
    const c = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 7.6), boatTop); c.position.set(xo, -15.9, z); g.add(c);
    for (const dz of [-3.4, 3.4]) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.2, 0.4), davM); d.position.set(sx * (W / 2 * 0.99 + 0.5), -15, z + dz); g.add(d); } }
  const pool = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 22), new THREE.MeshStandardMaterial({ color: 0x3fb7d8, roughness: 0.1, metalness: 0.2 })); pool.position.set(0, 0.16, -50); g.add(pool);
  const poolRim = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.28, 23.4), white); poolRim.position.set(0, 0.12, -50); g.add(poolRim);
  /* the pool deck: teak sun loungers with white cushions and rolled navy towels, a parasol between each pair, and a
     water slide that spirals down from a tower off the pool's forward end and splashes in */
  { const teakL = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.5 }), cushL = new THREE.MeshStandardMaterial({ color: 0xf8f6f0, roughness: 0.9 }), towelL = new THREE.MeshStandardMaterial({ color: 0x24406e, roughness: 0.9 });
    const lounger = mergeGeometries([new THREE.BoxGeometry(0.72, 0.08, 1.35).translate(0, 0.32, 0.25), new THREE.BoxGeometry(0.72, 0.08, 0.75).rotateX(-0.75).translate(0, 0.55, -0.62),
      ...[[-0.3, 0.8], [0.3, 0.8], [-0.3, -0.35], [0.3, -0.35]].map(([x, z]) => new THREE.BoxGeometry(0.06, 0.3, 0.06).translate(x, 0.15, z))]);
    const cushion = mergeGeometries([new THREE.BoxGeometry(0.66, 0.08, 1.3).translate(0, 0.4, 0.25), new THREE.BoxGeometry(0.66, 0.08, 0.72).rotateX(-0.75).translate(0, 0.62, -0.56)]);
    const towelG = new THREE.CylinderGeometry(0.09, 0.09, 0.6, 10).rotateZ(Math.PI / 2).translate(0, 0.52, 0.85);
    const spots = []; for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) spots.push([sx * 10.8, -60 + i * 4]);
    for (const [geo, mat] of [[lounger, teakL], [cushion, cushL], [towelG, towelL]]) { const im = new THREE.InstancedMesh(geo, mat, spots.length), M = new THREE.Matrix4();
      spots.forEach(([x, z], i) => { M.makeRotationY(x > 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(x, 0, z); im.setMatrixAt(i, M); }); im.castShadow = true; g.add(im); }
    // parasols between the pairs
    const canopy = new THREE.ConeGeometry(1.5, 0.55, 8, 1, true), pole = new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8);
    const canM = new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.9, side: THREE.DoubleSide }), poleM = new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.4, metalness: 0.5 });
    const ps = []; for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) ps.push([sx * 12.3, -58 + i * 8]);
    for (const [geo, mat, y] of [[canopy, canM, 2.55], [pole, poleM, 1.25]]) { const im = new THREE.InstancedMesh(geo, mat, ps.length), M = new THREE.Matrix4(); ps.forEach(([x, z], i) => { M.makeTranslation(x, y, z); im.setMatrixAt(i, M); }); im.castShadow = true; g.add(im); }
    const fringe = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.5, 1.5, 0.12, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0x24406e, side: THREE.DoubleSide }), ps.length);
    { const M = new THREE.Matrix4(); ps.forEach(([x, z], i) => { M.makeTranslation(x, 2.22, z); fringe.setMatrixAt(i, M); }); g.add(fringe); }
    // the water slide: a tower of white steel with a stair, and a blue tube spiralling down into the pool's forward end
    const tx = -13, tz = -70, TH = 9.5, steelS = new THREE.MeshStandardMaterial({ color: 0xf2f2ef, roughness: 0.4, metalness: 0.4 });
    const tower = mergeGeometries([...[[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].map(([x, z]) => new THREE.BoxGeometry(0.2, TH + 1.1, 0.2).translate(x, (TH + 1.1) / 2, z)),
      new THREE.BoxGeometry(3, 0.2, 3).translate(0, TH, 0), ...[0, 1, 2, 3].map(k => new THREE.BoxGeometry(3, 0.08, 0.08).translate(0, TH + 1.05, (k < 2 ? -1 : 1) * 1.45).rotateY(k % 2 ? Math.PI / 2 : 0)),
      ...Array.from({ length: 24 }, (_, k) => new THREE.BoxGeometry(1.0, 0.08, 0.35).translate(2.0, 0.2 + k * (TH / 24), -1.35 + (k / 24) * 2.7))]);
    const tw = new THREE.Mesh(tower, steelS); tw.position.set(tx, 0, tz); tw.castShadow = true; g.add(tw);
    const path = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * Math.PI * 3.2, r = 4.2 * (1 - t * 0.35);
      path.push(new THREE.Vector3(tx + 1.5 + Math.cos(a) * r * (1 - t) + t * (0 - tx - 1.5), TH - 0.2 - t * (TH - 0.9), tz + Math.sin(a) * r * (1 - t) + t * (-59.5 - tz))); }
    const slide = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 240, 0.62, 16, false), new THREE.MeshStandardMaterial({ color: 0x2f8fd8, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.88, side: THREE.DoubleSide }));
    slide.castShadow = true; g.add(slide);
    const legs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 6), steelS, 12), M = new THREE.Matrix4();
    for (let k = 0; k < 12; k++) { const p = path[4 + k * 4]; M.makeScale(1, p.y, 1).setPosition(p.x, p.y / 2, p.z); legs.setMatrixAt(k, M); } g.add(legs); }
  // the open sea
  const sea = new THREE.Mesh(new THREE.CircleGeometry(10000, 96), new THREE.ShaderMaterial({ fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, deep: { value: new THREE.Color(0x1b4f7a) }, shallow: { value: new THREE.Color(0x3d86b0) }, sun: { value: new THREE.Color(0xffe3b5) } }]),
    vertexShader: '#include <fog_pars_vertex>\nvarying vec3 wp; void main(){ vec4 w = modelMatrix*vec4(position,1.); wp = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition; \n#include <fog_vertex>\n}',
    fragmentShader: '#include <fog_pars_fragment>\nuniform float t; uniform vec3 deep; uniform vec3 shallow; uniform vec3 sun; varying vec3 wp; void main(){ float w = sin(wp.x*.08+t*.9)*.5+sin(wp.z*.11-t*1.3)*.5+sin((wp.x+wp.z)*.23+t*1.7)*.25; vec3 c = mix(deep, shallow, .5+.25*w); float d = length(wp.xz); float glint = pow(max(0.,w),6.)*smoothstep(200.,40.,abs(wp.x+wp.z*0.6+d*0.2-60.))*0.0; gl_FragColor = vec4(c + sun*glint,1.); \n#include <fog_fragment>\n}' }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = SEA; g.add(sea);
  ctx.onUpdate((dt, t) => { sea.material.uniforms.t.value = t; });
  /* ---- New York Harbor (1 Jan 2027, Ian chose it as the coast to sail past). The ship lies in the Upper Bay between
     Liberty and Governors Island, bow to the north: Lower Manhattan's towers ahead, the Statue of Liberty off the port
     quarter, Brooklyn to starboard. The ground is the aerial picture with its water cut away (tools/bakeharbor.py), the
     buildings are NYC's 3-D Building Model, the statue stands on its real pedestal. */
  { const HY = SEA + 1.4, L2 = new THREE.TextureLoader(), hg = new THREE.Group(); hg.rotation.y = 0.54; g.add(hg);   // turned so the bow heads NNE, at Lower Manhattan
    const gt = L2.load(ctx.asset('harbor/harbor-ground.jpg')); gt.colorSpace = THREE.SRGBColorSpace; gt.anisotropy = 8; const at = L2.load(ctx.asset('harbor/harbor-land.png'));
    const gm = new THREE.MeshLambertMaterial({ map: gt, alphaMap: at, alphaTest: 0.5 }); ctx.dayTint.push([gm, 0xffffff, 0x20263a]);
    const land = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000), gm); land.rotation.x = -Math.PI / 2; land.position.y = HY; land.receiveShadow = false; hg.add(land);
    fetch(ctx.asset('harbor/harbor.bin')).then(r => r.arrayBuffer()).then(buf => { if (!g.parent) return;
      const dv = new DataView(buf), n = dv.getInt32(0, true); let o = 4; const S = CITY_SKINS.map(() => ({ pos: [], nrm: [], uv: [], idx: [] })), RF = { pos: [], idx: [] };
      for (let i = 0; i < n; i++) { const sk = dv.getUint8(o), k = dv.getUint8(o + 1), h = dv.getUint16(o + 2, true) / 10, lift = dv.getInt16(o + 4, true) / 10; o += 6;
        const xs = [], zs = []; for (let j = 0; j < k; j++) { xs.push(dv.getInt16(o, true) / 5); zs.push(-dv.getInt16(o + 2, true) / 5); o += 4; }
        const top = HY + h, bot = HY + lift - 0.5, [tw, th] = CITY_TILES[sk], B = S[sk]; let run = 0;
        for (let j = 0; j < k; j++) { const j2 = (j + 1) % k, L1 = Math.hypot(xs[j2] - xs[j], zs[j2] - zs[j]); if (L1 < 0.05) continue; const nx = -(zs[j2] - zs[j]) / L1, nz = (xs[j2] - xs[j]) / L1, v0 = B.pos.length / 3;
          B.pos.push(xs[j], bot, zs[j], xs[j2], bot, zs[j2], xs[j2], top, zs[j2], xs[j], top, zs[j]); for (let q = 0; q < 4; q++) B.nrm.push(nx, 0, nz);
          const vb = (bot - HY) / th, vt = (top - HY) / th; B.uv.push(run / tw, vb, (run + L1) / tw, vb, (run + L1) / tw, vt, run / tw, vt); B.idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); run += L1; }
        const tri = THREE.ShapeUtils.triangulateShape(xs.map((x, j) => new THREE.Vector2(x, zs[j])), []), v0 = RF.pos.length / 3; for (let j = 0; j < k; j++) RF.pos.push(xs[j], top, zs[j]); for (const t of tri) RF.idx.push(v0 + t[0], v0 + t[2], v0 + t[1]); }
      const TL = new THREE.TextureLoader();
      CITY_SKINS.forEach((name, i) => { const B = S[i]; if (!B.idx.length) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(B.nrm, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); geo.setIndex(B.idx);
        const map = TL.load(ctx.asset('city/fac/' + name + '.webp')); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; const win = TL.load(ctx.asset('city/fac/' + name + '-win.webp')); win.wrapS = win.wrapT = THREE.RepeatWrapping;
        const m = new THREE.MeshLambertMaterial({ map, emissive: 0xffd9a0, emissiveMap: win, emissiveIntensity: 0 }); m.userData.night = 0.5; ctx.lamps.push(m); const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; hg.add(mesh); });
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(RF.pos, 3)); rg.setIndex(RF.idx); rg.computeVertexNormals(); const roofM = new THREE.MeshLambertMaterial({ color: 0x74777c }); ctx.dayTint.push([roofM, 0x7c8086, 0x1a1d26]); const roofs = new THREE.Mesh(rg, roofM); roofs.frustumCulled = false; hg.add(roofs);
      console.log('[hoop dreams] the harbour: ' + n + ' buildings'); }).catch(e => console.log('[hoop dreams] no harbour: ' + e.message));
    // the Statue of Liberty on her pedestal (the model gives the pedestal and the star fort, 43 m): the robed figure,
    // the raised torch in her right hand, the tablet in her left, the crown; in weathered copper
    const cu = new THREE.MeshStandardMaterial({ color: 0x78a892, roughness: 0.7, metalness: 0.2 }), px = -1213, pz = 199, py = HY + 47;
    // Fort Wood's eleven-pointed star, and the granite pedestal on it
    const granite = new THREE.MeshStandardMaterial({ color: 0xbdb4a4, roughness: 0.85 }), star = new THREE.Shape();
    for (let k = 0; k < 22; k++) { const a = k / 22 * TAU, r = k % 2 ? 34 : 52; (k ? star.lineTo : star.moveTo).call(star, Math.cos(a) * r, Math.sin(a) * r); }
    const fort = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 8, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 8, 0), granite); fort.position.set(px, HY, pz); hg.add(fort);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 20, 39, 4, 1), granite); ped.rotation.y = Math.PI / 4; ped.position.set(px, HY + 8 + 19.5, pz); hg.add(ped);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(15.5, 15.5, 2, 4, 1), granite); cap.rotation.y = Math.PI / 4; cap.position.set(px, HY + 46.5, pz); hg.add(cap);
    const lib = new THREE.Group(); lib.position.set(px, py, pz); lib.rotation.y = Math.PI * 0.8; hg.add(lib);   // she faces the Narrows, south-east
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 6.0, 30, 14), cu); robe.position.y = 15; lib.add(robe);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.2, 6, 14), cu); chest.position.y = 33; lib.add(chest);
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 10), cu); head.position.y = 38.5; lib.add(head);
    for (let k = 0; k < 7; k++) { const a = -1.2 + k * 0.4, ray = new THREE.Mesh(new THREE.ConeGeometry(0.35, 3.4, 5), cu); ray.position.set(Math.sin(a) * 2.6, 40.4, Math.cos(a) * 2.6); ray.rotation.set(Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9); lib.add(ray); }
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 13, 8), cu); arm.position.set(3.4, 41, 0); arm.rotation.z = -0.12; lib.add(arm);
    const torch = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.6, 2.4, 10), cu); torch.position.set(4.2, 48, 0); lib.add(torch);
    const flameM = new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb040, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.2 }); flameM.userData.night = 3; ctx.lamps.push(flameM);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.6, 10), flameM); flame.position.set(4.2, 50.4, 0); lib.add(flame);
    const tablet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 7, 4.5), cu); tablet.position.set(-3.6, 28, 1.2); tablet.rotation.z = 0.2; lib.add(tablet);
  }
  /* ---- the bow wave and the wake: foam drawn on the sea, a white bone in the ship's teeth and a long spreading V of
     churned water astern, moving with the ship's way */
  { const foam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 } }]),
      vertexShader: '#include <fog_pars_vertex>\nvarying vec2 q; void main(){ q = position.xy; vec4 mvPosition = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `#include <fog_pars_fragment>
        uniform float t; varying vec2 q;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float z = q.y, x = abs(q.x);   // the plane's y runs astern from the stern (0) to 900 m
          float spread = 14.0 + z * 0.24, band = 5.0 + z * 0.05;
          float edge = smoothstep(band, 0.0, abs(x - spread));                                   // the two arms of the V
          float core = smoothstep(16.0 + z * 0.04, 2.0, x) * exp(-z / 320.0);                      // the churned lane straight astern
          float churn = n(vec2(q.x * 0.9, z * 0.35 - t * 1.6)) * 0.55 + n(vec2(q.x * 2.6, z * 1.1 - t * 3.1)) * 0.3 + n(vec2(q.x * 6.0, z * 3.0)) * 0.15;
          float a = (edge * 0.8 + core) * smoothstep(0.42, 0.78, churn) * exp(-z / 480.0);
          a *= smoothstep(0.5, 0.42, abs(q.x) / 700.0) * smoothstep(900.0, 700.0, z);             // never the plane's own edge
          gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), clamp(a, 0., 0.7));
        #include <fog_fragment>
        }` });
    const wk = new THREE.Mesh(new THREE.PlaneGeometry(700, 900, 1, 1).translate(0, 450, 0), foam); wk.rotation.set(-Math.PI / 2, 0, Math.PI); wk.position.set(0, SEA + 0.05, L / 2 - 3); g.add(wk);   // turned so it trails astern
    const bowM = foam.clone(); bowM.uniforms = foam.uniforms;
    const bw = new THREE.Mesh(new THREE.PlaneGeometry(480, 260, 1, 1).translate(0, 130, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: foam.uniforms, vertexShader: foam.vertexShader,
      fragmentShader: foam.fragmentShader.replace('float spread = 14.0 + z * 0.24, band = 5.0 + z * 0.05;', 'float spread = 2.0 + z * 1.6, band = 3.0 + z * 0.12;').replace('exp(-z / 480.0)', 'exp(-z / 70.0)').replace('* exp(-z / 320.0);', '* 0.0;').replace('abs(q.x) / 700.0', 'abs(q.x) / 480.0').replace('smoothstep(900.0, 700.0, z)', 'smoothstep(260.0, 180.0, z)') }));
    const stem = waterAt(new THREE.Vector2(0, -L / 2 - 46)); bw.rotation.set(-Math.PI / 2, 0, Math.PI); bw.position.set(0, SEA + 0.06, stem.y + 2); g.add(bw);
    ctx.onUpdate((dt, t) => { foam.uniforms.t.value = t; }); }
  /* ---- the garden on the edge of the ship (31 Dec 2026, Ian: "build out the deck a little more, in a rooftop garden
     style ... orange trees, planters, double railings, on the edge of the ship"). A timber planter runs all along the rail
     from the stern deckhouse round the bow, orange trees in it with shrubs between, and a second railing on its deck side,
     so the trees stand between two rails. Round the pool, urns with clipped topiary; along the inner rail, festoon lights
     that come on at dusk. */
  {
    const edge = hullShape.getSpacedPoints(900).map(p => new THREE.Vector2(p.x, p.y)), n = edge.length - 1, ZMAX = L / 2 - 40;
    const at = (i, off) => { const a = edge[(i - 1 + n) % n], b = edge[(i + 1) % n], t = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
      let nx = -t.y, nz = t.x; if (nx * -edge[i].x + nz * -edge[i].y < 0) { nx = -nx; nz = -nz; }   // the normal that points in
      return [edge[i].x + nx * off, edge[i].y + nz * off]; };
    const inGarden = i => edge[i].y < ZMAX;
    // the planter: an outer wall, an inner wall, a timber cap on each, and the soil, as strips along the edge
    const P1 = 0.35, P2 = 2.55, PH = 0.85, pos = [], uv = [], idx = [], soilP = [], soilI = [], soilUV = [];
    let run = 0;
    for (let i = 0; i < n; i++) { if (!inGarden(i) || !inGarden(i + 1)) continue;
      const [ax, az] = at(i, P1), [bx, bz] = at(i + 1, P1), [cx, cz] = at(i, P2), [dx, dz] = at(i + 1, P2), L1 = Math.hypot(bx - ax, bz - az);
      for (const [x0, z0, x1, z1] of [[ax, az, bx, bz], [dx, dz, cx, cz]]) { const v0 = pos.length / 3; pos.push(x0, 0, z0, x1, 0, z1, x1, PH, z1, x0, PH, z0); uv.push(run, 0, run + L1, 0, run + L1, PH, run, PH); idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); }
      const s0 = soilP.length / 3; soilP.push(ax, PH - 0.08, az, bx, PH - 0.08, bz, dx, PH - 0.08, dz, cx, PH - 0.08, cz); soilUV.push(run / 3, 0, (run + L1) / 3, 0, (run + L1) / 3, 0.7, run / 3, 0.7); soilI.push(s0, s0 + 2, s0 + 1, s0, s0 + 3, s0 + 2); run += L1; }
    const slats = canvasTex(256, 128, (q, w, h) => { q.fillStyle = '#8a5d38'; q.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { q.fillStyle = `rgba(${90 + rnd() * 50},${55 + rnd() * 30},${30 + rnd() * 15},.5)`; q.fillRect(0, y, w, 14); q.fillStyle = 'rgba(35,22,12,.85)'; q.fillRect(0, y + 14, w, 2); } });
    slats.wrapS = slats.wrapT = THREE.RepeatWrapping; slats.repeat.set(0.5, 1.2);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setIndex(idx); wg.computeVertexNormals();
    const walls = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: slats, roughness: 0.8, side: THREE.DoubleSide })); walls.receiveShadow = true; g.add(walls);
    const grass = new THREE.TextureLoader().load(ctx.asset('garden/grass.jpg')); grass.colorSpace = THREE.SRGBColorSpace; grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(soilP, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(soilUV, 2)); sg.setIndex(soilI); sg.computeVertexNormals();
    const soil = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: grass, color: 0xb8c8a0, roughness: 1 })); soil.receiveShadow = true; g.add(soil);
    const capM = new THREE.MeshStandardMaterial({ color: 0x6e4a2c, roughness: 0.6 });
    const runs = []; { let cur = []; const start = edge.findIndex((p, i) => !inGarden(i));
      for (let k = 1; k <= n; k++) { const i = (start + k) % n; if (inGarden(i)) cur.push(i); else if (cur.length) { runs.push(cur); cur = []; } } if (cur.length) runs.push(cur); }
    for (const r of runs) for (const off of [P1, P2]) { const pts = r.map(i => { const [x, z] = at(i, off); return new THREE.Vector3(x, PH + 0.04, z); });
      const cap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length, 0.09, 4, false), capM); g.add(cap); }
    // the second railing, on the deck side of the planter: posts, a top rail and a middle one
    const RIN = 3.1;
    for (const r of runs) { const pts = (y) => r.map(i => { const [x, z] = at(i, RIN); return new THREE.Vector3(x, y, z); });
      for (const y of [1.05, 0.55]) g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts(y)), r.length, y > 1 ? 0.05 : 0.035, 6, false), railM));
      const postG = new THREE.CylinderGeometry(0.035, 0.035, 1.05, 6), posts = new THREE.InstancedMesh(postG, railM, Math.ceil(r.length / 7) + 1); let c = 0; const M = new THREE.Matrix4();
      for (let k = 0; k < r.length; k += 7) { const [x, z] = at(r[k], RIN); M.makeTranslation(x, 0.525, z); posts.setMatrixAt(c++, M); } posts.count = c; g.add(posts); }
    // and a middle rail on the ship's own railing, so both read as the same double rail
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp.map(p => new THREE.Vector3(p.x, 0.55, p.z)), true), 400, 0.035, 6, true), railM));
    // the orange trees every 4.5 m, shrubs between; festoon lights on poles along the inner rail
    const oranges = [], shrubs = [], poles = []; let acc = 0;
    for (const r of runs) { acc = 0; for (let k = 1; k < r.length; k++) { const [x0, z0] = at(r[k - 1], 1.45), [x1, z1] = at(r[k], 1.45); acc += Math.hypot(x1 - x0, z1 - z0);
        const step = Math.floor(acc / 2.25), prev = Math.floor((acc - Math.hypot(x1 - x0, z1 - z0)) / 2.25);
        if (step !== prev) { if (step % 2 === 0) oranges.push({ p: [x1, PH - 0.1, z1], h: 3.6 + rnd() * 0.8, r: rnd() * TAU }); else shrubs.push({ p: [x1, PH - 0.1, z1], h: 1.1 + rnd() * 0.4, r: rnd() * TAU });
          if (step % 4 === 1) { const [px, pz] = at(r[k], RIN + 0.15); poles.push([px, pz]); } } } }
    plant(ctx, 'garden/tree-orange.glb', oranges); plant(ctx, 'garden/tree-shrub.glb', shrubs, { tint: 0xa8c090 });
    const poleG = new THREE.CylinderGeometry(0.05, 0.06, 3.6, 8), poleM = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5, metalness: 0.5 }), pI = new THREE.InstancedMesh(poleG, poleM, poles.length), M = new THREE.Matrix4();
    poles.forEach(([x, z], i) => { M.makeTranslation(x, 1.8, z); pI.setMatrixAt(i, M); }); g.add(pI);
    const bulbs = []; const wire = [];
    for (let i = 0; i < poles.length - 1; i++) { const [ax, az] = poles[i], [bx, bz] = poles[i + 1], d = Math.hypot(bx - ax, bz - az); if (d > 14) continue;
      for (let k = 0; k <= 8; k++) { const t = k / 8, sag = Math.sin(t * Math.PI) * 0.55; bulbs.push([ax + (bx - ax) * t, 3.55 - sag, az + (bz - az) * t]); } }
    const bulbM = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffc77a, emissiveIntensity: 0, roughness: 0.3 }); bulbM.userData.night = 3.2; ctx.lamps.push(bulbM);
    const bI = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), bulbM, bulbs.length); bulbs.forEach((p, i) => { M.makeTranslation(...p); bI.setMatrixAt(i, M); }); g.add(bI);
    // round the pool: urns with clipped topiary at its corners and along the loungers
    const urns = [[-9.5, -62.5], [9.5, -62.5], [-9.5, -37.5], [9.5, -37.5], [-14, -50], [14, -50], [-24, 34], [-12, 34], [12, 34], [24, 34]].map(([x, z]) => ({ p: [x, 0, z], h: 1.0, r: rnd() * TAU }));
    plant(ctx, 'garden/urn.glb', urns).then(() => plant(ctx, 'garden/tree-cypress.glb', urns.map(u => ({ p: [u.p[0], 0.9, u.p[2]], h: 1.7, r: u.r }))));   // clipped cypress cones in the urns
  }
  /* ---- cabanas round the ring (31 Dec 2026, Ian: "this is a luxury ship ... there should be cabanas on the deck
     surrounding the circular platform behind the benches, about 10 feet"). A ring of them 3 m behind the seats, each
     open toward the ring: four teak posts, a white canvas canopy with a valance, curtains drawn along the back and half the
     sides and gathered at the front posts, a teak daybed with a white mattress and cushions, a side table with a lantern
     that is lit at night. They leave the pitching lane clear. */
  {
    const CR = 28.25, CW = 3.3, CD = 3.0, CH = 2.6;   // (Ian: "move them back 10 feet")
    const teakM = new THREE.MeshStandardMaterial({ color: 0x80532e, roughness: 0.5 }), canvasM = new THREE.MeshStandardMaterial({ color: 0xf6f2ea, roughness: 0.9, side: THREE.DoubleSide });
    const drapeM = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.95, side: THREE.DoubleSide }), matM = new THREE.MeshStandardMaterial({ color: 0xfbf8f2, roughness: 0.95 });
    const cushM = [new THREE.MeshStandardMaterial({ color: 0x1f3557, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0xe0775a, roughness: 0.9 })];
    const lampM = new THREE.MeshStandardMaterial({ color: 0xfff1d8, emissive: 0xffc27a, emissiveIntensity: 0, roughness: 0.4 }); lampM.userData.night = 2.6; ctx.lamps.push(lampM);
    const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    // folds: a curtain is a plane rippled along its width
    const drape = (w, h, folds, x, z, ry) => { const g = new THREE.PlaneGeometry(w, h, Math.max(8, folds * 6), 1); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / w * folds * Math.PI * 2) * 0.06); g.computeVertexNormals(); g.rotateY(ry); g.translate(x, 0.08 + h / 2, z); return g; };
    const posts = mergeGeometries([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => box(0.12, CH, 0.12, sx * (CW / 2 - 0.06), CH / 2, sz * (CD / 2 - 0.06))));
    const frame = mergeGeometries([box(CW, 0.1, 0.1, 0, CH, -CD / 2 + 0.05), box(CW, 0.1, 0.1, 0, CH, CD / 2 - 0.05), box(0.1, 0.1, CD, -CW / 2 + 0.05, CH, 0), box(0.1, 0.1, CD, CW / 2 - 0.05, CH, 0),
      box(CW + 0.1, 0.1, CD + 0.1, 0, 0.05, 0), box(2.3, 0.32, 1.9, 0, 0.26, -0.35), box(0.45, 0.5, 0.45, CW / 2 - 0.45, 0.35, CD / 2 - 0.55)]);
    const roof = new THREE.ConeGeometry(Math.SQRT1_2, 0.75, 4, 1); roof.rotateY(Math.PI / 4); roof.scale(CW + 0.3, 1, CD + 0.3); roof.translate(0, CH + 0.42, 0);
    const valance = mergeGeometries([box(CW + 0.3, 0.3, 0.02, 0, CH - 0.05, CD / 2 + 0.15), box(CW + 0.3, 0.3, 0.02, 0, CH - 0.05, -CD / 2 - 0.15), box(0.02, 0.3, CD + 0.3, CW / 2 + 0.15, CH - 0.05, 0), box(0.02, 0.3, CD + 0.3, -CW / 2 - 0.15, CH - 0.05, 0)]);
    const curtains = mergeGeometries([drape(CW - 0.1, CH - 0.2, 6, 0, -CD / 2 + 0.04, 0),
      drape(CD * 0.55, CH - 0.2, 3, -CW / 2 + 0.04, -CD * 0.2, Math.PI / 2), drape(CD * 0.55, CH - 0.2, 3, CW / 2 - 0.04, -CD * 0.2, Math.PI / 2),
      drape(0.34, CH - 0.2, 2, -CW / 2 + 0.12, CD / 2 - 0.12, Math.PI / 4), drape(0.34, CH - 0.2, 2, CW / 2 - 0.12, CD / 2 - 0.12, -Math.PI / 4)]);
    const mattress = new THREE.BoxGeometry(2.2, 0.2, 1.8, 4, 1, 4); { const p = mattress.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setY(i, p.getY(i) + 0.02 * Math.cos(p.getX(i) * 1.4) * Math.cos(p.getZ(i) * 1.7)); } mattress.computeVertexNormals(); }
    mattress.translate(0, 0.52, -0.35);
    const pillow = (w, h, x, y, z, rx, ry) => { const g = new THREE.BoxGeometry(w, h, 0.15, 3, 3, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - Math.pow(Math.max(Math.abs(p.getX(i)) / (w / 2), Math.abs(p.getY(i)) / (h / 2)), 4) * 0.7)); g.computeVertexNormals(); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); return g; };
    const backPillows = mergeGeometries([-0.7, 0, 0.7].map(x => pillow(0.62, 0.48, x, 0.86, -1.1, -0.35, 0)));
    const accent = [mergeGeometries([pillow(0.42, 0.4, -0.45, 0.8, -0.9, -0.5, 0.25)]), mergeGeometries([pillow(0.42, 0.4, 0.45, 0.8, -0.9, -0.5, -0.25)])];
    const lantern = new THREE.CylinderGeometry(0.1, 0.12, 0.3, 10).translate(CW / 2 - 0.45, 0.75, CD / 2 - 0.55);
    const N = 21, ARC = 360 - 48, spots = []; for (let i = 0; i < N; i++) spots.push((162 + 24 + (i + 0.5) * ARC / N) * Math.PI / 180);   // (Ian: "too many cabanas, remove 10, keep good spacing") 21, evenly round the ring, the pitching lane clear
    const parts = [[posts, teakM], [frame, teakM], [roof, canvasM], [valance, canvasM], [curtains, drapeM], [mattress, matM], [backPillows, matM], [accent[0], cushM[0]], [accent[1], cushM[1]], [lantern, lampM]];
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1);
    for (const [geo, mat] of parts) { const im = new THREE.InstancedMesh(geo, mat, spots.length); im.castShadow = mat !== lampM; im.receiveShadow = true;
      spots.forEach((a, i) => { const x = Math.cos(a) * CR, z = Math.sin(a) * CR; Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-x, -z)); M.compose(new THREE.Vector3(x, 0, z), Q, S1); im.setMatrixAt(i, M); });
      g.add(im); }
    console.log('[hoop dreams] the ship: ' + spots.length + ' cabanas round the ring');
  }
  ctx.camShift = { hub: [30, 9, 38], phone: [22, 40, 28] };
}

/* ---------------------------------------------------------------- the future city: a platform over Times Square
   (30 Dec 2026, Ian: "establish a 3d scene first and then paint it ... what we have is a city in the distance, but it's a
   sham"). The painted band on a cylinder and the boxes before it are gone: round the platform stands Midtown as it really
   is, New York City's 3-D Building Model (17,000 buildings out to 2.6 km, tools/bakecity.py), on the real ground (the aerial
   mosaic), with the Hudson and the East River where they are. The platform hangs DECK metres over the square, so the
   rooftops of the blocks round it lie just under the rail and the towers rise past it. This is the scene the painting
   will be laid over. */
const DECK = 170, CITY_TILES = [[14, 14], [28.9, 26.6], [26.6, 27], [57.4, 58], [19.3, 19], [20.9, 18]], CITY_SKINS = ['brick', 'dark', 'glass', 'green', 'limestone', 'terracotta'];
/* ---- the painting laid back over the city (30 Dec 2026): eight plates rendered from the platform were repainted
   (Gemini 3 Pro Image, "future Midtown"), and each painting is projected back onto the buildings from the camera that
   took its plate (tools/platepose.py found where each stood). Every surface takes the paint of the plates that saw it
   (their distance pass says what each plate saw, so a wall hidden from a plate takes none of its paint); where no plate
   saw it, the facade pictures show as before. city/paint.json: plates [{pos, fwd, right}], f (pixels), w, h; paint.jpg
   and paint-depth.png are atlases of the eight, four across and two down. */
const PAINT = { k: { value: 0 }, tex: { value: null }, dep: { value: null }, C: { value: [] }, F: { value: [] }, R: { value: [] }, f: { value: 540 }, wh: { value: new THREE.Vector2(720, 1080) }, tint: { value: new THREE.Color(1, 1, 1) } };
for (let i = 0; i < 8; i++) { PAINT.C.value.push(new THREE.Vector3()); PAINT.F.value.push(new THREE.Vector3(0, 0, -1)); PAINT.R.value.push(new THREE.Vector3(1, 0, 0)); }
const PAINT_GLSL = `uniform sampler2D uPaint, uPDep; uniform vec3 uPC[8], uPF[8], uPR[8]; uniform float uPf, uPk; uniform vec2 uPwh; uniform vec3 uPTint;
  vec4 paintAt(vec3 P, vec3 n) {
    float th = atan(P.x, -P.z); if (th < 0.0) th += 6.2831853; int i0 = int(floor(th / 0.7853982)); vec4 acc = vec4(0.0);
    for (int k = 0; k < 3; k++) { int i = (i0 + k + 7) - ((i0 + k + 7) / 8) * 8;
      vec3 d = P - uPC[i]; float z = dot(d, uPF[i]); if (z < 1.0) continue;
      float px = 0.5 + dot(d, uPR[i]) / z * uPf / uPwh.x, py = 0.5 - d.y / z * uPf / uPwh.y;
      if (px <= 0.002 || px >= 0.998 || py <= 0.002 || py >= 0.998) continue;
      vec2 auv = vec2((float(i - (i / 4) * 4) + px) / 4.0, 1.0 - (float(i / 4) + py) / 2.0);
      vec3 dp = texture2D(uPDep, auv).rgb; if (dp.b > 0.5) continue; float fd = length(d);
      // the plate's distance here, the farthest of this texel and its neighbours (so silhouettes don't leave dark seams)
      float dd = 0.0; bool skyHit = false;
      for (int q = 0; q < 5; q++) { vec2 o = q == 0 ? vec2(0.0) : (q == 1 ? vec2(1.0, 0.0) : (q == 2 ? vec2(-1.0, 0.0) : (q == 3 ? vec2(0.0, 1.0) : vec2(0.0, -1.0))));
        vec2 e = texture2D(uPDep, auv + o / vec2(2880.0, 2160.0)).rg; if (e.r + e.g == 0.0) { skyHit = true; break; } dd = max(dd, 20.0 * pow(1000.0, (e.r * 255.0 + e.g) / 255.0)); }
      if (!skyHit && fd > dd * 1.03 + 3.0) continue;
      float face = smoothstep(0.02, 0.2, dot(n, -d / fd)), w = pow(1.0 - abs(px * 2.0 - 1.0), 2.0) * smoothstep(0.0, 0.04, min(py, 1.0 - py)) * face;
      acc += vec4(texture2D(uPaint, auv).rgb * w, w); }
    return acc; }`;
const PAINT_MIX = `{ vec3 pn = normalize(cross(dFdx(vCity), dFdy(vCity))); if (dot(pn, cameraPosition - vCity) < 0.0) pn = -pn;
    if (uPk > 0.0) { vec4 pa = paintAt(vCity, pn); float pk = smoothstep(0.0, 0.2, pa.w) * uPk;
      float nightK = 1.0 - smoothstep(0.15, 0.85, dot(uPTint, vec3(0.3, 0.59, 0.11)));
      // where no plate saw the wall, the old facade is paled toward the painting's stone and glass
      float fl = dot(outgoingLight, vec3(0.3, 0.59, 0.11)); outgoingLight = mix(outgoingLight, vec3(fl) * vec3(0.92, 0.96, 1.04) * 1.25, 0.55 * uPk * (1.0 - nightK));
      if (pk > 0.0) { vec3 pc = pa.rgb / max(pa.w, 1e-4); float pl = dot(pc, vec3(0.3, 0.59, 0.11));
        // at night the painting's own bright window grid lights, floor by floor and bay by bay, about four in ten
        vec2 wc = vec2(floor((vCity.x + vCity.z) / 3.4), floor((vCity.y + 400.0) / 3.7)); vec3 h3 = fract(vec3(wc.xyx) * 0.1031 + floor(vCity.xzx / 30.0) * 0.21); h3 += dot(h3, h3.yzx + 33.33);
        float on = step(0.6, fract((h3.x + h3.y) * h3.z)), glow = on * smoothstep(0.3, 0.7, pl) * nightK;
        outgoingLight = mix(outgoingLight, pc * uPTint + vec3(1.0, 0.78, 0.5) * glow * 0.9, pk); } } }
  #include <opaque_fragment>`;
function paintUniforms(sh) { Object.assign(sh.uniforms, { uPaint: PAINT.tex, uPDep: PAINT.dep, uPC: PAINT.C, uPF: PAINT.F, uPR: PAINT.R, uPf: PAINT.f, uPk: PAINT.k, uPwh: PAINT.wh, uPTint: PAINT.tint }); }
function painted(m) { m.onBeforeCompile = sh => { paintUniforms(sh);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCity;').replace('#include <project_vertex>', '#include <project_vertex>\nvCity = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCity;\n' + PAINT_GLSL).replace('#include <opaque_fragment>', PAINT_MIX); }; return m; }
function loadPaint(ctx) {
  fetch(ctx.asset('city/paint.json')).then(r => r.ok ? r.json() : null).then(J => { if (!J) return;
    J.plates.forEach((p, i) => { PAINT.C.value[i].fromArray(p.pos); PAINT.F.value[i].fromArray(p.fwd); PAINT.R.value[i].fromArray(p.right); }); PAINT.f.value = J.f; PAINT.wh.value.set(J.w, J.h);
    const L = new THREE.TextureLoader(); let n = 0; const go = () => { if (++n === 2) { PAINT.k.value = 1; console.log('[hoop dreams] the painted city laid on'); } };
    L.load(ctx.asset('city/paint.jpg'), t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; PAINT.tex.value = t; go(); });
    L.load(ctx.asset('city/paint-depth.png'), t => { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; PAINT.dep.value = t; go(); });
  }).catch(() => {}); }
/* the street canyons go dark toward the pavement, and with distance the walls settle toward the grey of the air */
function canyon(m, tw = 20) { m.onBeforeCompile = sh => { paintUniforms(sh); sh.fragmentShader = '#define TILE_W ' + tw.toFixed(1) + '\n' + sh.fragmentShader;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCity;').replace('#include <project_vertex>', '#include <project_vertex>\nvCity = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCity;\n' + PAINT_GLSL).replace('#include <opaque_fragment>', PAINT_MIX).replace('#include <map_fragment>', `#include <map_fragment>
    { float hb = clamp((vCity.y + ${DECK.toFixed(1)}) / 40.0, 0.0, 1.0); diffuseColor.rgb *= mix(0.4, 1.0, sqrt(hb));
      float dd = clamp(length(vCity - cameraPosition) / 2600.0, 0.0, 1.0); float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum) * vec3(0.96, 0.98, 1.02), dd * 0.5); }`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    #ifdef USE_MAP
    { vec2 cell = vec2(floor((vCity.x + vCity.z) / 3.4), floor((vCity.y + 400.0) / 3.7));
      vec3 p3 = fract(vec3(cell.xyx) * 0.1031 + floor(vCity.xzx / 30.0) * 0.21); p3 += dot(p3, p3.yzx + 33.33); float r = fract((p3.x + p3.y) * p3.z);
      float lit = step(0.62, r) * (0.5 + 0.5 * r); totalEmissiveRadiance *= mix(lit, 0.22, smoothstep(400.0, 1600.0, length(vCity - cameraPosition))) * (1.0 - uPk); }
    #endif`); }; return m; }
function midtown(ctx, g, buf) {
  const dv = new DataView(buf), n = dv.getInt32(0, true); let o = 4;
  const S = CITY_SKINS.map(() => ({ pos: [], nrm: [], uv: [], idx: [] })), RF = { pos: [], idx: [] }, base = -DECK;
  const hash = (x, z, k) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < n; i++) {
    const sk = dv.getUint8(o), k = dv.getUint8(o + 1), h = dv.getUint16(o + 2, true) / 10, lift = dv.getInt16(o + 4, true) / 10; o += 6;
    const xs = new Float32Array(k), zs = new Float32Array(k); let cx = 0, cz = 0;
    for (let j = 0; j < k; j++) { xs[j] = dv.getInt16(o, true) / 10; zs[j] = -dv.getInt16(o + 2, true) / 10; o += 4; cx += xs[j]; cz += zs[j]; }
    cx /= k; cz /= k; const top = base + h, bot = base + lift - (lift ? 0 : 0.5), [tw, th] = CITY_TILES[sk], B = S[sk];
    let run = (hash(cx, cz, 5) * 997) % tw;
    for (let j = 0; j < k; j++) { const j2 = (j + 1) % k, ax = xs[j], az = zs[j], bx = xs[j2], bz = zs[j2], L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
      // footprints run counter-clockwise in (east, north): the outside of a -> b is (-dz, dx) here
      const nx = -(bz - az) / L, nz = (bx - ax) / L, v0 = B.pos.length / 3;
      B.pos.push(ax, bot, az, bx, bot, bz, bx, top, bz, ax, top, az); for (let q = 0; q < 4; q++) B.nrm.push(nx, 0, nz);
      const vb = (bot - base) / th, vt = (top - base) / th; B.uv.push(run / tw, vb, (run + L) / tw, vb, (run + L) / tw, vt, run / tw, vt);
      B.idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); run += L; }
    const contour = []; for (let j = 0; j < k; j++) contour.push(new THREE.Vector2(xs[j], zs[j]));
    const tri = THREE.ShapeUtils.triangulateShape(contour, []), v0 = RF.pos.length / 3;
    for (let j = 0; j < k; j++) RF.pos.push(xs[j], top, zs[j]); for (const t of tri) RF.idx.push(v0 + t[0], v0 + t[2], v0 + t[1]);
    if (lift) { const v1 = RF.pos.length / 3; for (let j = 0; j < k; j++) RF.pos.push(xs[j], bot, zs[j]); for (const t of tri) RF.idx.push(v1 + t[0], v1 + t[1], v1 + t[2]); }
  }
  const loader = new THREE.TextureLoader(), mats = [];
  CITY_SKINS.forEach((name, i) => { const B = S[i]; if (!B.idx.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(B.nrm, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); geo.setIndex(B.idx);
    const map = loader.load(ctx.asset('city/fac/' + name + '.webp')); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
    const win = loader.load(ctx.asset('city/fac/' + name + '-win.webp')); win.wrapS = win.wrapT = THREE.RepeatWrapping;
    const m = canyon(new THREE.MeshLambertMaterial({ map, emissive: 0xffd9a0, emissiveMap: win, emissiveIntensity: 0 }), CITY_TILES[i][0]); m.userData.night = 0.6; ctx.lamps.push(m); mats.push(m);
    const mesh = new THREE.Mesh(geo, m); mesh.userData.plate = true; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; g.add(mesh); });
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(RF.pos, 3)); rg.setIndex(RF.idx); rg.computeVertexNormals();
  const roofM = canyon(new THREE.MeshLambertMaterial({ color: 0x6f7276 })); const roofs = new THREE.Mesh(rg, roofM); roofs.userData.plate = true; roofs.frustumCulled = false; g.add(roofs);
  ctx.dayTint.push([roofM, 0x7c8086, 0x1a1d26]);
  console.log('[hoop dreams] the city: ' + n + ' buildings, ' + S.reduce((s, B) => s + B.idx.length / 6, 0) + ' walls');
}
function city(ctx) {
  const g = ctx.group; ctx.sky(0x4f86d0, 0xcbd6e6, 0xf2c9a8); ctx.light({ hemi: 1.05, hemiSky: 0xdfe8ff, hemiGround: 0x3a4260, sun: 2.2, sunColor: 0xfff0dc, sunPos: [30, 50, -20], fog: [0xc3cede, 400, 5200], exposure: 1.0 });
  ctx.night = { sky: [0x060b1f, 0x1c2a58, 0x5b3d7a], hemi: 0.55, hemiSky: 0x7a9cff, hemiGround: 0x1a1030, fog: 0x1a2148, exposure: 1.1 };
  ctx.ground(null); ctx.far = 12000;
  paintedSky(ctx);   // no ground of the venue's own: the slab stands on a platform over the city
  const PR = 31;
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR * 0.55, 9, 96), new THREE.MeshStandardMaterial({ color: 0x2a3348, roughness: 0.5, metalness: 0.4 })); plat.position.y = -4.52; plat.receiveShadow = true; g.add(plat);
  const deck = new THREE.Mesh(new THREE.CircleGeometry(PR, 96), new THREE.MeshStandardMaterial({ color: 0x2c3550, roughness: 0.35, metalness: 0.5 })); deck.rotation.x = -Math.PI / 2; deck.position.y = 0.004; deck.receiveShadow = true; g.add(deck);
  const glow = new THREE.MeshBasicMaterial({ color: 0x4fe0ff });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(PR, 0.12, 8, 160), glow); rim.rotation.x = Math.PI / 2; rim.position.y = 0.05; g.add(rim);
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(18.5, 0.05, 6, 160), glow); rim2.rotation.x = Math.PI / 2; rim2.position.y = 0.03; g.add(rim2);
  const railG = new THREE.MeshStandardMaterial({ color: 0x8fe8ff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(PR - 0.2, PR - 0.2, 1.1, 128, 1, true), railG); rail.position.y = 0.55; g.add(rail);
  const railTop = new THREE.Mesh(new THREE.TorusGeometry(PR - 0.2, 0.03, 6, 160), glow); railTop.rotation.x = Math.PI / 2; railTop.position.y = 1.1; g.add(railTop);
  // the platform's mast: a single column down to the square (the pedestals of the old city are gone)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.5, DECK - 9, 24), new THREE.MeshStandardMaterial({ color: 0x3a4560, roughness: 0.45, metalness: 0.5 })); mast.position.y = -9 - (DECK - 9) / 2; g.add(mast);
  // hub lights so the players and cages read at night
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, l = new THREE.PointLight(0x9fe9ff, 9, 26, 2); l.position.set(Math.cos(a) * 8, 6, Math.sin(a) * 8); g.add(l); }
  const top = new THREE.PointLight(0xdfe8ff, 22, 40, 2); top.position.set(0, 14, 0); g.add(top);
  // the ground: the aerial picture of Midtown (6 km) on the far picture of the harbour (19 km)
  const loader = new THREE.TextureLoader();
  const lay = (file, size, y, order) => { const t = loader.load(ctx.asset(file)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = painted(new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: order, polygonOffsetUnits: order * 4 }));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); p.rotation.x = -Math.PI / 2; p.position.y = y; p.userData.plate = true; g.add(p); ctx.dayTint.push([m, 0xffffff, 0x1c2234]); return p; };
  lay('city/ground.jpg', 6000, -DECK, 0); lay('city/far.jpg', 19000, -DECK - 0.5, 2);
  PAINT.k.value = 0; loadPaint(ctx); ctx.dayTint.push([{ color: PAINT.tint.value }, 0xffffff, 0x10131f, 0x9a5a3c]);
  fetch(ctx.asset('city/midtown.bin')).then(r => r.arrayBuffer()).then(buf => { if (g.parent) midtown(ctx, g, buf); }).catch(e => console.log('[hoop dreams] no city: ' + e.message));
  // flying craft over the rooftops
  const craftM = new THREE.MeshStandardMaterial({ color: 0x9aa6b8, metalness: 0.7, roughness: 0.3 }), lightM = new THREE.MeshBasicMaterial({ color: 0xff5a5a });
  seed = 31; const crafts = []; for (let i = 0; i < 12; i++) { const c = new THREE.Group(); const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.8, 3.5, 4, 8), craftM); body.rotation.z = Math.PI / 2; c.add(body);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), i % 3 ? new THREE.MeshBasicMaterial({ color: 0x8fe8ff }) : lightM); l.position.x = -2.4; c.add(l);
    c.userData = { r: 70 + rnd() * 380, y: 45 + rnd() * 90, s: (0.02 + rnd() * 0.03) * (rnd() < 0.5 ? 1 : -1), a: rnd() * TAU }; g.add(c); crafts.push(c); }
  ctx.onUpdate((dt) => { for (const c of crafts) { const u = c.userData; u.a += u.s * dt; c.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * u.r); c.rotation.y = -u.a + (u.s > 0 ? -Math.PI / 2 : Math.PI / 2); } });
  ctx.camShift = { hub: [9, 15, -32] }; ctx.floodScale = 0.45; ctx.masts = false;   // the platform's own lights; no poles on it
}

export const VENUES = {
  park: { name: 'City park', level: 1, blurb: 'Families on the lawn, lamps along the walk', build: park },
  mall: { name: 'The mall', level: 2, blurb: 'The atrium, food court all round', build: mall },
  ship: { name: 'Cruise ship', level: 3, blurb: 'On the top deck, out at sea', build: ship },
  city: { name: 'Future city', level: 4, blurb: 'A platform high over Times Square', build: city },
};
export const VENUE_ORDER = ['park', 'mall', 'ship', 'city'];
export { skyDome };
