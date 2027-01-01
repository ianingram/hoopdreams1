/* ==== Hoop Dreams: the game
   The five-cage ring from the 3D model, played. Stand in the hub, pick a cage, and take ten shots:
   point at where you want the ball to go, hold to charge, let go in the green. Each cage keeps its
   own best score; every round earns experience toward your level. The ring sits in a venue (the park
   first); later venues, career and friends' leaderboards build on the same profile.

   Everything is measured in metres in three.js space: x and z across the slab, y up. The numbers below
   were read from the ring model (main.asm), not guessed. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

import { CAGES, ORDER } from './cages.js';
import { prepare, shotFor, simulate, IN, G } from './sim.js';
import { makeAthletes, stepAthlete, startMotion, RELEASE } from './athletes.js';
import { VENUES, VENUE_ORDER, skyDome } from './venues.js';
import { makeBoards } from './scoreboards.js';
import * as SND from './sound.js';
import { makeFX } from './fx.js';
import { makeDaylight } from './daylight.js';
import { DRILLS, starsFor, totalStars, rankOf, drillName } from './drills.js';
import { makeAvatar } from './avatar.js';
import { makeRingside } from './ringside.js';
const BALLS = 10;
// the shared boards: the scores worker's address once it is set up (hoopdreams1/tools/scores-worker); empty keeps scores on the device only
const BOARD_URL = '';
const V3 = a => new THREE.Vector3(...a);
for (const k of ORDER) prepare(CAGES[k]);

/* ==== the slab: a round pad 10 ft past every cage, plus the strip under the pitching lane */
const SLAB_R = 18.42, STRIP = { a: [-14.3117, -4.6502], b: [-27.402, -8.9035], w: 10.7 };
function concreteTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#cfcbc3'; g.fillRect(0, 0, 1024, 1024);
  const img = g.getImageData(0, 0, 1024, 1024), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0); g.strokeStyle = 'rgba(90,86,80,0.55)'; g.lineWidth = 3;
  for (let k = 0; k <= 1024; k += 256) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 1024); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(1024, k); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / 12.192, 1 / 12.192); t.anisotropy = 8;
  return t;
}
function worldUV(geo) { const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo; }
function slab() {
  const grp = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ map: concreteTexture(), roughness: 0.92 });
  const pad = new THREE.CircleGeometry(SLAB_R, 160); pad.rotateX(-Math.PI / 2); worldUV(pad);
  const m1 = new THREE.Mesh(pad, mat); m1.position.y = 0.012; m1.receiveShadow = true; grp.add(m1);
  const [ax, ay] = STRIP.a, [bx, by] = STRIP.b, L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy * STRIP.w / 2, ny = ux * STRIP.w / 2;
  const sg = new THREE.ShapeGeometry(new THREE.Shape([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]].map(([x, y]) => new THREE.Vector2(x, y))));
  sg.rotateX(-Math.PI / 2); worldUV(sg);
  const m2 = new THREE.Mesh(sg, mat);   // between the ground and the pad: the pad wins where they overlap
  m2.position.y = 0.006; m2.receiveShadow = true; grp.add(m2);
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(SLAB_R, SLAB_R, 0.12, 160, 1, true), new THREE.MeshStandardMaterial({ color: 0xa9a49b, roughness: 0.9 }));
  edge.position.y = -0.048; grp.add(edge); return grp;
}

/* ==== sound lives in sound.js; the cage decides which sound each thing the ball does makes */
function soundFor(c, kind, r) {
  if (kind === 'clank') return 'rim';
  if (kind === 'thud') return c.rim ? 'board' : c.board && c.board.c ? 'board' : 'thud';
  if (kind === 'wall') return 'chain';
  if (kind === 'net') return 'net';
  if (kind === 'score') return c.rim ? 'swish' : c.lane ? 'pop' : 'net';
  return null;
}

/* ==== the profile: best per cage, experience, level, venue; career and friends grow from this */
const SAVE = 'hoopdreams.game.v1';
// best: each cage's best anywhere; bestV: each venue's own bests; log: the last 40 rounds
const freshProfile = () => ({ name: 'Player', xp: 0, rounds: 0, best: {}, bestV: {}, log: [], venue: 'park', light: 'live', muted: false, drills: {}, run: { best: 0, time: 0 } });
function loadProfile() { try { return Object.assign(freshProfile(), JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch (e) { return freshProfile(); } }
function saveProfile() { try { localStorage.setItem(SAVE, JSON.stringify(game.profile)); } catch (e) {} }
const levelOf = xp => Math.floor(Math.sqrt(xp / 60)) + 1;
const xpFor = lv => 60 * (lv - 1) * (lv - 1);

/* ==== state */
const game = { mode: 'hub', cage: null, shots: 0, score: 0, streak: 0, ball: null, charging: false, charge: 0, aim: null,
  profile: loadProfile(), feed: [] };
game.muted = !!game.profile.muted; SND.setMuted(game.muted);
window.__game = game;

export async function start(host, ui) {
  let ringRoot = null; let avatar = null; let boards = null;   // the LED boards on the cages, made once the ring has loaded
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(host.clientWidth, host.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8f8a80, 1.35); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(-22, 40, 26); sun.castShadow = true; sun.shadow.bias = -0.0004;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 130 }); scene.add(sun);
  scene.add(slab());
  /* ringside seating and urns of fountain grass, in the gaps between the cages (ringside.js); the urns are the garden's */
  const ringside = makeRingside(scene, (urnPos, setGrass) => {
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('garden/urn.glb', gl => {
      const parts = []; gl.scene.updateMatrixWorld(true); const box = new THREE.Box3();
      gl.scene.traverse(o => { if (o.isMesh && !/flower/i.test(o.name) && !/flower/i.test(o.material.name || '')) { parts.push(o); box.expandByObject(o); } });
      const H = 0.62, k = H / (box.max.y - box.min.y), M = new THREE.Matrix4(), S = new THREE.Matrix4(), T = new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
      for (const part of parts) { const im = new THREE.InstancedMesh(part.geometry, part.material, urnPos.length); im.castShadow = true;
        urnPos.forEach((p, i) => { S.makeRotationY(i * 1.3).scale(new THREE.Vector3(k, k, k)); M.makeTranslation(p.x, 0, p.z).multiply(S).multiply(T).multiply(part.matrixWorld); im.setMatrixAt(i, M); });
        ringside.group.add(im); }
      setGrass(H * 0.92); }, undefined, e => console.log('[hoop dreams] no urns: ' + e.message)); });
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x6f9a55, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(390, 64), groundMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const groundRect = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), groundMat); groundRect.rotation.x = -Math.PI / 2; groundRect.receiveShadow = true; groundRect.visible = false; scene.add(groundRect);
  const daylight = makeDaylight({ scene, renderer, hemi, sun }); daylight.setMode(game.profile.light || 'live');
  const flashEl = document.createElement('div'); Object.assign(flashEl.style, { position: 'fixed', inset: '0', background: '#eef4ff', opacity: '0', pointerEvents: 'none', zIndex: '2', mixBlendMode: 'screen' }); document.body.appendChild(flashEl);
  const fx = makeFX({ scene, renderer, hemi, sun, overlay: flashEl, glowMats: () => game.glowMats || [] });
  /* ---- venues: each builds its own group round the slab and sets the sky, light and ground */
  let sky = null, venueGroup = null, venueUpdates = [], venueCam = null, camRef = null;
  const unlocked = k => /[?&]all=1/.test(location.search) || game.forceVenue === k || levelOf(game.profile.xp) >= VENUES[k].level;
  function setVenue(k) {
    if (!VENUES[k] || !unlocked(k)) k = 'park';
    if (venueGroup) { scene.remove(venueGroup); venueGroup.traverse(o => { o.geometry && o.geometry.dispose(); }); }
    venueGroup = new THREE.Group(); scene.add(venueGroup); venueUpdates = []; venueCam = null;
    const look = {};
    const ctx = {
      group: venueGroup,
      lamps: [], glow: [], dayFade: [], dayTint: [], indoor: false, night: null, floodScale: 1, masts: true,
      sky(top, bottom, glow) { if (sky) scene.remove(sky); sky = skyDome(top, bottom, glow); scene.add(sky); look.sky = [top, bottom, glow]; },
      skyMesh() { return sky; },
      light(o) { Object.assign(look, o); hemi.intensity = o.hemi; hemi.color.set(o.hemiSky || 0xffffff); hemi.groundColor.set(o.hemiGround || 0x8f8a80);
        sun.intensity = o.sun; sun.color.set(o.sunColor || 0xffffff); sun.position.set(...(o.sunPos || [-22, 40, 26]));
        scene.fog = o.fog ? new THREE.Fog(o.fog[0], o.fog[1], o.fog[2]) : null; renderer.toneMappingExposure = o.exposure || 1; },
      ground(color, map, rough = 1, rect) {
        ground.visible = !!(color !== null && !rect); groundRect.visible = !!(color !== null && rect);
        if (color === null) return; groundMat.color.set(map ? 0xffffff : color); groundMat.map = map || null; groundMat.roughness = rough; groundMat.needsUpdate = true;
        if (rect) groundRect.scale.set(rect.w, rect.l, 1);
      },
      onUpdate(fn) { venueUpdates.push(fn); },
      asset(name) { return name; },
      set camShift(v) { venueCam = v; },
    };
    VENUES[k].build(ctx); ringside.setStyle(ctx.ringside || 'lux'); game.camFar = ctx.far || 900; if (camRef) { camRef.far = game.camFar; camRef.updateProjectionMatrix(); } game.venue = k; game.profile.venue = k; saveProfile(); game.indoor = ctx.indoor;
    daylight.venue({ base: look, sky, outdoor: !ctx.indoor, night: ctx.night, lamps: ctx.lamps, group: venueGroup, indoorGlow: ctx.glow, dayFade: ctx.dayFade, dayTint: ctx.dayTint, floodScale: ctx.floodScale, masts: ctx.masts }); SND.setVenue(k);
    fx.venue(ctx.indoor); game.glowMats = ctx.glow.map(m => m.material);
    if (avatar) avatar.setBounds({ park: { r: 33 }, mall: { r: 34 }, ship: { x: 30, z: 66 }, city: { r: 29.5 } }[k] || { r: 30 });
    if (boards && game.mode === 'hub') boards.hub(game.profile.best, VENUES[k].name);
    if (game.mode === 'hub' && ui.venues) ui.venues(game);
  }
  setVenue(new URLSearchParams(location.search).get('venue') || game.profile.venue);

  const cam = new THREE.PerspectiveCamera(50, host.clientWidth / host.clientHeight, 0.1, game.camFar || 900); camRef = cam;
  const ctl = new OrbitControls(cam, renderer.domElement);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.08, maxPolarAngle: Math.PI * 0.47, minDistance: 3.5, maxDistance: 90, enablePan: false });
  const hubPos = () => { const h = (venueCam && venueCam.hub) || [9, 17, -29]; if (cam.aspect >= 1) return h; return (venueCam && venueCam.phone) || [h[0] * 1.4, h[1] * 2.1, h[2] * 1.4]; };
  cam.position.set(...hubPos()); ctl.target.set(0, 0.5, 1);

  // the ring itself, from the model
  const [buf, pbuf, moves] = await Promise.all([fetch('ring.glb').then(r => r.arrayBuffer()), fetch('player.glb').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null),
    fetch('moves.json').then(r => r.ok ? r.json() : null).catch(() => null)]);
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gl = await loader.parseAsync(buf, '');
  const colliders = [];
  gl.scene.traverse(o => {
    if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true;
    if (/__ball$/.test(o.name)) o.visible = false;        // the model's balls; the game throws its own
  });
  scene.add(gl.scene); ringRoot = gl.scene;
  // the players: the real body at each cage; the model's grey figures stay only if it cannot load
  let athletes = null;
  if (pbuf) try {
    const pg = await loader.parseAsync(pbuf, ''); athletes = makeAthletes(scene, pg, CAGES, ORDER);
    if (moves) try { avatar = makeAvatar(scene, pg, moves, CAGES, ORDER, gl.scene, Object.values(athletes).map(x => x.base).concat(ringside.spots)); } catch (e) { console.warn('[game] avatar did not load', e); avatar = null; }
    gl.scene.traverse(o => { if (o.isMesh && /__(player|racket)$/.test(o.name)) o.visible = false; });
  } catch (e) { console.warn('[game] players did not load', e); athletes = null; }

  // the ball in play
  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshStandardMaterial({ roughness: 0.6 }));
  /* each ball wears its own seams, so its spin can be seen */
  const ballSkins = {};
  function ballSkin(k) {
    if (ballSkins[k]) return ballSkins[k];
    const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const q = cv.getContext('2d');
    const wave = (amp, ph, y0) => { q.beginPath(); for (let x = 0; x <= W; x += 4) { const y = y0 + amp * Math.sin(x / W * Math.PI * 2 * 2 + ph); x ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke(); };
    if (k === 'basketball') { q.fillStyle = '#d9692b'; q.fillRect(0, 0, W, H); for (let i = 0; i < 2500; i++) { q.fillStyle = 'rgba(0,0,0,' + (Math.random() * 0.12) + ')'; q.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
      q.strokeStyle = '#1a1a1a'; q.lineWidth = 5; q.beginPath(); q.moveTo(0, H / 2); q.lineTo(W, H / 2); q.stroke(); for (const x of [0, W / 2, W]) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x, H); q.stroke(); }
      for (const x0 of [W / 4, 3 * W / 4]) { q.beginPath(); for (let y = 0; y <= H; y += 4) { const x = x0 + Math.sin(y / H * Math.PI) * W * 0.11 * (x0 < W / 2 ? 1 : -1); y ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke(); } }
    else if (k === 'soccer') { q.fillStyle = '#f4f4f0'; q.fillRect(0, 0, W, H); q.fillStyle = '#1b1b1b';
      for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) { const x = (i + (r % 2) * 0.5) * W / 6, y = H * (0.1 + r * 0.2), s = 22 / Math.max(0.35, Math.sin((y / H) * Math.PI));
        q.beginPath(); for (let a = 0; a < 5; a++) { const an = a / 5 * Math.PI * 2 - Math.PI / 2; q.lineTo(x + Math.cos(an) * s, y + Math.sin(an) * 22); } q.closePath(); q.fill(); }
      q.strokeStyle = 'rgba(0,0,0,.25)'; q.lineWidth = 2; for (let r = 0; r < 6; r++) wave(8, r, H * (r / 5)); }
    else if (k === 'football') { q.fillStyle = '#7a3b1d'; q.fillRect(0, 0, W, H); for (let i = 0; i < 3000; i++) { q.fillStyle = 'rgba(0,0,0,' + (Math.random() * 0.15) + ')'; q.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
      q.fillStyle = '#f2efe6'; q.fillRect(0, H * 0.13, W, H * 0.05); q.fillRect(0, H * 0.82, W, H * 0.05);
      q.fillRect(W * 0.235, H * 0.3, W * 0.03, H * 0.4); for (let y = H * 0.32; y < H * 0.68; y += H * 0.05) q.fillRect(W * 0.21, y, W * 0.08, H * 0.018);
      q.strokeStyle = 'rgba(0,0,0,.45)'; q.lineWidth = 2; for (const x of [0, W / 4, W / 2, 3 * W / 4]) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x, H); q.stroke(); } }
    else if (k === 'tennis') { q.fillStyle = '#cfe83a'; q.fillRect(0, 0, W, H); for (let i = 0; i < 4000; i++) { q.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.18) + ')'; q.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
      q.strokeStyle = '#f7f7ee'; q.lineWidth = 9; wave(H * 0.28, 0, H / 2); }
    else { q.fillStyle = '#f5f2ea'; q.fillRect(0, 0, W, H); q.strokeStyle = '#c8322a'; q.lineWidth = 3;
      for (const off of [-5, 5]) wave(H * 0.28, 0, H / 2 + off);
      q.lineWidth = 2; for (let x = 0; x < W; x += 10) { const y = H / 2 + H * 0.28 * Math.sin(x / W * Math.PI * 4); q.beginPath(); q.moveTo(x - 4, y - 9); q.lineTo(x + 4, y + 9); q.stroke(); } }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return (ballSkins[k] = tex);
  }
  /* a fading trail behind the ball in flight, so a fast serve or pitch can be followed */
  const TRAIL = 48, trailPos = new Float32Array(TRAIL * 3), trailCol = new Float32Array(TRAIL * 3), trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3)); trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  trail.frustumCulled = false; trail.visible = false; scene.add(trail); let trailN = 0;
  function trailPush(p, hot) { trailPos.copyWithin(3, 0, (TRAIL - 1) * 3); trailPos[0] = p.x; trailPos[1] = p.y; trailPos[2] = p.z; trailN = Math.min(TRAIL, trailN + 1);
    for (let i = 0; i < TRAIL; i++) { const k = i < trailN ? Math.pow(1 - i / TRAIL, 1.6) : 0; trailCol[i * 3] = k * (hot ? 1 : 0.9); trailCol[i * 3 + 1] = k * (hot ? 0.75 : 0.95); trailCol[i * 3 + 2] = k * (hot ? 0.35 : 1); }
    trailGeo.setDrawRange(0, trailN); trailGeo.attributes.position.needsUpdate = true; trailGeo.attributes.color.needsUpdate = true; }
  const QS = new THREE.Quaternion(), AX = new THREE.Vector3();
  ballMesh.castShadow = true; ballMesh.visible = false; scene.add(ballMesh);
  // the aim mark on the target wall
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false }));
  mark.renderOrder = 10; mark.visible = false; scene.add(mark);
  // glow rings on the targets so they read from the shooter's spot
  const glows = new THREE.Group(); scene.add(glows);

  /* ---- cameras */
  let camFrom = null, camTo = null, camT = 1;
  function flyTo(pos, at, dur = 1.1) { game.camHold = false; camFrom = { p: cam.position.clone(), t: ctl.target.clone() }; camTo = { p: V3(pos), t: V3(at) }; camT = 0; camDur = dur; }
  let camDur = 1;
  function cageView(c) {
    const st = V3(c.start); st.y = 0;
    const tall = cam.aspect < 1, back = (c.lane ? 4.2 : 3.4) * (tall ? 2.0 : 1), p = st.clone().addScaledVector(c.f, -back).addScaledVector(c.s, 0.55); p.y = c.lane ? 2.6 : (tall ? 2.1 : 2.5);
    const at = c.goalC.clone(); at.y = c.lane ? 1.3 : (tall ? c.goalC.y : Math.max(1.4, c.goalC.y * 0.8));
    return [p.toArray(), at.toArray()];
  }

  // the LED boards, each set where its player can read it from the (wide-screen) cage view
  boards = makeBoards(scene, gl.scene, CAGES, ORDER);
  for (const k of ORDER) { const a = cam.aspect; cam.aspect = 16 / 9; const [p, at] = cageView(CAGES[k]); cam.aspect = a; boards.fitInfo = boards.fitInfo || {}; boards.fitInfo[k] = boards.fit(k, p, at); }
  boards.hub(game.profile.best, VENUES[game.venue].name);

  /* ---- rounds */
  /* a round: an ordinary ten balls, a leg of the ring run (five balls, the streak carried on), or a training drill */
  let backed = null;
  function stepBack(k, d) {                // the drill's step back: the player, the ball and the camera all move
    undoBack(); const c = CAGES[k], off = c.f.clone().multiplyScalar(-d); backed = { k, start: c.start.slice(), rel: c.releaseV.clone(), off };
    c.start = V3(c.start).add(off).toArray(); c.releaseV.add(off);
    const a = athletes && athletes[k]; if (a) { a.base.add(off); a.root.position.copy(a.base); }
  }
  function undoBack() { if (!backed) return; const c = CAGES[backed.k]; c.start = backed.start; c.releaseV.copy(backed.rel);
    const a = athletes && athletes[backed.k]; if (a) { a.base.sub(backed.off); a.root.position.copy(a.base); } backed = null; }
  function enterCage(k, opt = {}) {
    undoBack(); if (opt.drill && opt.drill.back) stepBack(k, opt.drill.back);
    const keep = !!opt.run && game.run && game.run.i > 0;
    const c = CAGES[k]; game.mode = 'cage'; game.cage = k; game.lastCage = k; game.shots = 0; game.score = 0; if (!keep) game.streak = 0; game.feed = []; game.marks = [];
    game.balls = opt.balls || BALLS; game.drill = opt.drill || null; game.round = opt.run ? 'run' : opt.drill ? 'drill' : 'play'; game.hits = 0; game.maxStreak = 0; if (!opt.run) game.run = null;
    ctl.enabled = false; const [p, at] = cageView(c); flyTo(p, at);
    glows.clear();
    for (const t of c.targets) {
      if (t.kind === 'ring' || t.kind === 'hole') { const g = new THREE.Mesh(new THREE.RingGeometry(t.r * 0.97, t.r * 1.12, 40), new THREE.MeshBasicMaterial({ color: t.pts === 3 ? 0xffc53d : 0x4fe0ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
        g.position.copy(V3(t.c)); g.lookAt(V3(t.c).add(c.planeN)); glows.add(g); t.glow = g; }
      if (t.kind === 'zone') { const g = new THREE.Mesh(new THREE.PlaneGeometry(t.w, t.h), new THREE.MeshBasicMaterial({ color: 0x4fe0ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
        g.position.copy(V3(t.c)); g.lookAt(V3(t.c).add(c.planeN)); glows.add(g); t.glow = g; }
    }
    fx.setCage(c); fx.setLevel(levelFor(game.streak)); resetBall(); ui.enterCage(c, game); liveBoard(); SND.crowd(levelFor(game.streak));
  }
  function leaveCage() {
    game.mode = 'hub'; game.cage = null; ballMesh.visible = false; mark.visible = false; glows.clear(); fx.endShow(); fx.setCage(null); clearTimeout(game.endTimer); clearTimeout(game.nextTimer); SND.crowd(0);
    undoBack(); game.run = null; game.drill = null; game.round = 'play'; game.clock = null; game.streak = 0;
    const was = game.lastCage && CAGES[game.lastCage];
    if (avatar && was) {                     // he steps out of the cage, facing back into the ring, the camera over his shoulder
      const p = V3(was.start).addScaledVector(was.f, -2.6); p.y = 0; avatar.place(p, Math.atan2(was.f.x, was.f.z));
      const cp = p.clone().addScaledVector(was.f, -5.5).add(new THREE.Vector3(0, 3.0, 0)); flyTo(cp.toArray(), [p.x + was.f.x * 2, 1.4, p.z + was.f.z * 2]);
      if (game.celebrate) { avatar.celebrate(); game.celebrate = false; }
    } else flyTo(hubPos(), [0, 0.5, 1]);
    setTimeout(() => { ctl.enabled = true; }, 1200); ui.hub(game); boards.hub(game.profile.best, VENUES[game.venue].name);
  }
  function resetBall() {
    const c = CAGES[game.cage]; ballMesh.material.color.set(c.ball.color);
    ballMesh.scale.set(c.ball.r, c.ball.r * (c.ball.egg ? 1.55 : 1), c.ball.r); ballMesh.position.copy(V3(c.start)); ballMesh.visible = true;
    ballMesh.material.map = ballSkin(game.cage); ballMesh.material.color.set(0xffffff); ballMesh.material.needsUpdate = true; trail.visible = false; trailN = 0;
    ballMesh.rotation.set(0, 0, 0); game.ball = { state: 'ready', p: V3(c.start), t: 0, result: null };
    // drills: which target counts this ball, and the shot clock
    const d = game.drill; game.called = null;
    if (d && d.type === 'call' && c.targets.length > 1) { game.called = c.targets[Math.floor(Math.random() * c.targets.length)];
      for (const t of c.targets) if (t.glow) t.glow.material.opacity = t === game.called ? 1 : 0.12; }
    game.clock = d && d.clock ? { left: d.clock, of: d.clock } : null; if (ui.clock) ui.clock(game.clock);
  }
  function shotClock() {                     // time ran out: the ball is gone, counted as a miss
    if (!game.clock || game.ball.state !== 'ready') return; game.clock = null; SND.play('buzzer'); ui.toast('Shot clock!');
    game.shots++; game.streak = 0; game.marks[game.shots - 1] = 'miss'; ui.miss(game); liveBoard(); fx.setLevel(0); SND.crowd(0); if (ui.clock) ui.clock(null);
    if (game.shots >= game.balls) { game.ball = null; ballMesh.visible = false; endRound(); } else resetBall();
  }
  function endRound() {
    if (fx.busy) { clearTimeout(game.endTimer); game.endTimer = setTimeout(endRound, 400); return; }
    if (game.round === 'run') return runNext();
    if (game.round === 'drill') return drillOver();
    const c = CAGES[game.cage], k = game.cage, p = game.profile;
    const best = p.best[k] || 0, isBest = game.score > best; if (isBest) p.best[k] = game.score; if ((isBest && game.score > 0) || game.maxStreak >= 5) game.celebrate = true;
    const vb = (p.bestV[game.venue] = p.bestV[game.venue] || {}), venueBest = game.score > (vb[k] || 0); if (venueBest) vb[k] = game.score;
    p.log.unshift({ k, v: game.venue, s: game.score, at: Date.now() }); p.log.length = Math.min(p.log.length, 40);
    const before = levelOf(p.xp); const xp = 10 + game.score * 3; p.xp += xp; p.rounds++; saveProfile(); if (levelOf(p.xp) > before) SND.play('levelUp');
    ui.roundOver({ cage: c, score: game.score, best: Math.max(best, game.score), isBest, xp, levelUp: levelOf(p.xp) > before, level: levelOf(p.xp), challenge: settle('play', k, game.score) });
  }
  function drillOver() {
    const c = CAGES[game.cage], k = game.cage, p = game.profile, d = game.drill;
    const value = d.type === 'score' ? game.score : d.type === 'call' ? game.hits : game.maxStreak, stars = starsFor(d, value);
    const rec = ((p.drills[k] = p.drills[k] || {})[d.id] = p.drills[k][d.id] || { stars: 0, best: 0 }), better = value > rec.best, gained = Math.max(0, stars - rec.stars);
    const rankBefore = rankOf(totalStars(p)).name; rec.best = Math.max(rec.best, value); rec.stars = Math.max(rec.stars, stars);
    const before = levelOf(p.xp), xp = 10 + value * 2 + gained * 15; p.xp += xp; p.rounds++;
    p.log.unshift({ k, v: game.venue, s: value, at: Date.now(), d: d.id }); p.log.length = Math.min(p.log.length, 40); saveProfile();
    const rankNow = rankOf(totalStars(p)).name; if (levelOf(p.xp) > before) SND.play('levelUp');
    ui.drillOver({ cage: c, drill: d, name: drillName(d, k), value, stars, bestStars: rec.stars, best: rec.best, newBest: better, xp, rank: rankNow, rankUp: rankNow !== rankBefore,
      levelUp: levelOf(p.xp) > before, level: levelOf(p.xp), unit: d.type === 'score' ? 'points' : d.type === 'call' ? 'hits' : 'in a row', challenge: settle(d.id, k, value) });
  }
  /* ---- the ring run: five balls at each cage in turn, against the clock; the streak carries from cage to cage */
  function startRun() { game.run = { i: 0, total: 0, t0: null, scores: [] }; game.streak = 0; enterCage(ORDER[0], { balls: 5, run: true }); }
  function runNext() {
    const r = game.run; r.total += game.score; r.scores.push({ k: game.cage, s: game.score }); r.i++;
    if (r.i < ORDER.length) { const n = ORDER[r.i]; ui.toast('Next: ' + CAGES[n].name, 'Total ' + r.total); game.nextTimer = setTimeout(() => enterCage(n, { balls: 5, run: true }), 1500); return; }
    const time = (performance.now() - (r.t0 || performance.now())) / 1000, bonus = Math.max(0, Math.round((240 - time) / 4)), total = r.total + bonus, p = game.profile;
    const isBest = total > (p.run.best || 0); if (isBest) { p.run.best = total; p.run.time = time; }
    p.log.unshift({ k: 'run', v: game.venue, s: total, at: Date.now() }); p.log.length = Math.min(p.log.length, 40);
    const before = levelOf(p.xp), xp = 25 + r.total * 2; p.xp += xp; p.rounds++; saveProfile(); if (levelOf(p.xp) > before) SND.play('levelUp');
    ui.runOver({ points: r.total, time, bonus, total, best: p.run.best, isBest, scores: r.scores, xp, levelUp: levelOf(p.xp) > before, level: levelOf(p.xp), challenge: settle('run', 'run', total) });
  }
  /* ---- challenges: a link carries a friend's name and score; finishing the same round settles it */
  function post(mode, k, s) {               // to the shared board, when there is one and the player has a name
    const n = game.profile.name; if (!BOARD_URL || !n || n === 'Player') return;
    const board = mode === 'run' ? 'run:' + game.venue : mode + ':' + k + ':' + game.venue;
    fetch(BOARD_URL + '/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ board, name: n, score: s }) }).catch(() => {});
  }
  function settle(mode, k, mine) {
    post(mode, k, mine);
    const ch = game.challenge; if (!ch || ch.m !== mode || (mode !== 'run' && ch.k !== k)) return null;
    game.challenge = null; return { name: ch.n, theirs: ch.s, mine, won: mine > ch.s, tie: mine === ch.s };
  }

  /* ---- aiming: the pointer is cast onto the cage's target wall */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function aimAt(clientX, clientY) {
    const c = CAGES[game.cage]; if (!c) return null; const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint((c.rim ? c.f.clone() : c.planeN.clone()).negate(), c.goalC);
    const hit = new THREE.Vector3(); if (!ray.ray.intersectPlane(plane, hit)) return null;
    const off = hit.clone().sub(c.goalC), side = THREE.MathUtils.clamp(off.dot(c.s), -c.aimBox.w / 2, c.aimBox.w / 2);
    const y = THREE.MathUtils.clamp(hit.y, c.aimBox.h[0], c.aimBox.h[1]);
    return c.goalC.clone().addScaledVector(c.s, side).setY(y);
  }

  /* ---- the shot: worked out to the end as it leaves the hand, then played back */
  const SWEET = 0.72;
  function launch(power) {
    const c = CAGES[game.cage], b = game.ball; if (!b || b.state !== 'ready' || !game.aim) return;
    const lv = levelOf(game.profile.xp), wobble = game.noWobble ? 0 : Math.max(0.03, 0.09 - lv * 0.006);
    const aim = game.aim.clone().addScaledVector(c.s, (Math.random() - 0.5) * 2 * wobble).add(new THREE.Vector3(0, (Math.random() - 0.5) * 2 * wobble, 0));
    const go = from => { from = from ? from.clone() : c.releaseV.clone(); if (c.lane === undefined && !c.rim && !from) from = c.releaseV.clone();
      const s = shotFor(c, from, aim, power, SWEET), sim = simulate(c, from, s.v0, s.w); b.sim = sim; b.t = 0; b.ev = 0; b.result = sim.result; b.state = 'flying'; b.roll = 0;
      trailN = 0; trail.visible = true; if (ui.flight) ui.flight(sim.launch, c); };
    game.shots++; mark.visible = false; game.clock = null; if (ui.clock) ui.clock(null); if (game.run && !game.run.t0) game.run.t0 = performance.now(); ui.shot(game); liveBoard();
    const ath = athletes && athletes[game.cage];
    if (ath) { b.state = 'winding'; startMotion(ath, p => go(game.cage === 'soccer' ? V3(c.start) : p)); }
    else { go(null); b.t = -0.14; }
  }

  /* ---- playing the shot back, then the cage bringing the ball home */
  const floorAt = (c, depth) => { const t = THREE.MathUtils.clamp(depth / c.cageDepth, 0, 1); return (c.floor[0] + (c.floor[1] - c.floor[0]) * t) * IN; };
  function stepBall(dt) {
    const c = CAGES[game.cage], b = game.ball; if (!b) return;
    if (b.state === 'winding') return;           // the player's motion carries the ball until release
    if (b.state === 'flying') {
      b.t += dt; const P = b.sim.path;
      if (b.t < 0) { const k = 1 + b.t / 0.14; ballMesh.position.lerpVectors(V3(c.start), c.releaseV, k); return; }      // the gather
      if (!b.launched && b.t >= 0) { SND.play('launch', { kick: c.key === '2' }); b.launched = true; }
      while (b.ev < b.sim.events.length && b.sim.events[b.ev][0] <= b.t) { const [, kind, r] = b.sim.events[b.ev++]; const s = soundFor(c, kind, r); if (s) SND.play(s); if (kind === 'score') score(r); }
      let i = 0; while (i < P.length - 2 && P[i + 1][0] < b.t) i++;
      const p0 = P[i], p1 = P[Math.min(i + 1, P.length - 1)], u = p1[0] > p0[0] ? THREE.MathUtils.clamp((b.t - p0[0]) / (p1[0] - p0[0]), 0, 1) : 1;
      b.p = new THREE.Vector3(p0[1] + (p1[1] - p0[1]) * u, p0[2] + (p1[2] - p0[2]) * u, p0[3] + (p1[3] - p0[3]) * u);
      ballMesh.position.copy(b.p); trailPush(b.p, c.ball.speed > 25);
      // the spin as it really is, slowed where it is too fast to see (a serve's 2,000 rpm shows as a blur of seam)
      AX.set(p0[4], p0[5], p0[6]); const wr = AX.length(), seen = Math.min(wr, 38);
      if (c.ball.egg) { const d = new THREE.Vector3(p1[1] - p0[1], p1[2] - p0[2], p1[3] - p0[3]); if (d.lengthSq() > 1e-8) ballMesh.lookAt(b.p.clone().add(d)); ballMesh.rotateX(Math.PI / 2);
        b.roll += seen * dt; ballMesh.rotateY(b.roll); }            // the spiral turns the ball about its own long axis
      else if (wr > 1e-3) { QS.setFromAxisAngle(AX.multiplyScalar(1 / wr), seen * dt); ballMesh.quaternion.premultiply(QS); }
      if (b.t >= b.sim.t) { trail.visible = false; b.state = 'returning'; b.ret = { from: b.p.clone(), t: 0 }; if (!b.result) { game.streak = 0; game.marks[game.shots - 1] = 'miss'; ui.miss(game); liveBoard(); fx.setLevel(0); SND.crowd(0); } }
    } else if (b.state === 'returning') {
      // down to the cage floor, roll to the lip, then back to the hands, the way the cage brings it back
      const r = b.ret; r.t += dt; const T = c.lane ? 2.4 : 1.8, u = Math.min(1, r.t / T);
      const lipP = c.lipV.clone().addScaledVector(c.f, c.lane ? -0.3 : 0.15); lipP.y = (c.lane ? 0.15 : c.lipV.y) + c.ball.r;
      const ath = athletes && athletes[game.cage]; const st = ath && ath.readyBall ? ath.readyBall.clone() : V3(c.start); let p;
      if (u < 0.7) { const k = u / 0.7, e = k * k * (3 - 2 * k); p = r.from.clone().lerp(lipP, e); const rel = p.clone().sub(c.lipV), fy = Math.max(0, floorAt(c, rel.dot(c.f))) + c.ball.r; p.y = Math.max(fy, r.from.y + (fy - r.from.y) * Math.min(1, k * 4)); }
      else { const k = (u - 0.7) / 0.3; p = lipP.clone().lerp(st, k); p.y += Math.sin(k * Math.PI) * 0.35; }
      b.p = p; ballMesh.position.copy(p); ballMesh.rotation.x -= dt * 8; ballMesh.rotation.z = 0;
      if (u >= 1) { if (game.shots >= game.balls) { game.ball = null; ballMesh.visible = false; endRound(); } else resetBall(); }
    }
  }
  const levelFor = s => s >= 10 ? 3 : s >= 5 ? 2 : s >= 3 ? 1 : 0;
  function score(r) {
    const c = CAGES[game.cage], d = game.drill;
    if (d && d.type === 'call') {             // only the called target (a swish, the heart of the zone) counts
      const ok = c.rim || c.lane ? r.pts === 3 : r.t === game.called;
      if (!ok) { game.streak = 0; game.marks[game.shots - 1] = 'miss'; ui.miss(game); ui.toast(c.rim ? 'Off the rim' : c.lane ? 'Not the middle' : 'Wrong target'); liveBoard(); fx.setLevel(0); SND.crowd(0); game.ball.result = { pts: 0, wrong: true }; return; }
    }
    game.streak++; game.hits++; game.maxStreak = Math.max(game.maxStreak, game.streak); const bonus = game.streak >= 3 ? 1 : 0; game.score += r.pts + bonus;
    const lv = levelFor(game.streak), stepped = lv > fx.level; fx.setLevel(lv); fx.hit(r); SND.play('score', lv); SND.crowd(lv, true);
    if (stepped && ui.hype) ui.hype(lv);
    if (game.streak === 10) { const b = boards.boards[game.cage].g.position.clone(); fx.perfect(game.indoor, game.indoor ? V3(CAGES[game.cage].start) : b); }
    if (r.t && r.t.glow) { r.t.glow.material.opacity = 1; setTimeout(() => r.t.glow && (r.t.glow.material.opacity = 0.55), 500); }
    ui.scored(game, r, bonus); game.marks[game.shots - 1] = 'hit'; liveBoard(); boards.flash(game.cage, '+' + (r.pts + bonus));
  }
  function liveBoard() { if (boards && game.cage) boards.live(game.cage, game, game.balls || BALLS, game.marks || []); }

  /* ---- input: press to start charging where you point, let go to shoot */
  const el = renderer.domElement;
  el.addEventListener('pointermove', e => { if (game.mode !== 'cage') return; const a = aimAt(e.clientX, e.clientY); if (a) { game.aim = a; mark.position.copy(a); mark.lookAt(cam.position); mark.visible = game.ball && game.ball.state === 'ready'; } });
  el.addEventListener('pointerdown', e => {
    SND.init(); if (game.mode !== 'cage' || !game.ball || game.ball.state !== 'ready' || camT < 1) return;
    const a = aimAt(e.clientX, e.clientY); if (a) { game.aim = a; mark.position.copy(a); mark.visible = true; }
    game.charging = true; game.chargeT = 0; el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointerup', () => { if (!game.charging) return; game.charging = false; launch(game.charge); ui.meter(null); });
  /* ---- on foot: keys and, on a touch screen, a thumb stick on the left of the screen */
  const keys = new Set(), stick = { x: 0, y: 0 };
  addEventListener('keydown', e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; keys.add(e.code);
    if (game.mode === 'hub' && avatar) { if (e.code === 'Space') { avatar.jump(); e.preventDefault(); } if ((e.code === 'KeyE' || e.code === 'Enter') && game.near) enterCage(game.near); }
    if (/^Arrow/.test(e.code) && game.mode === 'hub') e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  if (matchMedia('(pointer: coarse)').matches) {
    const zone = document.createElement('div'), ring = document.createElement('div'), knob = document.createElement('div');
    Object.assign(zone.style, { position: 'fixed', left: '0', bottom: '0', width: '50%', height: '55%', zIndex: '1', touchAction: 'none' });
    const disc = (el, s, bg) => Object.assign(el.style, { position: 'fixed', width: s + 'px', height: s + 'px', borderRadius: '50%', background: bg, border: '2px solid rgba(255,255,255,.35)', pointerEvents: 'none', display: 'none', transform: 'translate(-50%,-50%)', zIndex: '1' });
    disc(ring, 120, 'rgba(12,18,34,.35)'); disc(knob, 52, 'rgba(255,197,61,.75)');
    host.after(zone); zone.after(ring); ring.after(knob); let id = null, ox = 0, oy = 0;
    zone.addEventListener('pointerdown', e => { if (game.mode !== 'hub') return; id = e.pointerId; ox = e.clientX; oy = e.clientY; zone.setPointerCapture(id);
      ring.style.display = knob.style.display = 'block'; ring.style.left = knob.style.left = ox + 'px'; ring.style.top = knob.style.top = oy + 'px'; SND.init(); });
    zone.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let dx = e.clientX - ox, dy = e.clientY - oy; const L = Math.hypot(dx, dy), M = 55; if (L > M) { dx *= M / L; dy *= M / L; }
      stick.x = dx / M; stick.y = -dy / M; knob.style.left = ox + dx + 'px'; knob.style.top = oy + dy + 'px'; });
    const up = e => { if (e.pointerId !== id) return; id = null; stick.x = stick.y = 0; ring.style.display = knob.style.display = 'none'; };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    game.stickZone = zone;
  }
  const lastAv = new THREE.Vector3();
  function walk(dt) {
    if (!avatar) return;
    const inHub = game.mode === 'hub';
    if (game.stickZone) game.stickZone.style.display = inHub ? 'block' : 'none';
    let x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    if (!inHub) x = y = 0; if (stick.x || stick.y) { x = stick.x; y = stick.y; }
    const camYaw = Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z), sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) > 0.97;
    lastAv.copy(avatar.state.pos);
    const near = avatar.update(dt, { x, y }, camYaw, sprint, inHub);
    if (!inHub) return;
    // the camera comes along: moved by however far he moved, and drawn in to an over-the-shoulder distance while he walks
    const moved = avatar.state.pos.clone().sub(lastAv); moved.y = 0;
    if (camT >= 1 && !game.camHold) { cam.position.add(moved); ctl.target.add(moved);
      const head = avatar.state.pos.clone().add(new THREE.Vector3(0, 1.3, 0)), k = Math.min(1, dt * 2.5), before = ctl.target.clone();
      ctl.target.lerp(head, avatar.state.v > 0.2 ? k : k * 0.3); cam.position.add(ctl.target.clone().sub(before));
      if (avatar.state.v > 0.3) { const off = cam.position.clone().sub(ctl.target), L = off.length(), want = THREE.MathUtils.clamp(L, 5, 10);
        if (Math.abs(L - want) > 0.01) cam.position.copy(ctl.target).addScaledVector(off.normalize(), L + (want - L) * Math.min(1, dt * 1.5));
        const lowest = 1.6; if (cam.position.y < lowest) cam.position.y = lowest; } }
    if (near !== game.near) { game.near = near; if (ui.near) ui.near(near ? CAGES[near] : null); }
  }

  addEventListener('keydown', e => {
    if (e.key === 'Escape' && game.mode === 'cage') leaveCage();
    SND.init(); if (e.key === 'm' || e.key === 'M') setMuted(!game.muted);
    if (game.mode === 'hub') { const k = ORDER.find(k => CAGES[k].key === e.key); if (k) enterCage(k); }
    if (game.mode === 'cage' && e.code === 'Space' && !e.repeat && game.ball && game.ball.state === 'ready' && camT >= 1) { if (!game.aim) game.aim = CAGES[game.cage].targets[0].c ? V3(CAGES[game.cage].targets[0].c) : CAGES[game.cage].goalC.clone(); game.charging = true; game.chargeT = 0; e.preventDefault(); }
  });
  addEventListener('keyup', e => { if (e.code === 'Space' && game.charging) { game.charging = false; launch(game.charge); ui.meter(null); } });

  function setMuted(m) { game.muted = m; game.profile.muted = m; SND.setMuted(m); saveProfile(); if (ui.muted) ui.muted(m); }
  addEventListener('pointerdown', () => SND.init(), { capture: true });

  /* ---- labels over each cage in the hub */
  const tops = {}; for (const k of ORDER) tops[k] = V3(CAGES[k].start).setY(2.6);

  /* ---- loop */
  let last = performance.now(), frameNo = 0;
  addEventListener('resize', () => { renderer.setSize(host.clientWidth, host.clientHeight); cam.aspect = host.clientWidth / host.clientHeight; cam.updateProjectionMatrix(); });
  renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000) * (game.speed || 1); last = now;
    if (camT < 1) { camT = Math.min(1, camT + dt / camDur); const e = camT * camT * (3 - 2 * camT); cam.position.lerpVectors(camFrom.p, camTo.p, e); ctl.target.lerpVectors(camFrom.t, camTo.t, e); cam.lookAt(ctl.target); }
    else if (game.mode === 'hub') ctl.update(); else cam.lookAt(ctl.target);
    for (const fn of venueUpdates) fn(dt, now / 1000);
    fx.update(dt, now / 1000); daylight.update(dt, fx.dark); SND.ambientTick(dt, daylight.now.day);
    if (game.charging) { game.chargeT += dt; const ph = (game.chargeT / 1.1) % 2; game.charge = ph < 1 ? ph : 2 - ph; ui.meter(game.charge, SWEET); }
    if (athletes && !game.freeze) for (const k of ORDER) { const a = athletes[k], mine = game.mode === 'cage' && game.cage === k;
      if (!mine && game.mode === 'cage' && (frameNo + ORDER.indexOf(k)) % 3) continue;           // the others idle at a third of the rate
      const holding = mine && game.ball && (game.ball.state === 'ready' || game.ball.state === 'winding');
      const bp = stepAthlete(a, mine ? dt : dt * (game.mode === 'cage' ? 3 : 1), holding);
      if (mine && game.ball && holding && (bp || k === 'soccer')) { const p = bp || V3(CAGES[k].start); ballMesh.position.copy(p); game.ball.p = p.clone(); if (game.ball.state === 'ready') a.readyBall = p.clone(); } }
    frameNo++;
    walk(dt);
    if (game.mode === 'cage') stepBall(dt);
    if (game.mode === 'cage' && game.clock && camT >= 1 && !game.charging && game.ball && game.ball.state === 'ready') { const before = Math.ceil(game.clock.left); game.clock.left -= dt;
      if (Math.ceil(game.clock.left) < before && game.clock.left > 0) SND.play('tick'); if (ui.clock) ui.clock(game.clock); if (game.clock.left <= 0) shotClock(); }
    if (game.run && ui.runTick && frameNo % 6 === 0) ui.runTick(game.run, game.run.t0 ? (now - game.run.t0) / 1000 : 0, game);
    if (game.mode === 'hub') ui.labels(k => { const q = tops[k].clone().project(cam); return q.z > 1 ? null : [(q.x + 1) / 2 * host.clientWidth, (1 - q.y) / 2 * host.clientHeight]; });
    if (sky) sky.position.copy(cam.position);   // the dome goes with the eye, so its far side is never clipped (it showed as a black dome)
    renderer.render(scene, cam);
  });

  // a challenge in the address: ?ch= a short code with the friend's name, the round and the score to beat
  try { const m = location.search.match(/[?&]ch=([^&]+)/); if (m) { const o = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1]).replace(/-/g, '+').replace(/_/g, '/'))))); if (o && o.s >= 0 && o.k && o.m) game.challenge = { n: String(o.n || 'A friend').slice(0, 24), k: o.k, v: o.v, s: +o.s, m: o.m }; } } catch (e) {}
  function challengeLink(mode, k, s) {
    const o = { n: game.profile.name || 'A friend', k, v: game.venue, s, m: mode }, code = btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return location.origin + location.pathname + '?ch=' + code;
  }
  function takeChallenge() {
    const ch = game.challenge; if (!ch) return; if (ch.v && VENUES[ch.v]) { game.forceVenue = ch.v; setVenue(ch.v); }
    if (ch.m === 'run') return startRun();
    const d = DRILLS.find(x => x.id === ch.m); if (CAGES[ch.k]) enterCage(ch.k, d ? { drill: d } : {});
  }
  async function top(mode, k, v) { if (!BOARD_URL) return null; const board = mode === 'run' ? 'run:' + v : mode + ':' + k + ':' + v;
    try { const r = await fetch(BOARD_URL + '/top?board=' + encodeURIComponent(board)); return r.ok ? (await r.json()).top : null; } catch (e) { return null; } }
  return { online: !!BOARD_URL, top, startRun, DRILLS, drill(k, id) { const d = DRILLS.find(x => x.id === id); if (d) enterCage(k, { drill: d }); }, totalStars: () => totalStars(game.profile), rankOf,
    challengeLink, takeChallenge, setName(n) { game.profile.name = String(n || '').trim().slice(0, 24) || 'Player'; saveProfile(); },
    enterCage, leaveCage, setVenue(k) { setVenue(k); if (game.mode === 'hub') flyTo(hubPos(), [0, 0.5, 1]); }, unlocked, VENUE_ORDER, CAGES, ORDER, VENUES, levelOf, xpFor, BALLS, SWEET, game,
    replay() { if (game.round === 'run') startRun(); else enterCage(game.cage, game.drill ? { drill: game.drill } : {}); }, saveProfile,
    poseAt(k, tm) { const a = athletes[k]; game.freeze = true; startMotion(a, () => {}); a.motion.t = Math.max(0, tm - 0.001); if (k === 'basketball') { a.idle.stop(); a.jump.play(); a.jump.time = 0.36 + tm; a.jump.weight = 1; }
      const bp = stepAthlete(a, 0.001, true); const c = CAGES[k]; ballMesh.scale.set(c.ball.r, c.ball.r * (c.ball.egg ? 1.55 : 1), c.ball.r); ballMesh.material.map = ballSkin(k); ballMesh.material.needsUpdate = true;
      if (bp) { ballMesh.visible = true; ballMesh.position.copy(bp); } else ballMesh.visible = false; return !!bp; },
    hideRing(h) { if (ringRoot) ringRoot.visible = !h; },
    /* (30 Dec) the clean plate for the painters: only the venue's scenery (userData.plate), the sky and the lights */
    plate(on) { if (on) { game._plate = []; scene.traverse(o => { if (o === scene || o.isLight || o === sky || o.userData.plate || !o.visible) return; let p = o.parent; while (p && p !== scene) { if (p.userData.plate) return; p = p.parent; }
        if (o.isMesh || o.isSprite || o.isPoints || o.isLine) { game._plate.push(o); o.visible = false; } }); }
      else { for (const o of game._plate || []) o.visible = true; game._plate = null; } },
    fov(v) { cam.fov = v; cam.updateProjectionMatrix(); },
    pick(x, y) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), cam); return r.intersectObjects(scene.children, true).slice(0, 4).map(h => ({ d: Math.round(h.distance), type: h.object.type, name: h.object.name, geo: h.object.geometry && h.object.geometry.type, mat: h.object.material && h.object.material.type, p: h.point.toArray().map(Math.round), plate: !!h.object.userData.plate })); },
    camInfo() { return { pos: cam.position.toArray(), dir: cam.getWorldDirection(new THREE.Vector3()).toArray(), fov: cam.fov, aspect: cam.aspect, w: renderer.domElement.width, h: renderer.domElement.height, pr: renderer.getPixelRatio(), cw: renderer.domElement.clientWidth, ch: renderer.domElement.clientHeight }; },
    /* the plate's distance pass: every pixel the distance from the camera, log-scaled 20 m to 20 km, 16 bits in red and green */
    plateDepth(on) { if (on) { game._pd = { bg: scene.background, fog: scene.fog, sky: sky && sky.visible }; if (sky) sky.visible = false; scene.fog = null; scene.background = new THREE.Color(0, 0, 0);
        scene.overrideMaterial = new THREE.ShaderMaterial({ vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
          fragmentShader: 'varying vec3 w; void main(){ float t = clamp(log(length(w - cameraPosition) / 20.0) / log(1000.0), 0.0, 1.0) * 255.0; gl_FragColor = vec4(floor(t) / 255.0, fract(t), 0.0, 1.0); }', side: THREE.DoubleSide }); }
      else if (game._pd) { scene.overrideMaterial = null; scene.background = game._pd.bg; scene.fog = game._pd.fog; if (sky) sky.visible = game._pd.sky; game._pd = null; } },
    look(pos, at) { camT = 1; game.camHold = true; ctl.enabled = false; ctl.autoRotate = false; ctl.enableDamping = false; ctl.minDistance = 0.1; ctl.maxDistance = Infinity; ctl.maxPolarAngle = Math.PI; cam.position.set(...pos); ctl.target.set(...at); cam.lookAt(ctl.target); },
    athletes: () => athletes, boards: () => boards, fx, daylight, avatar: () => avatar, keys, stick, playNear() { if (game.near) enterCage(game.near); },
    setLight(m) { game.profile.light = m; saveProfile(); daylight.setMode(m); }, setMuted,
    perfectTest() { fx.setLevel(3); const b = boards.boards[game.cage].g.position.clone(); return fx.perfect(game.indoor, game.indoor ? V3(CAGES[game.cage].start) : b); },
    simTest(k, i, power) {            // where the ball leaves his hand, and what that shot does, without playing it
      const c = CAGES[k], a = athletes && athletes[k]; let from = c.releaseV.clone();
      if (a && k !== 'soccer') { const M = RELEASE[k] - 0.001; this.poseAt(k, M); if (a.releasePoint) from = a.releasePoint.clone(); }
      if (k === 'soccer') from = V3(c.start); game.freeze = false;
      const t = c.targets[i], aim = t.c ? V3(t.c) : c.goalC.clone(), s = shotFor(c, from, aim, power, SWEET), r = simulate(c, from, s.v0, s.w);
      return { from: from.toArray().map(x => +x.toFixed(2)), pts: r.result ? r.result.pts : 0, end: r.end };
    },
    testShot(i, power) { const c = CAGES[game.cage]; const t = c.targets[i]; game.aim = t.c ? V3(t.c) : c.goalC.clone(); launch(power); } };
}
window.HoopDreamsGame = { start };
