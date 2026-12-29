/* ==== the players: one real human body ("The Basketball Player", ara3d: CC0 MakeHuman body, CMU motion capture),
   cloned for each cage. The clips give the idle and the jump; each sport's motion is steered through the skeleton
   on top of them: two-bone reaches for the arms and legs, a twist and lean of the spine. Every motion has a release
   moment; the game launches the ball from the hand at that instant. */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ss = k => k * k * (3 - 2 * k), lerp = (a, b, k) => a + (b - a) * k;
const W = () => new THREE.Vector3();
const TQ = { a: W(), b: W(), c: W(), d: W(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), q3: new THREE.Quaternion() };

/* turn a bone so its child points at a place (world), by weight */
function aim(bone, child, target, wgt = 1) {
  bone.updateWorldMatrix(true, false); child.updateWorldMatrix(true, false);
  const bp = bone.getWorldPosition(TQ.a), cp = child.getWorldPosition(TQ.b);
  TQ.c.copy(cp).sub(bp).normalize(); TQ.d.copy(target).sub(bp).normalize(); TQ.q.setFromUnitVectors(TQ.c, TQ.d);
  if (wgt < 1) TQ.q.slerp(TQ.q3.identity(), 1 - wgt);
  bone.getWorldQuaternion(TQ.q2); TQ.q2.premultiply(TQ.q); bone.parent.getWorldQuaternion(TQ.q3).invert(); bone.quaternion.copy(TQ.q3.multiply(TQ.q2));
}
/* a two-bone limb reaching for an end position, the middle joint bent toward a pole */
function reach(A, B, H, end, pole, wgt) {
  if (wgt < 0.01) return; A.updateWorldMatrix(true, true);
  const S = A.getWorldPosition(W()), E0 = B.getWorldPosition(W()), H0 = H.getWorldPosition(W()), a = S.distanceTo(E0), b = E0.distanceTo(H0);
  const d = end.clone().sub(S), L = clamp(d.length(), 0.05, a + b - 0.002); d.normalize();
  const ang = Math.acos(clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1));
  const p = pole.clone().sub(S); p.addScaledVector(d, -p.dot(d)); if (p.lengthSq() < 1e-6) p.set(0, -1, 0); p.normalize();
  const E = S.clone().addScaledVector(d, Math.cos(ang) * a).addScaledVector(p, Math.sin(ang) * a);
  aim(A, B, E, wgt); aim(B, H, S.clone().addScaledVector(d, L), wgt);
}
/* turn a bone about a world axis, by weight */
function turn(bone, axis, angle) { if (Math.abs(angle) < 1e-4) return; TQ.q.setFromAxisAngle(axis, angle); bone.getWorldQuaternion(TQ.q2); TQ.q2.premultiply(TQ.q);
  bone.parent.getWorldQuaternion(TQ.q3).invert(); bone.quaternion.copy(TQ.q3.multiply(TQ.q2)); }

/* ---- a tennis racket, held along the fingers */
function racket() {
  const g = new THREE.Group(), frame = new THREE.MeshStandardMaterial({ color: 0x20252e, roughness: 0.4, metalness: 0.3 });
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.8 })); grip.position.y = 0.06; g.add(grip);
  const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), frame); throat.position.y = 0.22; g.add(throat);
  const head = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.011, 8, 40), frame); head.scale.set(0.8, 1.05, 1); head.position.y = 0.43; g.add(head);
  const strings = new THREE.Mesh(new THREE.CircleGeometry(0.128, 32), new THREE.MeshStandardMaterial({ color: 0xdfe8c8, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  strings.scale.set(0.8, 1.05, 1); strings.position.y = 0.43; g.add(strings); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}

/* ---- where each sport's player stands relative to the model's spot, and his jersey */
const SET = {
  basketball: { tint: null, height: 1.96, back: 0.0 },
  soccer: { tint: 0x2f9e4f, height: 1.82, back: 0.55, side: -0.22 },
  football: { tint: 0xb8323a, height: 1.88, back: 0.0 },
  tennis: { tint: 0xf2f2ee, height: 1.84, back: 0.0 },
  baseball: { tint: 0xe0702a, height: 1.88, back: 0.0, lift: 0.25 },
};

export function makeAthletes(scene, gltf, CAGES, ORDER) {
  const list = {};
  for (const k of ORDER) {
    const c = CAGES[k], S = SET[k], m = cloneSkinned(gltf.scene), bones = {};
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        if (S.tint !== null && o.material && /jersey|shorts/i.test(o.material.name || '')) { o.material = o.material.clone(); o.material.map = null; o.material.color.set(S.tint); o.material.needsUpdate = true; } }
      if (o.isBone) bones[o.name] = o; });
    const root = new THREE.Group(); root.add(m); scene.add(root);
    const mixer = new THREE.AnimationMixer(m), clip = n => gltf.animations.find(a => a.name === n);
    const idle = mixer.clipAction(clip('Idle')); idle.play(); idle.time = Math.random() * 2.5;
    const jump = mixer.clipAction(clip('Jump')); jump.setLoop(THREE.LoopOnce); jump.clampWhenFinished = true;
    mixer.update(0); m.updateMatrixWorld(true);
    const top = bones.HeadTop_End.getWorldPosition(W()).y; m.scale.setScalar(S.height / top);
    // stand on the model's spot, facing the goal
    const st = new THREE.Vector3(...c.start); const base = new THREE.Vector3(st.x, S.lift || 0, st.z).addScaledVector(c.f, -(S.back || 0)).addScaledVector(c.s, S.side || 0);
    root.position.copy(base); root.rotation.y = Math.atan2(c.f.x, c.f.z); root.updateMatrixWorld(true);
    // the clips leave him turned a little: measure where his chest faces and turn him square to the goal
    const r = bones.RightArm.getWorldPosition(W()).sub(bones.LeftArm.getWorldPosition(W())); r.y = 0; r.normalize();
    const fwd = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), r).normalize();
    root.rotation.y += Math.atan2(new THREE.Vector3().crossVectors(fwd, c.f).y, fwd.dot(c.f)); root.updateMatrixWorld(true);
    const a = { key: k, c, root, model: m, bones, mixer, idle, jump, base, F: c.f.clone(), R: new THREE.Vector3().crossVectors(c.f, new THREE.Vector3(0, 1, 0)).normalize(), U: new THREE.Vector3(0, 1, 0),
      motion: null, t: 0, hold: 1 };
    if (k === 'tennis') { a.racket = racket(); scene.add(a.racket); }
    list[k] = a;
  }
  return list;
}

/* ==== the motions: each a function of time that poses the body after the clips, and says where the ball is */
const v3 = (a, f, u, r) => a.F.clone().multiplyScalar(f).addScaledVector(a.U, u).addScaledVector(a.R, r);
const at = (a, bone, f = 0, u = 0, r = 0) => a.bones[bone].getWorldPosition(W()).add(v3(a, f, u, r));
const arm = (a, side, wrist, pole, wgt) => reach(a.bones[side + 'Arm'], a.bones[side + 'ForeArm'], a.bones[side + 'Hand'], wrist, pole, wgt);
const leg = (a, side, foot, pole, wgt) => reach(a.bones[side + 'UpLeg'], a.bones[side + 'Leg'], a.bones[side + 'Foot'], foot, pole, wgt);
const twist = (a, ang) => turn(a.bones.Spine1, a.U, ang);
const lean = (a, ang) => turn(a.bones.Spine, a.R, ang);
const handBall = (a, side, f = 0.07, u = -0.02, r = 0) => at(a, side + 'HandMiddle1', f, u, side === 'Right' ? r : -r);
/* piecewise keys: [t, value]; value lerped (numbers or [f,u,r] offsets) with smoothstep */
function key(keys, t) { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [t0, A] = keys[i], [t1, B] = keys[Math.min(i + 1, keys.length - 1)];
  const k = t1 > t0 ? ss(clamp((t - t0) / (t1 - t0), 0, 1)) : 1; return Array.isArray(A) ? A.map((x, j) => lerp(x, B[j], k)) : lerp(A, B, k); }

export const MOTIONS = {
  /* the jump shot: the jump clip moves the legs; the ball goes chest → forehead → release above it; right hand behind and
     under the ball, left hand on its side; then the follow-through, wrist down */
  basketball: {
    release: 0.62, done: 1.75,
    start(a) { a.jump.reset().play(); a.jump.time = 0.36; a.idle.crossFadeTo(a.jump, 0.12, false); },
    end(a) { a.jump.crossFadeTo(a.idle.reset().play(), 0.4, false); },
    pose(a, t) {
      const head = at(a, 'Head'), chest = at(a, 'Spine2', 0.3, -0.12, 0.03);
      const P = [[0, chest], [0.2, at(a, 'Spine2', 0.34, -0.2, 0.02)], [0.5, head.clone().add(v3(a, 0.15, 0.1, 0.06))], [0.62, head.clone().add(v3(a, 0.32, 0.32, 0.05))]];
      let B = null; if (t < 0.62) { let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const k = ss(clamp((t - P[i][0]) / (P[i + 1][0] - P[i][0]), 0, 1)); B = P[i][1].clone().lerp(P[i + 1][1], k); }
      if (B) { holdTwo(a, B, 1); return B; }
      const k = 1 - ss(clamp((t - 0.9) / 0.6, 0, 1));
      arm(a, 'Right', head.clone().add(v3(a, 0.42, 0.42, 0.06)), head.clone().add(v3(a, 0.6, -0.4, 0.1)), k);
      arm(a, 'Left', head.clone().add(v3(a, 0.22, 0.2, -0.2)), head.clone().add(v3(a, 0, -0.6, -0.5)), k);
      return null;
    },
    ready(a) { const B = at(a, 'Spine2', 0.3, -0.12, 0.03); holdTwo(a, B, 1); return B; },
  },
  /* the kick: plant beside the ball, the kicking leg swings back then through the ball, arms out for balance */
  soccer: {
    release: 0.5, done: 1.3,
    pose(a, t) {
      const step = key([[0, 0], [0.45, 0.42], [1.3, 0.42]], t); a.root.position.copy(a.base).addScaledVector(a.F, step);
      a.model.updateMatrixWorld(true);
      const hip = at(a, 'RightUpLeg'), w = 1 - ss(clamp((t - 0.85) / 0.4, 0, 1));
      const foot = key([[0, [0.05, -0.86, 0.05]], [0.28, [-0.5, -0.55, 0.06]], [0.5, [0.32, -0.8, 0.08]], [0.75, [0.62, -0.42, 0.02]], [1.3, [0.05, -0.86, 0.05]]], t);
      leg(a, 'Right', hip.clone().add(v3(a, ...foot)), hip.clone().add(v3(a, 1, -0.3, 0.05)), w);
      lean(a, key([[0, 0], [0.28, 0.12], [0.5, -0.05], [0.8, -0.12], [1.3, 0]], t) * w);
      const ls = at(a, 'LeftArm'), rs = at(a, 'RightArm');
      arm(a, 'Left', ls.clone().add(v3(a, 0.15, -0.1, -0.5)), ls.clone().add(v3(a, 0, -0.4, -0.2)), 0.8 * w);
      arm(a, 'Right', rs.clone().add(v3(a, key([[0, 0.05], [0.28, 0.25], [0.5, -0.25], [1.3, 0.05]], t), -0.25, 0.35)), rs.clone().add(v3(a, 0, -0.4, 0.2)), 0.7 * w);
      return null;
    },
    ready() { return null; },
  },
  /* the overhand throw: ball back past the ear, step and turn, arm comes through high, follow across the body */
  football: {
    release: 0.56, done: 1.35,
    pose(a, t) {
      const w = 1 - ss(clamp((t - 0.95) / 0.4, 0, 1));
      twist(a, key([[0, 0], [0.36, 0.7], [0.56, -0.15], [0.9, -0.45], [1.35, 0]], t) * w);
      lean(a, key([[0, 0], [0.36, -0.1], [0.56, 0.12], [0.9, 0.3], [1.35, 0]], t) * w);
      a.model.updateMatrixWorld(true);
      const head = at(a, 'Head'), sh = at(a, 'LeftArm');
      const wr = key([[0, [0.28, -0.42, 0.18]], [0.36, [-0.28, 0.12, 0.32]], [0.56, [0.32, 0.28, 0.16]], [0.9, [0.38, -0.7, -0.25]], [1.35, [0.28, -0.42, 0.18]]], t);
      const W1 = head.clone().add(v3(a, ...wr)); arm(a, 'Right', W1, W1.clone().add(v3(a, -0.2, -0.6, 0.45)), w);
      arm(a, 'Left', sh.clone().add(v3(a, key([[0, 0.3], [0.36, 0.5], [0.56, 0.25], [0.9, 0.05], [1.35, 0.3]], t), key([[0, -0.3], [0.36, 0.1], [0.9, -0.35], [1.35, -0.3]], t), -0.1)), sh.clone().add(v3(a, 0, -0.5, -0.4)), w);
      a.model.updateMatrixWorld(true);
      return t < 0.56 ? handBall(a, 'Right', 0.06, 0.02) : null;
    },
    ready(a) { const W1 = at(a, 'Head').add(v3(a, 0.28, -0.42, 0.18)); arm(a, 'Right', W1, W1.clone().add(v3(a, -0.2, -0.6, 0.45)), 1);
      const sh = at(a, 'LeftArm'); arm(a, 'Left', handBall(a, 'Right', 0.05, 0, -0.08).add(v3(a, 0, -0.03, -0.06)), sh.clone().add(v3(a, 0, -0.5, -0.4)), 0.9);
      a.model.updateMatrixWorld(true); return handBall(a, 'Right', 0.06, 0.02); },
  },
  /* the serve: the left hand tosses the ball up, the racket drops behind the back, then reaches up and through it */
  tennis: {
    release: 0.92, done: 1.6,
    pose(a, t) {
      const w = 1 - ss(clamp((t - 1.2) / 0.4, 0, 1));
      lean(a, key([[0, 0], [0.55, -0.22], [0.92, 0.12], [1.25, 0.25], [1.6, 0]], t) * w);
      twist(a, key([[0, 0], [0.55, 0.5], [0.92, -0.1], [1.25, -0.35], [1.6, 0]], t) * w);
      a.model.updateMatrixWorld(true);
      const head = at(a, 'Head');
      const lw = key([[0, [0.3, -0.45, -0.12]], [0.45, [0.2, 0.42, -0.08]], [0.7, [0.15, 0.25, -0.1]], [1.0, [0.2, -0.55, -0.15]], [1.6, [0.3, -0.45, -0.12]]], t);
      const L1 = head.clone().add(v3(a, ...lw)); arm(a, 'Left', L1, L1.clone().add(v3(a, 0, -0.5, -0.4)), w);
      const rw = key([[0, [0.25, -0.5, 0.25]], [0.55, [-0.28, -0.05, 0.28]], [0.92, [0.3, 0.5, 0.12]], [1.25, [0.3, -0.7, -0.3]], [1.6, [0.25, -0.5, 0.25]]], t);
      const R1 = head.clone().add(v3(a, ...rw)); arm(a, 'Right', R1, R1.clone().add(v3(a, -0.3, -0.5, 0.4)), w);
      a.model.updateMatrixWorld(true);
      if (t < 0.4) return handBall(a, 'Left', 0.04, 0.02);
      if (t < 0.92) { const from = head.clone().add(v3(a, 0.2, 0.42, -0.08)), top = head.clone().add(v3(a, 0.38, 1.0, 0.02)), hit = a.c.releaseV.clone();
        const k = (t - 0.4) / 0.52; return k < 0.6 ? from.lerp(top, ss(k / 0.6)) : top.lerp(hit, ss((k - 0.6) / 0.4)); }
      return null;
    },
    ready(a) { const head = at(a, 'Head'); const L1 = head.clone().add(v3(a, 0.3, -0.45, -0.12)); arm(a, 'Left', L1, L1.clone().add(v3(a, 0, -0.5, -0.4)), 1);
      const R1 = head.clone().add(v3(a, 0.25, -0.5, 0.25)); arm(a, 'Right', R1, R1.clone().add(v3(a, -0.3, -0.5, 0.4)), 1); a.model.updateMatrixWorld(true); return handBall(a, 'Left', 0.04, 0.02); },
  },
  /* the pitch: hands together, the front knee lifts, a long stride, the arm comes over the top, the body follows through */
  baseball: {
    release: 0.86, done: 1.6,
    pose(a, t) {
      const w = 1 - ss(clamp((t - 1.15) / 0.45, 0, 1));
      const stride = key([[0, 0], [0.4, 0], [0.75, 0.55], [1.6, 0.55]], t), drop = key([[0, 0], [0.4, 0.02], [0.8, -0.14], [1.1, -0.08], [1.6, 0]], t);
      a.root.position.copy(a.base).addScaledVector(a.F, stride).add(new THREE.Vector3(0, drop, 0));
      twist(a, key([[0, 0], [0.4, 0.9], [0.7, 0.6], [0.86, -0.3], [1.15, -0.6], [1.6, 0]], t) * w);
      lean(a, key([[0, 0], [0.4, -0.05], [0.86, 0.2], [1.15, 0.55], [1.6, 0]], t) * w);
      a.model.updateMatrixWorld(true);
      const hipL = at(a, 'LeftUpLeg');
      const lf = key([[0, [0.02, -0.9, -0.02]], [0.4, [0.3, -0.42, -0.02]], [0.72, [0.62, -0.78, 0.0]], [1.6, [0.4, -0.82, 0.0]]], t);
      leg(a, 'Left', hipL.clone().add(v3(a, ...lf)), hipL.clone().add(v3(a, 1, 0.1, -0.1)), w);
      a.model.updateMatrixWorld(true);
      const head = at(a, 'Head'), chest = at(a, 'Spine2', 0.32, -0.15, 0);
      const rw = key([[0, [0.3, -0.42, 0.02]], [0.4, [0.3, -0.42, 0.02]], [0.68, [-0.55, 0.05, 0.38]], [0.86, [0.35, 0.22, 0.18]], [1.15, [0.4, -0.95, -0.35]], [1.6, [0.3, -0.42, 0.02]]], t);
      const R1 = head.clone().add(v3(a, ...rw)); arm(a, 'Right', R1, R1.clone().add(v3(a, -0.3, -0.5, 0.5)), w);
      const lw = key([[0, [0.3, -0.42, -0.06]], [0.4, [0.3, -0.42, -0.06]], [0.7, [0.55, -0.1, -0.15]], [1.0, [0.2, -0.55, -0.35]], [1.6, [0.3, -0.42, -0.06]]], t);
      const L1 = head.clone().add(v3(a, ...lw)); arm(a, 'Left', L1, L1.clone().add(v3(a, 0, -0.5, -0.45)), w);
      a.model.updateMatrixWorld(true);
      return t < 0.86 ? handBall(a, 'Right', 0.05, 0.02) : null;
    },
    ready(a) { const head = at(a, 'Head'); const R1 = head.clone().add(v3(a, 0.3, -0.42, 0.02)); arm(a, 'Right', R1, R1.clone().add(v3(a, -0.3, -0.5, 0.5)), 1);
      const L1 = head.clone().add(v3(a, 0.3, -0.42, -0.06)); arm(a, 'Left', L1, L1.clone().add(v3(a, 0, -0.5, -0.45)), 1); a.model.updateMatrixWorld(true); return handBall(a, 'Right', 0.05, 0.02); },
  },
};
/* basketball hands on the ball: the shooting hand behind and under it, the guide hand on its side */
function holdTwo(a, B, wgt) {
  const rw = B.clone().add(v3(a, -0.1, -0.07, 0.03)), lw = B.clone().add(v3(a, -0.03, -0.03, -0.15));
  arm(a, 'Right', rw, rw.clone().add(v3(a, 0.35, -0.7, 0.05)), wgt); arm(a, 'Left', lw, lw.clone().add(v3(a, -0.05, -0.5, -0.45)), wgt);
}

/* ==== one frame for a player: clips, then the motion or the ready pose; returns where the ball is (or null once it is away) */
export function stepAthlete(a, dt, holding) {
  a.mixer.update(dt); a.model.updateMatrixWorld(true);
  const M = MOTIONS[a.key]; let ball = null;
  if (a.motion) {
    const m = a.motion; m.t += dt; ball = M.pose(a, m.t);
    if (!m.out && m.t >= M.release) { m.out = true; m.onRelease && m.onRelease(a.releasePoint || ball); }
    if (ball) a.releasePoint = ball.clone();
    if (m.t >= M.done) { a.motion = null; a.root.position.copy(a.base); M.end && M.end(a); }
  } else if (holding) { ball = M.ready(a); }
  if (a.racket) { const h = a.bones.RightHand.getWorldPosition(W()), f = a.bones.RightHandMiddle1.getWorldPosition(W()).sub(h).normalize();
    a.racket.position.copy(h).addScaledVector(f, -0.02); a.racket.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), f);
    const across = a.bones.RightHandIndex1.getWorldPosition(W()).sub(a.bones.RightHandPinky1.getWorldPosition(W())).normalize();
    const side = new THREE.Vector3(1, 0, 0).applyQuaternion(a.racket.quaternion); const ang = Math.atan2(new THREE.Vector3().crossVectors(side, across).dot(f), side.dot(across));
    a.racket.rotateY(ang); }
  return ball;
}
export function startMotion(a, onRelease) { const M = MOTIONS[a.key]; a.motion = { t: 0, out: false, onRelease }; a.releasePoint = null; M.start && M.start(a); }
export const RELEASE = Object.fromEntries(Object.entries(MOTIONS).map(([k, m]) => [k, m.release]));
