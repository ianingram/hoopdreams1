/* ==== you, on foot: walk, jog and run round the ring, step up to a cage to play it
   The body is our player model; the moves are the Universal Animation Library's (Quaternius, CC0), retargeted onto
   its skeleton (moves.json). Walking, jogging and sprinting blend by speed, all three kept on one shared step so the
   feet never stutter as they cross over, and each played at the rate that matches how fast he is actually going. */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

const UP = new THREE.Vector3(0, 1, 0);
// how fast each gait goes (m/s) for this player; the clips' own speeds set their playback rates
const GAIT = { walk: 1.5, jog: 3.4, sprint: 6.0 };

export function makeAvatar(scene, gltf, moves, CAGES, ORDER, ringRoot, others = []) {
  const m = cloneSkinned(gltf.scene), bones = {};
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false;
      if (o.material && /jersey|shorts/i.test(o.material.name || '')) { o.material = o.material.clone(); o.material.map = null; o.material.color.set(0x1d2a52); o.material.needsUpdate = true; } }
    if (o.isBone) bones[o.name] = o; });
  const root = new THREE.Group(); root.add(m); scene.add(root);
  m.updateMatrixWorld(true); const top = bones.HeadTop_End.getWorldPosition(new THREE.Vector3()).y; m.scale.setScalar(1.88 / top);
  // the model faces +z; root.rotation.y is his heading
  const mixer = new THREE.AnimationMixer(m), clips = {};
  for (const j of moves.clips) { const c = THREE.AnimationClip.parse(j); c.userData = { speed: j.speed }; clips[j.name] = c; }
  /* the baked hips heights are measured from the bind pose, which stands the skeleton at the floor; the model's own clips
     carry the hips at standing height, so lift ours by the difference between the two idles */
  const ref = gltf.animations.find(a => a.name === 'Idle'), rt = ref && ref.tracks.find(x => x.name === 'Hips.position'), mt = clips.Idle && clips.Idle.tracks.find(x => x.name === 'Hips.position');
  if (rt && mt) { const dx = rt.values[0] - mt.values[0], dy = rt.values[1] - mt.values[1], dz = rt.values[2] - mt.values[2];
    for (const c of Object.values(clips)) for (const tr of c.tracks) if (tr.name === 'Hips.position') for (let i = 0; i < tr.values.length; i += 3) { tr.values[i] += dx; tr.values[i + 1] += dy; tr.values[i + 2] += dz; } }
  m.updateMatrixWorld(true); const hipH = bones.Hips.getWorldPosition(new THREE.Vector3()).y;
  const act = {}; for (const k of Object.keys(clips)) { act[k] = mixer.clipAction(clips[k]); act[k].play(); act[k].setEffectiveWeight(0); }
  act.Idle.setEffectiveWeight(1);
  const loco = ['Walk', 'Jog_Fwd', 'Sprint'].map(n => ({ a: act[n], v: n === 'Walk' ? GAIT.walk : n === 'Jog_Fwd' ? GAIT.jog : GAIT.sprint, clipV: clips[n].userData.speed * hipH, d: clips[n].duration }));
  for (const l of loco) l.a.timeScale = 0;          // their time is set by hand, on the shared step

  /* ---- what stands in the way: each cage's footprint as a box in its own frame (forward f, across s) */
  const boxes = [];
  ringRoot.updateMatrixWorld(true);
  for (const k of ORDER) { const c = CAGES[k], f = c.f, s = c.s; let f0 = 1e9, f1 = -1e9, s0 = 1e9, s1 = -1e9;
    ringRoot.traverse(o => { if (!o.isMesh || !o.name.startsWith(k + '__') || /__(player|racket|ball)$/.test(o.name)) return;
      const b = new THREE.Box3().setFromObject(o); if (b.max.y < 0.15) return;    // things on the floor (mats, plates) can be walked over
      for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) { const p = new THREE.Vector3(x, 0, z), u = p.dot(f), v = p.dot(s); f0 = Math.min(f0, u); f1 = Math.max(f1, u); s0 = Math.min(s0, v); s1 = Math.max(s1, v); } });
    if (f0 < f1) boxes.push({ k, f, s, f0, f1, s0, s1 }); }

  const st = { pos: new THREE.Vector3(0, 0, -1.5), yaw: 0, v: 0, vel: new THREE.Vector3(), phase: 0, air: 0, vy: 0, dance: 0, bounds: { r: 30 } };
  root.position.copy(st.pos);
  function setBounds(b) { st.bounds = b; }
  function place(p, yaw) { st.pos.copy(p); st.pos.y = 0; st.yaw = yaw; st.v = 0; st.vel.set(0, 0, 0); root.position.copy(st.pos); root.rotation.y = yaw; }
  function collide(p) {
    const R = 0.38;
    for (const b of boxes) { const u = p.dot(b.f), v = p.dot(b.s);
      if (u > b.f0 - R && u < b.f1 + R && v > b.s0 - R && v < b.s1 + R) {   // inside: out by the shortest way
        const d = [u - (b.f0 - R), (b.f1 + R) - u, v - (b.s0 - R), (b.s1 + R) - v], i = d.indexOf(Math.min(...d));
        if (i === 0) p.addScaledVector(b.f, -d[0]); else if (i === 1) p.addScaledVector(b.f, d[1]); else if (i === 2) p.addScaledVector(b.s, -d[2]); else p.addScaledVector(b.s, d[3]); } }
    for (const o of others) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), r = 0.75; if (d < r && d > 1e-4) { p.x = o.x + dx / d * r; p.z = o.z + dz / d * r; } }   // the players at the cages
    const bd = st.bounds;
    if (bd.r) { const h = Math.hypot(p.x, p.z); if (h > bd.r) p.multiplyScalar(bd.r / h); }
    if (bd.x) { p.x = THREE.MathUtils.clamp(p.x, -bd.x, bd.x); p.z = THREE.MathUtils.clamp(p.z, -bd.z, bd.z); }
  }
  // the cage he is standing at, if any: close to its spot and not behind it
  function nearCage() {
    let best = null, bd = 1.7;
    for (const k of ORDER) { const c = CAGES[k], sp = new THREE.Vector3(...c.start).addScaledVector(c.f, -2.4); sp.y = 0; const d = sp.distanceTo(st.pos); if (d < bd) { bd = d; best = k; } }
    return best;
  }

  /* move: input (x right, y forward, both -1..1) turned by the camera's heading; sprint held */
  function update(dt, input, camYaw, sprint, visible) {
    root.visible = visible; if (!visible) { mixer.update(0); return null; }
    const ix = input.x, iy = input.y, mag = Math.min(1, Math.hypot(ix, iy));
    // where he wants to go, in the world
    const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw)), right = new THREE.Vector3().crossVectors(fwd, UP);
    const want = fwd.multiplyScalar(iy).addScaledVector(right, ix); if (want.lengthSq() > 1e-6) want.normalize();
    const target = mag < 0.05 ? 0 : sprint ? GAIT.sprint : mag < 0.55 ? GAIT.walk * (0.6 + mag * 0.8) : GAIT.jog * (0.55 + mag * 0.45);
    st.v += (target - st.v) * Math.min(1, dt * (target > st.v ? 3.2 : 5));
    if (mag > 0.05) { const h = Math.atan2(want.x, want.z); let d = h - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); st.yaw += d * Math.min(1, dt * (st.v > 4 ? 6 : 9)); }
    st.vel.set(Math.sin(st.yaw), 0, Math.cos(st.yaw)).multiplyScalar(st.v);
    st.pos.addScaledVector(st.vel, dt); collide(st.pos);
    // a jump
    if (st.air > 0 || st.vy !== 0) { st.vy -= 9.81 * dt; st.pos.y += st.vy * dt; if (st.pos.y <= 0) { st.pos.y = 0; st.vy = 0; st.land = 0.35; } }
    root.position.copy(st.pos); root.rotation.y = st.yaw;
    // the gaits' weights: idle below a walk, walk to jog, jog to sprint
    const v = st.v, W = { idle: 0, walk: 0, jog: 0, sprint: 0 };
    if (v < 0.15) W.idle = 1; else if (v < GAIT.walk) { const k = v / GAIT.walk; W.idle = 1 - k; W.walk = k; }
    else if (v < GAIT.jog) { const k = (v - GAIT.walk) / (GAIT.jog - GAIT.walk); W.walk = 1 - k; W.jog = k; }
    else { const k = Math.min(1, (v - GAIT.jog) / (GAIT.sprint - GAIT.jog)); W.jog = 1 - k; W.sprint = k; }
    // one shared step: the cycle rate blended from each gait's own rate at this speed
    const ws = [W.walk, W.jog, W.sprint]; let rate = 0, wsum = 0;
    loco.forEach((l, i) => { const r = (v / Math.max(0.1, l.clipV)) / l.d; rate += r * ws[i]; wsum += ws[i]; });
    if (wsum > 0) st.phase = (st.phase + dt * rate / wsum) % 1;
    loco.forEach((l, i) => { l.a.time = st.phase * l.d; l.a.setEffectiveWeight(ws[i]); });
    const inAir = st.pos.y > 0.02, landing = (st.land || 0) > 0; if (landing) st.land -= dt;
    st.dance = Math.max(0, st.dance - dt); const dancing = st.dance > 0 && v < 0.2 && !inAir;
    act.Idle.setEffectiveWeight(dancing || inAir ? 0 : W.idle * (landing ? 0.3 : 1));
    act.Dance.setEffectiveWeight(dancing ? 1 : 0);
    act.Jump.setEffectiveWeight(inAir ? 1 : 0); act.Jump_Land.setEffectiveWeight(landing && !inAir ? 0.7 * W.idle + 0.3 : 0);
    if (inAir || landing) loco.forEach(l => l.a.setEffectiveWeight(l.a.getEffectiveWeight() * 0.4));
    mixer.update(dt);
    return nearCage();
  }
  function jump() { if (st.pos.y <= 0.001 && st.vy === 0) { st.vy = 4.2; st.pos.y = 0.001; act.Jump.reset().play(); } }
  function celebrate(sec = 3.5) { st.dance = sec; act.Dance.reset().play(); }
  return { root, update, place, jump, celebrate, setBounds, state: st, boxes, nearCage };
}
