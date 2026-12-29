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
import { makeAthletes, stepAthlete, startMotion } from './athletes.js';
import { VENUES, VENUE_ORDER, skyDome } from './venues.js';
import { makeBoards } from './scoreboards.js';
const BALLS = 10;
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

/* ==== sound: short, procedural, quiet */
let AC = null;
function audio() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} return AC; }
function blip(kind) {
  const ac = audio(); if (!ac || game.muted) return; const t = ac.currentTime, o = ac.createGain(); o.connect(ac.destination);
  const noise = (dur, f, q, vol) => { const b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const s = ac.createBufferSource(); s.buffer = b; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const g = ac.createGain(); g.gain.value = vol; s.connect(bp); bp.connect(g); g.connect(o); s.start(t); };
  const tone = (f, dur, vol, type = 'sine', f2) => { const s = ac.createOscillator(), g = ac.createGain(); s.type = type; s.frequency.setValueAtTime(f, t);
    if (f2) s.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(g); g.connect(o); s.start(t); s.stop(t + dur); };
  if (kind === 'launch') noise(0.12, 900, 1.2, 0.25);
  if (kind === 'score') { noise(0.35, 3200, 0.8, 0.18); tone(880, 0.25, 0.08); tone(1320, 0.35, 0.05); }
  if (kind === 'clank') { tone(420, 0.35, 0.12, 'triangle', 300); tone(1260, 0.2, 0.05, 'triangle'); }
  if (kind === 'thud') noise(0.18, 180, 0.7, 0.5);
  if (kind === 'net') noise(0.3, 600, 0.6, 0.22);
}

/* ==== the profile: best per cage, experience, level, venue; career and friends grow from this */
const SAVE = 'hoopdreams.game.v1';
// best: each cage's best anywhere; bestV: each venue's own bests; log: the last 40 rounds
const freshProfile = () => ({ name: 'Player', xp: 0, rounds: 0, best: {}, bestV: {}, log: [], venue: 'park' });
function loadProfile() { try { return Object.assign(freshProfile(), JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch (e) { return freshProfile(); } }
function saveProfile() { try { localStorage.setItem(SAVE, JSON.stringify(game.profile)); } catch (e) {} }
const levelOf = xp => Math.floor(Math.sqrt(xp / 60)) + 1;
const xpFor = lv => 60 * (lv - 1) * (lv - 1);

/* ==== state */
const game = { mode: 'hub', cage: null, shots: 0, score: 0, streak: 0, ball: null, charging: false, charge: 0, aim: null,
  profile: loadProfile(), muted: false, feed: [] };
window.__game = game;

export async function start(host, ui) {
  let boards = null;   // the LED boards on the cages, made once the ring has loaded
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(host.clientWidth, host.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8f8a80, 1.35); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(-22, 40, 26); sun.castShadow = true; sun.shadow.bias = -0.0004;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 130 }); scene.add(sun);
  scene.add(slab());
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x6f9a55, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(390, 64), groundMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const groundRect = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), groundMat); groundRect.rotation.x = -Math.PI / 2; groundRect.receiveShadow = true; groundRect.visible = false; scene.add(groundRect);
  /* ---- venues: each builds its own group round the slab and sets the sky, light and ground */
  let sky = null, venueGroup = null, venueUpdates = [], venueCam = null;
  const unlocked = k => /[?&]all=1/.test(location.search) || levelOf(game.profile.xp) >= VENUES[k].level;
  function setVenue(k) {
    if (!VENUES[k] || !unlocked(k)) k = 'park';
    if (venueGroup) { scene.remove(venueGroup); venueGroup.traverse(o => { o.geometry && o.geometry.dispose(); }); }
    venueGroup = new THREE.Group(); scene.add(venueGroup); venueUpdates = []; venueCam = null;
    const ctx = {
      group: venueGroup,
      sky(top, bottom, glow) { if (sky) scene.remove(sky); sky = skyDome(top, bottom, glow); scene.add(sky); },
      light(o) { hemi.intensity = o.hemi; hemi.color.set(o.hemiSky || 0xffffff); hemi.groundColor.set(o.hemiGround || 0x8f8a80);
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
    VENUES[k].build(ctx); game.venue = k; game.profile.venue = k; saveProfile();
    if (boards && game.mode === 'hub') boards.hub(game.profile.best, VENUES[k].name);
    if (game.mode === 'hub' && ui.venues) ui.venues(game);
  }
  setVenue(new URLSearchParams(location.search).get('venue') || game.profile.venue);

  const cam = new THREE.PerspectiveCamera(50, host.clientWidth / host.clientHeight, 0.1, 900);
  const ctl = new OrbitControls(cam, renderer.domElement);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.08, maxPolarAngle: Math.PI * 0.47, minDistance: 8, maxDistance: 90, enablePan: false });
  const hubPos = () => { const h = (venueCam && venueCam.hub) || [9, 17, -29]; if (cam.aspect >= 1) return h; return (venueCam && venueCam.phone) || [h[0] * 1.4, h[1] * 2.1, h[2] * 1.4]; };
  cam.position.set(...hubPos()); ctl.target.set(0, 0.5, 1);

  // the ring itself, from the model
  const [buf, pbuf] = await Promise.all([fetch('ring.glb').then(r => r.arrayBuffer()), fetch('player.glb').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)]);
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gl = await loader.parseAsync(buf, '');
  const colliders = [];
  gl.scene.traverse(o => {
    if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true;
    if (/__ball$/.test(o.name)) o.visible = false;        // the model's balls; the game throws its own
  });
  scene.add(gl.scene);
  // the players: the real body at each cage; the model's grey figures stay only if it cannot load
  let athletes = null;
  if (pbuf) try {
    const pg = await loader.parseAsync(pbuf, ''); athletes = makeAthletes(scene, pg, CAGES, ORDER);
    gl.scene.traverse(o => { if (o.isMesh && /__(player|racket)$/.test(o.name)) o.visible = false; });
  } catch (e) { console.warn('[game] players did not load', e); athletes = null; }

  // the ball in play
  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ roughness: 0.6 }));
  ballMesh.castShadow = true; ballMesh.visible = false; scene.add(ballMesh);
  // the aim mark on the target wall
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false }));
  mark.renderOrder = 10; mark.visible = false; scene.add(mark);
  // glow rings on the targets so they read from the shooter's spot
  const glows = new THREE.Group(); scene.add(glows);

  /* ---- cameras */
  let camFrom = null, camTo = null, camT = 1;
  function flyTo(pos, at, dur = 1.1) { camFrom = { p: cam.position.clone(), t: ctl.target.clone() }; camTo = { p: V3(pos), t: V3(at) }; camT = 0; camDur = dur; }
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
  function enterCage(k) {
    const c = CAGES[k]; game.mode = 'cage'; game.cage = k; game.shots = 0; game.score = 0; game.streak = 0; game.feed = []; game.marks = [];
    ctl.enabled = false; const [p, at] = cageView(c); flyTo(p, at);
    glows.clear();
    for (const t of c.targets) {
      if (t.kind === 'ring' || t.kind === 'hole') { const g = new THREE.Mesh(new THREE.RingGeometry(t.r * 0.97, t.r * 1.12, 40), new THREE.MeshBasicMaterial({ color: t.pts === 3 ? 0xffc53d : 0x4fe0ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
        g.position.copy(V3(t.c)); g.lookAt(V3(t.c).add(c.planeN)); glows.add(g); t.glow = g; }
      if (t.kind === 'zone') { const g = new THREE.Mesh(new THREE.PlaneGeometry(t.w, t.h), new THREE.MeshBasicMaterial({ color: 0x4fe0ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
        g.position.copy(V3(t.c)); g.lookAt(V3(t.c).add(c.planeN)); glows.add(g); t.glow = g; }
    }
    resetBall(); ui.enterCage(c, game); liveBoard();
  }
  function leaveCage() {
    game.mode = 'hub'; game.cage = null; ballMesh.visible = false; mark.visible = false; glows.clear();
    flyTo(hubPos(), [0, 0.5, 1]); setTimeout(() => { ctl.enabled = true; }, 1200); ui.hub(game); boards.hub(game.profile.best, VENUES[game.venue].name);
  }
  function resetBall() {
    const c = CAGES[game.cage]; ballMesh.material.color.set(c.ball.color);
    ballMesh.scale.set(c.ball.r, c.ball.r * (c.ball.egg ? 1.55 : 1), c.ball.r); ballMesh.position.copy(V3(c.start)); ballMesh.visible = true;
    ballMesh.rotation.set(0, 0, 0); game.ball = { state: 'ready', p: V3(c.start), t: 0, result: null };
  }
  function endRound() {
    const c = CAGES[game.cage], k = game.cage, p = game.profile;
    const best = p.best[k] || 0, isBest = game.score > best; if (isBest) p.best[k] = game.score;
    const vb = (p.bestV[game.venue] = p.bestV[game.venue] || {}), venueBest = game.score > (vb[k] || 0); if (venueBest) vb[k] = game.score;
    p.log.unshift({ k, v: game.venue, s: game.score, at: Date.now() }); p.log.length = Math.min(p.log.length, 40);
    const before = levelOf(p.xp); const xp = 10 + game.score * 3; p.xp += xp; p.rounds++; saveProfile();
    ui.roundOver({ cage: c, score: game.score, best: Math.max(best, game.score), isBest, xp, levelUp: levelOf(p.xp) > before, level: levelOf(p.xp) });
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
      const sim = simulate(c, from, shotFor(c, from, aim, power, SWEET)); b.sim = sim; b.t = 0; b.ev = 0; b.result = sim.result; b.state = 'flying'; };
    game.shots++; mark.visible = false; ui.shot(game); liveBoard();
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
      if (b.ev === 0 && b.t >= 0) blip('launch');
      while (b.ev < b.sim.events.length && b.sim.events[b.ev][0] <= b.t) { const [, kind, r] = b.sim.events[b.ev++]; if (kind === 'score') score(r); else if (kind !== 'wall') blip(kind); }
      let i = 0; while (i < P.length - 2 && P[i + 1][0] < b.t) i++;
      const p0 = P[i], p1 = P[Math.min(i + 1, P.length - 1)], u = p1[0] > p0[0] ? THREE.MathUtils.clamp((b.t - p0[0]) / (p1[0] - p0[0]), 0, 1) : 1;
      b.p = new THREE.Vector3(p0[1] + (p1[1] - p0[1]) * u, p0[2] + (p1[2] - p0[2]) * u, p0[3] + (p1[3] - p0[3]) * u);
      ballMesh.position.copy(b.p); ballMesh.rotation.x += dt * 9;
      if (c.ball.egg) { const d = new THREE.Vector3(p1[1] - p0[1], p1[2] - p0[2], p1[3] - p0[3]); if (d.lengthSq() > 1e-8) ballMesh.lookAt(b.p.clone().add(d)); ballMesh.rotateX(Math.PI / 2); }
      if (b.t >= b.sim.t) { b.state = 'returning'; b.ret = { from: b.p.clone(), t: 0 }; if (!b.result) { game.streak = 0; game.marks[game.shots - 1] = 'miss'; ui.miss(game); liveBoard(); } }
    } else if (b.state === 'returning') {
      // down to the cage floor, roll to the lip, then back to the hands, the way the cage brings it back
      const r = b.ret; r.t += dt; const T = c.lane ? 2.4 : 1.8, u = Math.min(1, r.t / T);
      const lipP = c.lipV.clone().addScaledVector(c.f, c.lane ? -0.3 : 0.15); lipP.y = (c.lane ? 0.15 : c.lipV.y) + c.ball.r;
      const ath = athletes && athletes[game.cage]; const st = ath && ath.readyBall ? ath.readyBall.clone() : V3(c.start); let p;
      if (u < 0.7) { const k = u / 0.7, e = k * k * (3 - 2 * k); p = r.from.clone().lerp(lipP, e); const rel = p.clone().sub(c.lipV), fy = Math.max(0, floorAt(c, rel.dot(c.f))) + c.ball.r; p.y = Math.max(fy, r.from.y + (fy - r.from.y) * Math.min(1, k * 4)); }
      else { const k = (u - 0.7) / 0.3; p = lipP.clone().lerp(st, k); p.y += Math.sin(k * Math.PI) * 0.35; }
      b.p = p; ballMesh.position.copy(p); ballMesh.rotation.x -= dt * 8; ballMesh.rotation.z = 0;
      if (u >= 1) { if (game.shots >= BALLS) { game.ball = null; ballMesh.visible = false; endRound(); } else resetBall(); }
    }
  }
  function score(r) {
    game.streak++; const bonus = game.streak >= 3 ? 1 : 0; game.score += r.pts + bonus; blip('score');
    if (r.t && r.t.glow) { r.t.glow.material.opacity = 1; setTimeout(() => r.t.glow && (r.t.glow.material.opacity = 0.55), 500); }
    ui.scored(game, r, bonus); game.marks[game.shots - 1] = 'hit'; liveBoard(); boards.flash(game.cage, '+' + (r.pts + bonus));
  }
  function liveBoard() { if (boards && game.cage) boards.live(game.cage, game, BALLS, game.marks || []); }

  /* ---- input: press to start charging where you point, let go to shoot */
  const el = renderer.domElement;
  el.addEventListener('pointermove', e => { if (game.mode !== 'cage') return; const a = aimAt(e.clientX, e.clientY); if (a) { game.aim = a; mark.position.copy(a); mark.lookAt(cam.position); mark.visible = game.ball && game.ball.state === 'ready'; } });
  el.addEventListener('pointerdown', e => {
    audio(); if (game.mode !== 'cage' || !game.ball || game.ball.state !== 'ready' || camT < 1) return;
    const a = aimAt(e.clientX, e.clientY); if (a) { game.aim = a; mark.position.copy(a); mark.visible = true; }
    game.charging = true; game.chargeT = 0; el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointerup', () => { if (!game.charging) return; game.charging = false; launch(game.charge); ui.meter(null); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && game.mode === 'cage') leaveCage();
    if (e.key === 'm' || e.key === 'M') game.muted = !game.muted;
    if (game.mode === 'hub') { const k = ORDER.find(k => CAGES[k].key === e.key); if (k) enterCage(k); }
    if (game.mode === 'cage' && e.code === 'Space' && !e.repeat && game.ball && game.ball.state === 'ready' && camT >= 1) { if (!game.aim) game.aim = CAGES[game.cage].targets[0].c ? V3(CAGES[game.cage].targets[0].c) : CAGES[game.cage].goalC.clone(); game.charging = true; game.chargeT = 0; e.preventDefault(); }
  });
  addEventListener('keyup', e => { if (e.code === 'Space' && game.charging) { game.charging = false; launch(game.charge); ui.meter(null); } });

  /* ---- labels over each cage in the hub */
  const tops = {}; for (const k of ORDER) tops[k] = V3(CAGES[k].start).setY(2.6);

  /* ---- loop */
  let last = performance.now(), frameNo = 0;
  addEventListener('resize', () => { renderer.setSize(host.clientWidth, host.clientHeight); cam.aspect = host.clientWidth / host.clientHeight; cam.updateProjectionMatrix(); });
  renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (camT < 1) { camT = Math.min(1, camT + dt / camDur); const e = camT * camT * (3 - 2 * camT); cam.position.lerpVectors(camFrom.p, camTo.p, e); ctl.target.lerpVectors(camFrom.t, camTo.t, e); cam.lookAt(ctl.target); }
    else if (game.mode === 'hub') ctl.update(); else cam.lookAt(ctl.target);
    for (const fn of venueUpdates) fn(dt, now / 1000);
    if (game.charging) { game.chargeT += dt; const ph = (game.chargeT / 1.1) % 2; game.charge = ph < 1 ? ph : 2 - ph; ui.meter(game.charge, SWEET); }
    if (athletes && !game.freeze) for (const k of ORDER) { const a = athletes[k], mine = game.mode === 'cage' && game.cage === k;
      if (!mine && game.mode === 'cage' && (frameNo + ORDER.indexOf(k)) % 3) continue;           // the others idle at a third of the rate
      const holding = mine && game.ball && (game.ball.state === 'ready' || game.ball.state === 'winding');
      const bp = stepAthlete(a, mine ? dt : dt * (game.mode === 'cage' ? 3 : 1), holding);
      if (mine && game.ball && holding && (bp || k === 'soccer')) { const p = bp || V3(CAGES[k].start); ballMesh.position.copy(p); game.ball.p = p.clone(); if (game.ball.state === 'ready') a.readyBall = p.clone(); } }
    frameNo++;
    if (game.mode === 'cage') stepBall(dt);
    if (game.mode === 'hub') ui.labels(k => { const q = tops[k].clone().project(cam); return q.z > 1 ? null : [(q.x + 1) / 2 * host.clientWidth, (1 - q.y) / 2 * host.clientHeight]; });
    renderer.render(scene, cam);
  });

  return { enterCage, leaveCage, setVenue(k) { setVenue(k); if (game.mode === 'hub') flyTo(hubPos(), [0, 0.5, 1]); }, unlocked, VENUE_ORDER, CAGES, ORDER, VENUES, levelOf, xpFor, BALLS, SWEET, game,
    replay() { enterCage(game.cage); }, saveProfile,
    poseAt(k, tm) { const a = athletes[k]; game.freeze = true; startMotion(a, () => {}); a.motion.t = Math.max(0, tm - 0.001); if (k === 'basketball') { a.idle.stop(); a.jump.play(); a.jump.time = 0.36 + tm; a.jump.weight = 1; }
      const bp = stepAthlete(a, 0.001, true); if (bp) { ballMesh.visible = true; ballMesh.position.copy(bp); } return !!bp; },
    look(pos, at) { camT = 1; ctl.enabled = false; cam.position.set(...pos); ctl.target.set(...at); cam.lookAt(ctl.target); },
    athletes: () => athletes, boards: () => boards,
    simTest(k, i, power) {            // where the ball leaves his hand, and what that shot does, without playing it
      const c = CAGES[k], a = athletes && athletes[k]; let from = c.releaseV.clone();
      if (a && k !== 'soccer') { const M = { basketball: 0.619, football: 0.559, tennis: 0.919, baseball: 0.859 }[k]; this.poseAt(k, M); if (a.releasePoint) from = a.releasePoint.clone(); }
      if (k === 'soccer') from = V3(c.start); game.freeze = false;
      const t = c.targets[i], aim = t.c ? V3(t.c) : c.goalC.clone(), r = simulate(c, from, shotFor(c, from, aim, power, SWEET));
      return { from: from.toArray().map(x => +x.toFixed(2)), pts: r.result ? r.result.pts : 0, end: r.end };
    },
    testShot(i, power) { const c = CAGES[game.cage]; const t = c.targets[i]; game.aim = t.c ? V3(t.c) : c.goalC.clone(); launch(power); } };
}
window.HoopDreamsGame = { start };
