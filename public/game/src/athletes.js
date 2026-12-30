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
  soccer: { tint: 0x2f9e4f, height: 1.82, back: 1.15, side: -0.6 },   // a run-up from behind and to the left, like a free kick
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
    // where his feet stand at rest, in his own frame (forward, up, right): the planted points every motion starts from
    const fl = n => { const d = bones[n].getWorldPosition(W()).sub(base); return [d.dot(a.F), d.y, d.dot(a.R)]; };
    a.feet0 = { Left: fl('LeftFoot'), Right: fl('RightFoot') };
    if (k === 'tennis') { a.racket = racket(); scene.add(a.racket); }
    if (k === 'soccer') a.ballAt = st.clone();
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

/* ---- the kinetic chain helpers
   Every throw and kick is built the same way: the feet are planted at points on the ground (they move only when the
   motion steps), the pelvis turns and shifts first, the trunk follows (the gap between them is the "separation"
   that stores the energy), then the shoulder, elbow and wrist. foot targets are given in the player's own frame
   from where he stood: f forward, u up, r to his right. */
// yaw and twist are positive turning to his right: the throwing side going back, the front shoulder to the target
const hips = (a, yaw, tilt = 0) => { turn(a.bones.Hips, a.U, -yaw); if (tilt) turn(a.bones.Hips, a.R, tilt); };
const spine = (a, tw, ln = 0, side = 0) => { turn(a.bones.Spine1, a.U, -tw); turn(a.bones.Spine, a.R, ln); if (side) turn(a.bones.Spine1, a.F, side); };
const ground = (a, side, f, u, r) => a.motion.feet[side].clone().add(v3(a, f, u, r));
const plant = (a, side, off, knee = [1, 0.15, 0], w = 1) => { const ft = ground(a, side, ...off), hip = a.bones[side + 'UpLeg'].getWorldPosition(W());
  leg(a, side, ft, hip.clone().add(v3(a, ...knee)), w); };
const flexWrist = (a, side, ang) => turn(a.bones[side + 'Hand'], a.R, ang);
const upd = a => a.model.updateMatrixWorld(true);
// the whole body moved: f forward, u up, r right of where he stood
const shift = (a, f, u, r = 0) => { a.root.position.copy(a.base).add(v3(a, f, u, r)); upd(a); };

export const MOTIONS = {
  /* the jump shot: the jump clip gives the legs (dip and rise); the ball goes from the shot pocket at the hip to the
     set point above the eyes, elbow under it, and leaves at the top of the jump. The wrist snaps through ("the goose
     neck"), the guide hand comes off to the side and stays up. Backspin is in the release. */
  basketball: {
    release: 0.66, done: 1.8,
    start(a) { a.jump.reset().play(); a.jump.time = 0.36; a.idle.crossFadeTo(a.jump, 0.12, false); },
    end(a) { a.jump.crossFadeTo(a.idle.reset().play(), 0.4, false); },
    pose(a, t) {
      const head = at(a, 'Head');
      const P = [[0, at(a, 'Spine2', 0.3, -0.12, 0.03)], [0.18, at(a, 'Spine', 0.32, 0.02, 0.12)], [0.46, head.clone().add(v3(a, 0.17, 0.12, 0.08))], [0.66, head.clone().add(v3(a, 0.3, 0.36, 0.06))]];
      let B = null; if (t < 0.66) { let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const k = ss(clamp((t - P[i][0]) / (P[i + 1][0] - P[i][0]), 0, 1)); B = P[i][1].clone().lerp(P[i + 1][1], k); }
      if (B) { holdTwo(a, B, 1, t > 0.46 ? (t - 0.46) / 0.2 : 0); return B; }
      const k = 1 - ss(clamp((t - 1.0) / 0.6, 0, 1));
      // follow-through: the arm reaching up and out toward the rim, the hand dropping over the wrist; guide hand up, off the ball
      arm(a, 'Right', head.clone().add(v3(a, 0.44, 0.44, 0.07)), head.clone().add(v3(a, 0.65, -0.35, 0.12)), k);
      arm(a, 'Left', head.clone().add(v3(a, 0.26, 0.28, -0.26)), head.clone().add(v3(a, 0, -0.6, -0.55)), k);
      upd(a); flexWrist(a, 'Right', 1.15 * ss(clamp((t - 0.66) / 0.1, 0, 1)) * k);
      return null;
    },
    ready(a) { const B = at(a, 'Spine2', 0.3, -0.12, 0.03); holdTwo(a, B, 1, 0); return B; },
  },
  /* the instep drive: two steps in from an angle, the standing foot planted beside the ball, the kicking leg cocked
     (heel to the seat), hips open then whipping round, the knee leading over the ball and the lower leg snapping
     through, toes down; the arms out for balance, the body leaning away; then the follow-through, landing on the
     kicking foot */
  soccer: {
    release: 0.62, done: 1.45,
    pose(a, t) {
      const w = 1 - ss(clamp((t - 1.05) / 0.4, 0, 1)), B = a.ballAt;              // ballAt: where the ball sits, set by the game
      const toBall = B ? B.clone().sub(a.base) : a.F.clone(), bf = toBall.dot(a.F), br = toBall.dot(a.R);
      // the run-up: the hips travel from the start to just behind and left of the ball
      const fwd = key([[0, 0], [0.22, bf * 0.35], [0.48, bf - 0.42], [0.62, bf - 0.3], [1.0, bf + 0.15], [1.45, bf + 0.2]], t);
      const rt = key([[0, 0], [0.48, br - 0.26], [0.62, br - 0.24], [1.45, br - 0.18]], t);
      const bob = key([[0, 0], [0.12, 0.03], [0.22, -0.02], [0.35, 0.04], [0.48, -0.08], [0.62, -0.11], [0.9, 0.0], [1.45, 0]], t);
      shift(a, fwd * w + (1 - w) * 0, bob, rt * w);
      hips(a, key([[0, 0], [0.48, 0.42], [0.58, 0.2], [0.68, -0.32], [1.0, -0.4], [1.45, 0]], t) * w);
      spine(a, key([[0, 0], [0.48, -0.15], [0.62, 0.05], [1.0, 0.15], [1.45, 0]], t) * w, key([[0, 0], [0.48, 0.12], [0.62, -0.1], [0.85, -0.18], [1.45, 0]], t) * w, key([[0, 0], [0.5, -0.12], [0.7, -0.2], [1.45, 0]], t) * w);
      upd(a);
      // the left foot: one step, then planted beside the ball and leaning on it
      const lf = key([[0, [0, 0, 0]], [0.12, [0, 0, 0]], [0.3, [bf * 0.5, 0.12, br * 0.4]], [0.46, [bf - 0.1, 0, br - 0.1]], [1.45, [bf - 0.1, 0, br - 0.1]]], t);
      plant(a, 'Left', lf, [1, 0.1, -0.1], w);
      // the right (kicking) foot: a step, the backswing, through the ball, the follow-through, down
      const ball = B ? B.clone().sub(a.motion.feet.Right) : a.F.clone(); const bF = ball.dot(a.F), bR = ball.dot(a.R);
      const rf = key([[0, [0, 0, 0]], [0.22, [bf * 0.35, 0.02, br * 0.2]], [0.3, [bf * 0.4, 0.12, br * 0.3]], [0.53, [bf - 0.95, 0.6, bR - 0.02]], [0.62, [bF - 0.05, 0.04, bR - 0.02]],
        [0.8, [bF + 0.55, 0.55, bR - 0.1]], [1.05, [bF + 0.45, 0, bR]], [1.45, [bF + 0.4, 0, bR + 0.05]]], t);
      plant(a, 'Right', rf, [1, 0.25, 0.08], w);
      upd(a);
      const ls = at(a, 'LeftArm'), rs = at(a, 'RightArm');
      arm(a, 'Left', ls.clone().add(v3(a, key([[0, 0.1], [0.62, 0.3], [1.45, 0.1]], t), key([[0, -0.4], [0.5, -0.05], [0.62, -0.1], [1.45, -0.4]], t), key([[0, -0.2], [0.5, -0.55], [1.45, -0.2]], t))), ls.clone().add(v3(a, 0, -0.4, -0.2)), w);
      arm(a, 'Right', rs.clone().add(v3(a, key([[0, 0.05], [0.5, 0.25], [0.7, -0.3], [1.45, 0.05]], t), -0.3, key([[0, 0.15], [0.62, 0.4], [1.45, 0.15]], t))), rs.clone().add(v3(a, 0, -0.4, 0.2)), 0.8 * w);
      return null;
    },
    ready() { return null; },
  },
  /* the quarterback's throw: ball up by the ear in both hands, side on; the front foot strides at the target; the hips
     open first, then the shoulders come round, the elbow leading at shoulder height; release in front of the head with
     the hand turning over (the spiral); the arm finishes across to the far hip and the back foot comes through */
  football: {
    release: 0.6, done: 1.4,
    pose(a, t) {
      const w = 1 - ss(clamp((t - 1.0) / 0.4, 0, 1));
      shift(a, key([[0, 0], [0.3, -0.06], [0.48, 0.18], [0.6, 0.3], [0.9, 0.42], [1.4, 0.42]], t) * w + 0.42 * (1 - w) * ss(clamp((t - 1.0) / 0.4, 0, 1)) * 0,
        key([[0, 0], [0.3, -0.05], [0.5, -0.07], [0.6, -0.03], [1.4, 0]], t));
      hips(a, key([[0, 0], [0.28, 0.7], [0.45, 0.6], [0.55, -0.1], [0.75, -0.45], [1.4, 0]], t) * w);
      spine(a, key([[0, 0], [0.28, 0.45], [0.48, 0.5], [0.6, -0.15], [0.85, -0.4], [1.4, 0]], t) * w, key([[0, 0], [0.3, -0.08], [0.5, -0.05], [0.62, 0.12], [0.9, 0.35], [1.4, 0]], t) * w);
      upd(a);
      plant(a, 'Left', key([[0, [0, 0, 0]], [0.3, [0, 0, 0]], [0.4, [0.3, 0.1, 0.02]], [0.5, [0.6, 0, 0.05]], [1.4, [0.6, 0, 0.05]]], t), [1, 0.1, -0.05], w);
      plant(a, 'Right', key([[0, [0, 0, 0]], [0.65, [0.02, 0.02, 0]], [0.9, [0.35, 0.08, 0.02]], [1.1, [0.4, 0, 0.05]], [1.4, [0.4, 0, 0.05]]], t), [1, 0.15, 0.1], w);
      upd(a);
      const head = at(a, 'Head'), sh = at(a, 'LeftArm');
      const wr = key([[0, [0.28, -0.42, 0.18]], [0.3, [-0.2, -0.06, 0.24]], [0.5, [-0.16, 0.0, 0.28]], [0.6, [0.34, 0.25, 0.16]], [0.9, [0.36, -0.72, -0.28]], [1.4, [0.28, -0.42, 0.18]]], t);
      const W1 = head.clone().add(v3(a, ...wr)); arm(a, 'Right', W1, W1.clone().add(v3(a, -0.25, -0.35, 0.5)), w);      // the elbow out at shoulder height
      const lw = t < 0.28 ? null : sh.clone().add(v3(a, key([[0.28, 0.45], [0.5, 0.55], [0.7, 0.1], [1.4, 0.3]], t), key([[0.28, 0.0], [0.5, 0.05], [0.8, -0.4], [1.4, -0.3]], t), key([[0.28, 0.05], [0.6, -0.15], [1.4, -0.1]], t)));
      if (lw) arm(a, 'Left', lw, sh.clone().add(v3(a, 0, -0.5, -0.4)), w);
      else { const B = handBall(a, 'Right', 0.06, 0.02); arm(a, 'Left', B.clone().add(v3(a, 0.02, -0.02, -0.08)), sh.clone().add(v3(a, 0, -0.5, -0.4)), 1); }
      upd(a);
      return t < 0.6 ? handBall(a, 'Right', 0.06, 0.02) : null;
    },
    ready(a) { const W1 = at(a, 'Head').add(v3(a, 0.28, -0.42, 0.18)); arm(a, 'Right', W1, W1.clone().add(v3(a, -0.2, -0.6, 0.45)), 1);
      const sh = at(a, 'LeftArm'); arm(a, 'Left', handBall(a, 'Right', 0.05, 0, -0.08).add(v3(a, 0, -0.03, -0.06)), sh.clone().add(v3(a, 0, -0.5, -0.4)), 0.9);
      upd(a); return handBall(a, 'Right', 0.06, 0.02); },
  },
  /* the serve: side on, the toss arm lifts straight up and lets go; the trophy position (knees bent, back arched,
     racket up, elbow at shoulder height); the racket drops down the back as the legs drive up; contact at full
     stretch above and in front, the forearm turning over; he lands inside on the front foot, the back leg kicking up */
  tennis: {
    release: 0.92, done: 1.65,
    pose(a, t) {
      const w = 1 - ss(clamp((t - 1.25) / 0.4, 0, 1));
      shift(a, key([[0, 0], [0.55, -0.04], [0.92, 0.15], [1.15, 0.38], [1.65, 0.38]], t) * w, key([[0, 0], [0.3, -0.03], [0.6, -0.16], [0.8, -0.05], [0.92, 0.1], [1.05, 0.04], [1.15, -0.06], [1.65, 0]], t));
      hips(a, key([[0, 0], [0.4, 0.45], [0.7, 0.4], [0.92, -0.05], [1.2, -0.3], [1.65, 0]], t) * w, key([[0, 0], [0.6, 0.12], [0.92, -0.05], [1.65, 0]], t) * w);
      spine(a, key([[0, 0], [0.55, 0.3], [0.75, 0.32], [0.92, -0.12], [1.25, -0.35], [1.65, 0]], t) * w, key([[0, 0], [0.6, -0.26], [0.8, -0.2], [0.92, 0.08], [1.25, 0.3], [1.65, 0]], t) * w);
      upd(a);
      plant(a, 'Left', key([[0, [0, 0, 0]], [0.9, [0.06, 0.0, 0]], [1.05, [0.25, 0.18, 0]], [1.15, [0.45, 0, 0.02]], [1.65, [0.45, 0, 0.02]]], t), [1, 0.1, -0.05], w);
      plant(a, 'Right', key([[0, [0, 0, 0]], [0.6, [0.05, 0, 0.0]], [0.9, [0.08, 0.06, -0.02]], [1.1, [0.05, 0.4, -0.05]], [1.35, [0.3, 0.05, 0.05]], [1.65, [0.3, 0, 0.05]]], t), [1, 0.1, 0.05], w);
      upd(a);
      const head = at(a, 'Head');
      const lw = key([[0, [0.3, -0.45, -0.12]], [0.4, [0.22, 0.5, -0.06]], [0.7, [0.25, 0.35, -0.12]], [0.95, [0.15, -0.5, -0.2]], [1.65, [0.3, -0.45, -0.12]]], t);
      const L1 = head.clone().add(v3(a, ...lw)); arm(a, 'Left', L1, L1.clone().add(v3(a, 0, -0.5, -0.4)), w);
      const rw = key([[0, [0.25, -0.5, 0.25]], [0.45, [-0.08, 0.05, 0.32]], [0.62, [-0.15, 0.12, 0.3]], [0.78, [-0.3, -0.12, 0.22]], [0.92, [0.3, 0.55, 0.12]], [1.2, [0.32, -0.72, -0.32]], [1.65, [0.25, -0.5, 0.25]]], t);
      const R1 = head.clone().add(v3(a, ...rw)); arm(a, 'Right', R1, R1.clone().add(v3(a, -0.35, -0.3, 0.45)), w);
      upd(a); flexWrist(a, 'Right', key([[0, 0], [0.78, -0.6], [0.92, 0.2], [1.1, 0.6], [1.65, 0]], t) * w);
      upd(a);
      if (t < 0.4) return handBall(a, 'Left', 0.04, 0.02);
      if (t < 0.92) { const from = head.clone().add(v3(a, 0.22, 0.5, -0.06)), top = head.clone().add(v3(a, 0.36, 1.05, 0.04)), hit = a.c.releaseV.clone();
        const k = (t - 0.4) / 0.52; return k < 0.6 ? from.lerp(top, ss(k / 0.6)) : top.lerp(hit, ss((k - 0.6) / 0.4)); }
      return null;
    },
    ready(a) { const head = at(a, 'Head'); const L1 = head.clone().add(v3(a, 0.3, -0.45, -0.12)); arm(a, 'Left', L1, L1.clone().add(v3(a, 0, -0.5, -0.4)), 1);
      const R1 = head.clone().add(v3(a, 0.25, -0.5, 0.25)); arm(a, 'Right', R1, R1.clone().add(v3(a, -0.3, -0.5, 0.4)), 1); upd(a); return handBall(a, 'Left', 0.04, 0.02); },
  },
  /* the pitch: hands together, the front knee lifts to the belt (the balance point), the hips lead down the mound in a
     long stride while the shoulders stay closed; the front foot lands, the hips fire open, then the shoulders, the arm
     cocked back with the ball high behind the head; release out in front; the arm finishes outside the front knee and
     the back leg comes over into the fielding stance */
  baseball: {
    release: 0.88, done: 1.65,
    pose(a, t) {
      const w = 1 - ss(clamp((t - 1.2) / 0.45, 0, 1));
      const stride = key([[0, 0], [0.35, -0.04], [0.6, 0.55], [0.76, 1.05], [0.9, 1.2], [1.2, 1.3], [1.65, 1.3]], t), drop = key([[0, 0], [0.35, 0.04], [0.6, -0.1], [0.78, -0.26], [0.95, -0.24], [1.2, -0.16], [1.65, -0.1]], t);
      shift(a, stride * w + 1.3 * (1 - w), drop);
      hips(a, key([[0, 0], [0.35, 1.05], [0.6, 0.95], [0.76, 0.6], [0.84, -0.05], [1.0, -0.45], [1.65, 0]], t) * w, key([[0, 0], [0.76, 0.05], [0.95, 0.25], [1.65, 0]], t) * w);
      spine(a, key([[0, 0], [0.35, 0.1], [0.76, 0.35], [0.82, 0.25], [0.88, -0.35], [1.1, -0.6], [1.65, 0]], t) * w, key([[0, 0], [0.35, -0.04], [0.76, -0.08], [0.88, 0.25], [1.15, 0.55], [1.65, 0.1]], t) * w);
      upd(a);
      // the front (left) leg: knee up to the belt, then reaching down the mound and landing; the back leg pushes, then comes over
      plant(a, 'Left', key([[0, [0, 0, 0]], [0.12, [0, 0, 0]], [0.35, [0.18, 0.5, 0.06]], [0.6, [0.75, 0.32, 0.02]], [0.76, [1.38, -0.18, -0.02]], [1.65, [1.38, -0.18, -0.02]]], t), [1, 0.3, -0.05], w);
      plant(a, 'Right', key([[0, [0, 0, 0]], [0.76, [0.08, -0.02, 0]], [0.95, [0.45, 0.06, 0.0]], [1.2, [1.05, 0.25, 0.12]], [1.4, [1.2, -0.12, 0.3]], [1.65, [1.2, -0.12, 0.3]]], t), [1, 0.15, 0.15], w);
      upd(a);
      const head = at(a, 'Head');
      const rw = key([[0, [0.3, -0.42, 0.02]], [0.35, [0.28, -0.3, 0.02]], [0.55, [-0.25, -0.65, 0.35]], [0.72, [-0.42, 0.12, 0.38]], [0.8, [-0.3, 0.22, 0.32]], [0.88, [0.45, 0.16, 0.2]], [1.15, [0.42, -1.0, -0.38]], [1.65, [0.3, -0.42, 0.02]]], t);
      const R1 = head.clone().add(v3(a, ...rw)); arm(a, 'Right', R1, R1.clone().add(v3(a, -0.3, -0.35, 0.5)), w);
      const lw = key([[0, [0.3, -0.42, -0.06]], [0.35, [0.28, -0.3, -0.04]], [0.6, [0.6, -0.15, -0.12]], [0.8, [0.45, -0.25, -0.3]], [1.0, [0.1, -0.55, -0.4]], [1.65, [0.3, -0.42, -0.06]]], t);
      const L1 = head.clone().add(v3(a, ...lw)); arm(a, 'Left', L1, L1.clone().add(v3(a, 0, -0.5, -0.45)), w);
      upd(a); flexWrist(a, 'Right', key([[0, 0], [0.8, -0.5], [0.88, 0.1], [1.0, 0.6], [1.65, 0]], t) * w); upd(a);
      return t < 0.88 ? handBall(a, 'Right', 0.05, 0.02) : null;
    },
    ready(a) { const head = at(a, 'Head'); const R1 = head.clone().add(v3(a, 0.3, -0.42, 0.02)); arm(a, 'Right', R1, R1.clone().add(v3(a, -0.3, -0.5, 0.5)), 1);
      const L1 = head.clone().add(v3(a, 0.3, -0.42, -0.06)); arm(a, 'Left', L1, L1.clone().add(v3(a, 0, -0.5, -0.45)), 1); upd(a); return handBall(a, 'Right', 0.05, 0.02); },
  },
};
/* basketball hands on the ball: the shooting hand behind and under it, the guide hand on its side */
function holdTwo(a, B, wgt, off = 0) {   // off: the guide hand easing away as the shot goes up
  const rw = B.clone().add(v3(a, -0.1, -0.07, 0.03)), lw = B.clone().add(v3(a, -0.03, -0.03 + off * 0.04, -0.15 - off * 0.05));
  arm(a, 'Right', rw, rw.clone().add(v3(a, 0.35, -0.7, 0.05)), wgt); arm(a, 'Left', lw, lw.clone().add(v3(a, -0.05, -0.5, -0.45)), wgt);
}

/* ==== one frame for a player: clips, then the motion or the ready pose; returns where the ball is (or null once it is away) */
/* The mixer only writes a bone when the clip's value for it changes, so a bone we bent last frame would stay bent and
   the bending would pile up frame on frame. So before each frame the bones go back to last frame's clip pose, the
   mixer moves on from there, and that clip pose is kept for the next frame. */
const BENT = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
export function stepAthlete(a, dt, holding) {
  if (a.clipPose) for (const [b, q, p] of a.clipPose) { b.quaternion.copy(q); b.position.copy(p); }
  a.mixer.update(dt);
  if (!a.clipPose) a.clipPose = BENT.filter(n => a.bones[n]).map(n => [a.bones[n], new THREE.Quaternion(), new THREE.Vector3()]);
  for (const [b, q, p] of a.clipPose) { q.copy(b.quaternion); p.copy(b.position); }
  a.model.updateMatrixWorld(true);
  const M = MOTIONS[a.key]; let ball = null;
  if (a.motion) {
    const m = a.motion;
    if (!m.feet) m.feet = { Left: a.base.clone().add(v3(a, ...a.feet0.Left)), Right: a.base.clone().add(v3(a, ...a.feet0.Right)) };
    m.t += dt; ball = M.pose(a, m.t);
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
