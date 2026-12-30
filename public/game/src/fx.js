/* ==== the show: what happens at the goal as a streak builds
   Three in a row and the goal starts to glow. Five and it is on fire: the rim (or the targets) burns, the net
   sparkles, the backboard (or the target wall) lights up all round. Ten in a row is the big one: outdoors a bolt
   of lightning hits the cage with a flash and thunder; indoors the lights blow out, the place goes dark and
   floodlights clunk on one by one onto the player. Every hit throws sparks, bigger as the streak climbs. */
import * as THREE from 'three';
import { play } from './sound.js';

const V3 = a => new THREE.Vector3(...a);
const FIRE = new THREE.Color(0xff7a1a), HOT = new THREE.Color(0xffe08a), ICE = new THREE.Color(0x4fe0ff);

function sparkTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d');
  const g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,200,.9)'); g.addColorStop(1, 'rgba(255,200,120,0)');
  q.fillStyle = g; q.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}

export function makeFX(env) {
  const { scene, renderer, hemi, sun, overlay } = env;
  const root = new THREE.Group(); scene.add(root);

  /* ---- sparks: one pool of points, each with its own speed, colour and life */
  const N = 900, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pm = new THREE.PointsMaterial({ size: 0.09, map: sparkTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(pg, pm); points.frustumCulled = false; root.add(points);
  let head = 0; for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999;
  function spark(p, v, c, l = 1) { const i = head; head = (head + 1) % N; pos.set([p.x, p.y, p.z], i * 3); vel.set([v.x, v.y, v.z], i * 3); col.set([c.r, c.g, c.b], i * 3); life[i] = max[i] = l; }
  function burstAt(p, n, speed, color, spread = 1, up = 0.6) {
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) { const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * up + (1 - up) * (Math.random() - 0.5), Math.random() - 0.5).normalize().multiplyScalar(speed * (0.35 + Math.random() * 0.65) * spread);
      c.copy(color).lerp(HOT, Math.random() * 0.6); spark(p, v, c, 0.5 + Math.random() * 0.8); }
  }

  /* ---- glow pieces: anything additive and lit from within */
  const glowMat = color => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  function bar(a, b, w, mat) {     // a glowing bar from a to b
    const d = b.clone().sub(a), L = d.length(), m = new THREE.Mesh(new THREE.BoxGeometry(w, w, L), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); return m;
  }
  function frame(center, side, up, hw, hh, w, mat) {   // a lit rectangle: four bars round the edge
    const g = new THREE.Group(), P = (u, v) => center.clone().addScaledVector(side, u).addScaledVector(up, v);
    const a = P(-hw, -hh), b = P(hw, -hh), c = P(hw, hh), d = P(-hw, hh); [[a, b], [b, c], [c, d], [d, a]].forEach(([p, q]) => g.add(bar(p, q, w, mat))); return g;
  }

  /* ---- the rig at the cage in play */
  let rig = null, level = 0, cage = null, t0 = 0;
  function setCage(c) {
    clearRig(); cage = c; if (!c) return; rig = { group: new THREE.Group(), mats: [], emit: [] }; root.add(rig.group);
    const up = new THREE.Vector3(0, 1, 0);
    if (c.rim) {                         // basketball: the rim, the net under it, the backboard's edge and its glass
      const rc = V3(c.rim.c);
      const ringM = glowMat(FIRE); const ring = new THREE.Mesh(new THREE.TorusGeometry(c.rim.r, 0.028, 10, 48), ringM); ring.rotation.x = Math.PI / 2; ring.position.copy(rc); rig.group.add(ring);
      const haloM = glowMat(FIRE); const halo = new THREE.Mesh(new THREE.TorusGeometry(c.rim.r, 0.09, 8, 48), haloM); halo.rotation.x = Math.PI / 2; halo.position.copy(rc); rig.group.add(halo);
      const bc = new THREE.Vector3(0, (c.board.y[0] + c.board.y[1]) / 2, c.board.z - 0.03), hw = c.board.x, hh = (c.board.y[1] - c.board.y[0]) / 2;
      const edgeM = glowMat(ICE); rig.group.add(frame(bc, new THREE.Vector3(1, 0, 0), up, hw, hh, 0.05, edgeM));
      const sqM = glowMat(ICE); rig.group.add(frame(new THREE.Vector3(0, c.rim.c[1] + 0.3, c.board.z - 0.035), new THREE.Vector3(1, 0, 0), up, 0.3, 0.22, 0.03, sqM));
      const glassM = glowMat(ICE); const glass = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, hh * 2), glassM); glass.position.copy(bc); glass.rotation.y = Math.PI; rig.group.add(glass);
      rig.mats = [{ m: ringM, at: [0.55, 1, 1] }, { m: haloM, at: [0.12, 0.35, 0.5] }, { m: edgeM, at: [0, 0.9, 1] }, { m: sqM, at: [0, 0.9, 1] }, { m: glassM, at: [0, 0.12, 0.22] }];
      rig.hit = rc.clone(); rig.emit = [{ kind: 'net', c: rc, r: c.rim.r }]; rig.fire = [ringM, haloM]; rig.light = [edgeM, sqM, glassM];
    } else {                             // the target cages: each ring or hole burns, the target wall lights up all round
      const side = c.s.clone(), n = c.planeN.clone(); let hw = 0.5, hh = 0.5, center = c.goalC.clone();
      if (c.board && c.board.c) { center = V3(c.board.c); hw = c.board.hu; hh = c.board.hv; }
      else { const pts = c.targets.map(t => V3(t.c)); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
        for (const [i, p] of pts.entries()) { const t = c.targets[i], r = t.r || Math.max(t.w, t.h) / 2, o = p.clone().sub(center); const u = o.dot(side), v = o.y; u0 = Math.min(u0, u - r); u1 = Math.max(u1, u + r); v0 = Math.min(v0, v - r); v1 = Math.max(v1, v + r); }
        const pad = c.lane ? 0.12 : 0.25; center.addScaledVector(side, (u0 + u1) / 2).add(new THREE.Vector3(0, (v0 + v1) / 2, 0)); hw = (u1 - u0) / 2 + pad; hh = (v1 - v0) / 2 + pad; }
      center.addScaledVector(n, -0.04);
      const edgeM = glowMat(ICE); rig.group.add(frame(center, side, up, hw, hh, c.lane ? 0.03 : 0.06, edgeM));
      const fires = [];
      for (const t of c.targets) { const m = glowMat(FIRE), tc = V3(t.c).addScaledVector(n, -0.03);
        const g = t.kind === 'zone' ? frame(tc, side, up, t.w / 2, t.h / 2, 0.04, m) : new THREE.Mesh(new THREE.TorusGeometry(t.r, 0.035, 8, 40), m);
        if (t.kind !== 'zone') { g.position.copy(tc); g.lookAt(tc.clone().add(n)); } rig.group.add(g); fires.push(m); t.fx = { c: tc, r: t.r || 0.3 }; }
      rig.mats = [...fires.map(m => ({ m, at: [0.45, 1, 1] })), { m: edgeM, at: [0, 0.9, 1] }];
      rig.hit = c.goalC.clone(); rig.emit = c.targets.map(t => ({ kind: 'ring', c: t.fx.c, r: t.fx.r })); rig.fire = fires; rig.light = [edgeM];
      rig.netAt = { center: center.clone().addScaledVector(n, (c.netGap || 0.35) * 0.8), side, hw, hh };
    }
    level = 0; apply(0);
  }
  function clearRig() { if (rig) { root.remove(rig.group); rig.group.traverse(o => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose && o.material.dispose(); }); } rig = null; }
  function apply(l) { if (!rig) return; for (const r of rig.mats) r.target = l === 0 ? 0 : r.at[Math.min(3, l) - 1]; }

  // the streak steps up or falls away
  function setLevel(l) {
    if (l === level) return; const up = l > level; level = l; apply(l);
    if (up && l >= 1) play('hype', l);
  }
  // a hit: sparks where the ball went in, more of them, hotter, as the streak grows
  function hit(r) {
    if (!rig) return; const p = r && r.t && r.t.fx ? r.t.fx.c : rig.hit, n = [14, 30, 70, 120][level] || 14, col = level >= 2 ? FIRE : level === 1 ? HOT : ICE;
    burstAt(p, n, 2.2 + level, col, 1, 0.5);
    if (cage.rim && level >= 1) for (let i = 0; i < 20 + level * 20; i++) { const a = Math.random() * Math.PI * 2, rr = cage.rim.r * Math.random();   // a shower down through the net
      spark(p.clone().add(new THREE.Vector3(Math.cos(a) * rr, -0.05, Math.sin(a) * rr)), new THREE.Vector3((Math.random() - 0.5) * 0.4, -1.2 - Math.random() * 2, (Math.random() - 0.5) * 0.4), HOT.clone().lerp(FIRE, Math.random()), 0.8 + Math.random() * 0.6); }
    for (const m of rig.light) m.opacity = 1.4;       // the wall/board blazes for a moment on every hit at a streak
  }

  /* ---- ten in a row */
  const saved = []; let show = null;
  function perfect(indoor, strikeAt) {
    if (show) return 0; show = { t: 0, indoor, strikeAt: strikeAt.clone(), steps: new Set() };
    if (indoor) {                       // lights out, darkness, then floodlights one by one onto the player
      play('powerDown');
      saved.length = 0; saved.push({ o: hemi, i: hemi.intensity }, { o: sun, i: sun.intensity });
      scene.traverse(o => { if (o.isLight && o !== hemi && o !== sun && !o.userData.fxFlood) saved.push({ o, i: o.intensity }); });
      show.exposure = renderer.toneMappingExposure; show.dur = 7.5; aimFloods(strikeAt);
      for (const m of env.glowMats ? env.glowMats() : []) saved.push({ m, e: m.emissiveIntensity });
    } else { show.dur = 3.2; buildBolt(strikeAt); }
    return show.dur;
  }
  // a bolt: a jagged line from the clouds to the strike point, made by halving and kicking each segment
  let bolt = null;
  function buildBolt(at) {
    if (bolt) root.remove(bolt);
    let pts = [at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 30, 90, (Math.random() - 0.5) * 30)), at.clone()];
    for (let k = 0; k < 6; k++) { const nx = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], m = a.clone().lerp(b, 0.5), L = a.distanceTo(b);
      m.add(new THREE.Vector3((Math.random() - 0.5) * L * 0.35, (Math.random() - 0.5) * L * 0.1, (Math.random() - 0.5) * L * 0.35)); nx.push(a, m); } nx.push(pts[pts.length - 1]); pts = nx; }
    bolt = new THREE.Group();
    const core = glowMat(0xffffff), glow = glowMat(0x9fc8ff);
    for (let i = 0; i < pts.length - 1; i++) { bolt.add(bar(pts[i], pts[i + 1], 0.12, core)); bolt.add(bar(pts[i], pts[i + 1], 0.55, glow)); }
    // a few forks
    for (let f = 0; f < 3; f++) { const i0 = 8 + Math.floor(Math.random() * (pts.length - 20)); let a = pts[i0].clone();
      for (let s = 0; s < 6; s++) { const b = a.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, -3 - Math.random() * 4, (Math.random() - 0.5) * 6)); bolt.add(bar(a, b, 0.06, core)); a = b; } }
    bolt.userData = { core, glow }; bolt.visible = false; root.add(bolt);
  }
  /* the floodlights are built when an indoor venue opens, dark, so the lights are already in every shader and the
     blackout does not stall while they are added; at the show they are turned onto the player */
  let floods = null;
  function venue(indoor) {
    if (floods) { root.remove(floods); floods = null; } if (!indoor) return;
    floods = new THREE.Group(); const mats = [];
    for (let i = 0; i < 4; i++) {
      const l = new THREE.SpotLight(0xfff6e0, 0, 40, 0.42, 0.35, 1.2); l.userData.fxFlood = true; floods.add(l, l.target);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.6, 16), new THREE.MeshBasicMaterial({ color: 0x222222 })); head.visible = false; floods.add(head);
      const lensM = glowMat(0xfff4d6); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), lensM); floods.add(lens);
      const coneM = glowMat(0xfff1cc); const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24, 1, true), coneM); floods.add(cone);
      mats.push({ l, head, lens, lensM, cone, coneM, on: 1.6 + i * 0.55 }); }
    floods.userData.mats = mats; root.add(floods);
  }
  function aimFloods(at) {
    for (const [i, f] of floods.userData.mats.entries()) { const a = i / 4 * Math.PI * 2 + 0.6, p = new THREE.Vector3(at.x + Math.cos(a) * 9, 13.5, at.z + Math.sin(a) * 9);
      f.l.position.copy(p); f.l.target.position.copy(at).setY(0.8); f.l.intensity = 0; delete f.ramp;
      f.head.position.copy(p); f.head.lookAt(at); f.head.rotateX(Math.PI / 2); f.head.visible = true;
      f.lens.position.copy(p).add(at.clone().sub(p).normalize().multiplyScalar(0.32)); f.lens.lookAt(at); f.lensM.opacity = 0;
      const len = p.distanceTo(at); f.cone.scale.set(Math.tan(0.42) * len, len, Math.tan(0.42) * len); f.cone.position.copy(p).lerp(at, 0.5); f.cone.lookAt(at); f.cone.rotateX(-Math.PI / 2); f.coneM.opacity = 0; }
  }
  function endShow() {
    if (!show) return;
    if (show.indoor) { restore(1); renderer.toneMappingExposure = show.exposure; if (floods) for (const f of floods.userData.mats) { f.l.intensity = 0; f.lensM.opacity = 0; f.coneM.opacity = 0; f.head.visible = false; } }
    if (bolt) { root.remove(bolt); bolt = null; } overlay.style.opacity = 0; show = null;
  }
  // the house lights and the shop fronts, at k of their own level
  function restore(k) { for (const s of saved) { if (s.o) s.o.intensity = s.i * k; else s.m.emissiveIntensity = s.e * k; } }
  const flash = (a) => { overlay.style.transition = 'none'; overlay.style.opacity = a; requestAnimationFrame(() => { overlay.style.transition = 'opacity .5s'; overlay.style.opacity = 0; }); };

  function update(dt, time) {
    // glow pieces ease toward their level and flicker like flame when on fire
    if (rig) for (const r of rig.mats) { const tg = r.target || 0, fl = level >= 2 && rig.fire.includes(r.m) ? 0.75 + 0.25 * Math.sin(time * 23 + r.m.id) * Math.sin(time * 7.1) : 1;
      r.m.opacity += ((tg * fl) - r.m.opacity) * Math.min(1, dt * 6); r.m.visible = r.m.opacity > 0.01;
      if (rig.fire.includes(r.m)) r.m.color.copy(FIRE).lerp(HOT, level >= 3 ? 0.7 : level >= 2 ? 0.35 + 0.2 * Math.sin(time * 11) : 0); }
    // on fire: embers rise off the burning goal; the net keeps sparkling
    if (rig && level >= 2) for (const e of rig.emit) { if (Math.random() < dt * (level >= 3 ? 40 : 22)) { const a = Math.random() * Math.PI * 2;
      const p = e.kind === 'net' ? e.c.clone().add(new THREE.Vector3(Math.cos(a) * e.r, 0, Math.sin(a) * e.r)) : e.c.clone().addScaledVector(cage.s, Math.cos(a) * e.r).add(new THREE.Vector3(0, Math.sin(a) * e.r, 0));
      spark(p, new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.9, (Math.random() - 0.5) * 0.3), FIRE.clone().lerp(HOT, Math.random()), 0.6 + Math.random() * 0.5); }
      if (e.kind === 'net' && Math.random() < dt * 30) { const a = Math.random() * Math.PI * 2, rr = e.r * (0.5 + Math.random() * 0.5), y = -Math.random() * 0.42;   // glints in the net itself
        spark(e.c.clone().add(new THREE.Vector3(Math.cos(a) * rr * (1 + y), y, Math.sin(a) * rr * (1 + y))), new THREE.Vector3(0, -0.15, 0), new THREE.Color(0xffffff), 0.35); } }
    if (rig && level >= 2 && rig.netAt && Math.random() < dt * 25) { const n = rig.netAt;   // sparkles across the net behind the targets
      spark(n.center.clone().addScaledVector(n.side, (Math.random() - 0.5) * 2 * n.hw).add(new THREE.Vector3(0, (Math.random() - 0.5) * 2 * n.hh, 0)), new THREE.Vector3(0, -0.2, 0), new THREE.Color(0xffffff).lerp(HOT, Math.random()), 0.4); }
    // the sparks themselves
    for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; life[i] -= dt; const j = i * 3;
      if (life[i] <= 0) { pos[j + 1] = -999; continue; }
      vel[j + 1] -= 3.2 * dt; vel[j] *= 1 - dt * 0.8; vel[j + 2] *= 1 - dt * 0.8;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      const k = life[i] / max[i]; col[j] *= 0.995; col[j + 1] *= 0.99 + 0.005 * k; col[j + 2] *= 0.98; }
    pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;

    // the ten-in-a-row show
    if (show) {
      show.t += dt; const t = show.t, once = (k, at) => { if (t >= at && !show.steps.has(k)) { show.steps.add(k); return true; } return false; };
      if (!show.indoor) {
        // three flickers of the bolt with the sky going white, then thunder; sparks fly off where it struck
        const on = (t > 0.0 && t < 0.09) || (t > 0.18 && t < 0.3) || (t > 0.42 && t < 0.5);
        if (bolt) { bolt.visible = on; bolt.userData.core.opacity = 1; bolt.userData.glow.opacity = 0.55; }
        if (once('f1', 0)) { flash(0.85); burstAt(show.strikeAt, 260, 6, HOT, 1.4, 0.8); }
        if (once('f2', 0.18)) flash(0.6);
        if (once('f3', 0.42)) { flash(0.75); burstAt(show.strikeAt, 160, 5, ICE, 1.2, 0.8); }
        if (once('th', 0.32)) play('thunder');
        hemi.userData.boost = on ? 3 : 0;
      } else {
        const fs = floods.userData.mats;
        if (t < 0.5) { const k = 1 - t / 0.5; restore(k * k * (Math.random() < 0.3 ? 0.2 : 1)); renderer.toneMappingExposure = show.exposure * (0.35 + 0.65 * k); }
        else if (t < show.dur - 1.2) { restore(0.03); renderer.toneMappingExposure = show.exposure * 0.35; }
        for (const [i, f] of fs.entries()) { if (once('fl' + i, f.on)) { play('clunk'); f.l.intensity = 0; f.ramp = 0; }
          if (f.ramp !== undefined) { f.ramp = Math.min(1, f.ramp + dt * 5); f.l.intensity = 520 * f.ramp; f.lensM.opacity = f.ramp; f.coneM.opacity = 0.07 * f.ramp; } }
        if (t > show.dur - 1.2) { const k = (t - (show.dur - 1.2)) / 1.2; restore(0.03 + 0.97 * k); renderer.toneMappingExposure = show.exposure * (0.35 + 0.65 * k);
          for (const f of fs) { f.l.intensity = 520 * (1 - k); f.lensM.opacity = 1 - k; f.coneM.opacity = 0.07 * (1 - k); } }
        if (once('sparks', 1.7)) burstAt(show.strikeAt.clone().setY(3), 200, 5, HOT, 1.2, 0.7);
      }
      if (t >= show.dur) endShow();
    } else hemi.userData.boost = 0;
  }

  return { venue, setCage, setLevel, hit, perfect, update, endShow, burstAt, get level() { return level; }, get busy() { return !!show; }, get dark() { return !!(show && show.indoor); }, debug() { return { show: show && { t: show.t, indoor: show.indoor, steps: [...show.steps] }, floods: floods && floods.userData.mats.map(f => [f.l.intensity, f.ramp, f.l.position.toArray().map(Math.round)]) }; } };
}
