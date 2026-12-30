/* ==== retarget the Universal Animation Library (Quaternius, CC0) onto our player's skeleton
   Both rigs are posed in their T-pose (the library's A_TPose clip; our bind pose). For every frame, each source
   bone's world rotation is taken relative to its T-pose, turned into the target's frame (the two rigs may face
   different ways), and laid on the target bone's own T-pose. The hips' height follows, scaled to our player. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const MAP = { 'DEF-hips': 'Hips', 'DEF-spine.001': 'Spine', 'DEF-spine.002': 'Spine1', 'DEF-spine.003': 'Spine2', 'DEF-neck': 'Neck', 'DEF-head': 'Head' };
for (const [s, t] of [['L', 'Left'], ['R', 'Right']]) {
  Object.assign(MAP, { [`DEF-shoulder.${s}`]: t + 'Shoulder', [`DEF-upper_arm.${s}`]: t + 'Arm', [`DEF-forearm.${s}`]: t + 'ForeArm', [`DEF-hand.${s}`]: t + 'Hand',
    [`DEF-thigh.${s}`]: t + 'UpLeg', [`DEF-shin.${s}`]: t + 'Leg', [`DEF-foot.${s}`]: t + 'Foot', [`DEF-toe.${s}`]: t + 'ToeBase' });
  for (const [f, g] of [['f_index', 'Index'], ['f_middle', 'Middle'], ['f_ring', 'Ring'], ['f_pinky', 'Pinky'], ['thumb', 'Thumb']])
    for (const i of [1, 2, 3]) MAP[`DEF-${f}.0${i}.${s}`] = `${t}Hand${g}${i}`;
}
// three drops the dots from node names when it loads them (DEF-upper_arm.L becomes DEF-upper_armL)
const SAN = THREE.PropertyBinding.sanitizeNodeName; for (const k of Object.keys(MAP)) { const v = MAP[k]; delete MAP[k]; MAP[SAN(k)] = v; }
const SN = k => SAN(k);
const WANT = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Dance_Loop', 'Idle_Talking_Loop', 'Interact', 'Crouch_Idle_Loop'];

const load = url => new Promise((res, rej) => { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); l.load(url, res, undefined, rej); });
const bonesOf = root => { const m = {}; root.traverse(o => { if (o.isBone) m[o.name] = o; }); return m; };
function facing(B, hips, la, ra) {   // the way a rig faces: up × (left shoulder → right shoulder), flattened
  const r = B[ra].getWorldPosition(new THREE.Vector3()).sub(B[la].getWorldPosition(new THREE.Vector3())); r.y = 0; r.normalize();
  return new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), r).normalize();
}

window.bake = async function () {
  const [S, T] = await Promise.all([load('ual.glb'), load('player.glb')]);
  const sb = bonesOf(S.scene), tb = bonesOf(T.scene), log = [];
  S.scene.updateMatrixWorld(true); T.scene.updateMatrixWorld(true);
  // the source in its T-pose
  const sm = new THREE.AnimationMixer(S.scene), tpose = S.animations.find(a => a.name === 'A_TPose');
  sm.clipAction(tpose).play(); sm.setTime(0); S.scene.updateMatrixWorld(true);
  const sRef = {}, sRefPos = {}; for (const n in MAP) if (sb[n]) { sRef[n] = sb[n].getWorldQuaternion(new THREE.Quaternion()); sRefPos[n] = sb[n].getWorldPosition(new THREE.Vector3()); }
  // the target in its bind pose
  T.scene.traverse(o => { if (o.isSkinnedMesh) o.skeleton.pose(); }); T.scene.updateMatrixWorld(true);
  const sF0 = facing(sb, 'DEF-hips', SN('DEF-upper_arm.L'), SN('DEF-upper_arm.R')), tF0 = facing(tb, 'Hips', 'LeftArm', 'RightArm');
  const Y0 = new THREE.Quaternion().setFromUnitVectors(sF0, tF0);
  /* our player's bind pose is an A-pose (arms down) and the library's is a T-pose: bend each of our bones so it points
     the way the library's does, parents first, so both rigs start from the same pose */
  const inv0 = {}; for (const [s, t] of Object.entries(MAP)) inv0[t] = s;
  const CHILD = { Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head' };
  for (const sd of ['Left', 'Right']) Object.assign(CHILD, { [sd + 'Shoulder']: sd + 'Arm', [sd + 'Arm']: sd + 'ForeArm', [sd + 'ForeArm']: sd + 'Hand', [sd + 'Hand']: sd + 'HandMiddle1',
    [sd + 'UpLeg']: sd + 'Leg', [sd + 'Leg']: sd + 'Foot', [sd + 'Foot']: sd + 'ToeBase',
    ...Object.fromEntries(['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'].flatMap(g => [[sd + 'Hand' + g + '1', sd + 'Hand' + g + '2'], [sd + 'Hand' + g + '2', sd + 'Hand' + g + '3']])) });
  const chain = []; tb.Hips.traverse(o => { if (o.isBone && CHILD[o.name]) chain.push(o.name); });
  for (const n of chain) {
    const c = CHILD[n], s = inv0[n], sc = inv0[c]; if (!tb[c] || !sb[s] || !sb[sc]) continue;
    const dS = sRefPos[sc].clone().sub(sRefPos[s]).normalize().applyQuaternion(Y0);
    const dT = tb[c].getWorldPosition(new THREE.Vector3()).sub(tb[n].getWorldPosition(new THREE.Vector3())).normalize();
    const r = new THREE.Quaternion().setFromUnitVectors(dT, dS), w = tb[n].getWorldQuaternion(new THREE.Quaternion()).premultiply(r);
    tb[n].quaternion.copy(tb[n].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(w)); tb[n].updateMatrixWorld(true);
  }
  T.scene.updateMatrixWorld(true);
  const tRef = {}; for (const n of Object.values(MAP)) if (tb[n]) tRef[n] = tb[n].getWorldQuaternion(new THREE.Quaternion());
  const tRefLocal = {}; for (const n of Object.values(MAP)) if (tb[n]) tRefLocal[n] = tb[n].quaternion.clone();
  const sF = facing(sb, 'DEF-hips', SN('DEF-upper_arm.L'), SN('DEF-upper_arm.R')), tF = facing(tb, 'Hips', 'LeftArm', 'RightArm');
  const Y = new THREE.Quaternion().setFromUnitVectors(sF, tF), Yi = Y.clone().invert();
  const armS = sb[SN('DEF-forearm.L')].getWorldPosition(new THREE.Vector3()).sub(sb[SN('DEF-upper_arm.L')].getWorldPosition(new THREE.Vector3())).normalize();
  const armT = tb.LeftForeArm.getWorldPosition(new THREE.Vector3()).sub(tb.LeftArm.getWorldPosition(new THREE.Vector3())).normalize();
  // heights: hips over the feet, to scale the hips' bob and drop
  const sH = sRefPos['DEF-hips'].y - Math.min(sRefPos[SN('DEF-foot.L')].y, sRefPos[SN('DEF-foot.R')].y);
  const tHipsW = tb.Hips.getWorldPosition(new THREE.Vector3()), tH = tHipsW.y - Math.min(tb.LeftFoot.getWorldPosition(new THREE.Vector3()).y, tb.RightFoot.getWorldPosition(new THREE.Vector3()).y);
  log.push({ sF: sF.toArray(), tF: tF.toArray(), armS: armS.toArray().map(x => +x.toFixed(2)), armT: armT.toArray().map(x => +x.toFixed(2)), sH, tH });
  // the target's bones in parent-first order, mapped from the source
  const inv = {}; for (const [s, t] of Object.entries(MAP)) inv[t] = s;
  const order = []; tb.Hips.traverse(o => { if (o.isBone && inv[o.name] && sb[inv[o.name]]) order.push(o.name); });
  const hipsParent = tb.Hips.parent, hp = new THREE.Quaternion(); hipsParent.updateMatrixWorld(true); hipsParent.getWorldQuaternion(hp);
  const hipsPos0 = tb.Hips.position.clone(), hipsWorldScale = tb.Hips.parent.getWorldScale(new THREE.Vector3()).y;
  const out = [];
  for (const name of WANT) {
    const clip = S.animations.find(a => a.name === name); if (!clip) continue;
    sm.stopAllAction(); const act = sm.clipAction(clip); act.reset().play();
    const fps = 30, N = Math.max(2, Math.round(clip.duration * fps) + 1), times = [], q = {}, hipsY = [];
    let lastFoot = null, slide = 0, slideN = 0;
    for (const n of order) q[n] = [];
    for (let i = 0; i < N; i++) {
      const t = Math.min(clip.duration, i / fps); times.push(t); sm.setTime(t); S.scene.updateMatrixWorld(true);
      const world = {};
      for (const n of order) {
        const s = inv[n], d = sb[s].getWorldQuaternion(new THREE.Quaternion()).multiply(sRef[s].clone().invert());   // the source bone's turn from its T-pose
        const dT = Y.clone().multiply(d).multiply(Yi);                                                            // the same turn in the target's frame
        world[n] = dT.multiply(tRef[n]);
        const pw = tb[n].parent.name in world ? world[tb[n].parent.name] : (n === 'Hips' ? hp : tb[n].parent.getWorldQuaternion(new THREE.Quaternion()));
        const local = pw.clone().invert().multiply(world[n]); q[n].push(local.x, local.y, local.z, local.w);
      }
      const hy = sb['DEF-hips'].getWorldPosition(new THREE.Vector3()).y - sRefPos['DEF-hips'].y; hipsY.push(hy * tH / sH / hipsWorldScale);
      // how fast the planted foot slides back under the hips: the speed the clip walks at, in hip heights a second
      const hipsW = sb['DEF-hips'].getWorldPosition(new THREE.Vector3()), fl = sb[SN('DEF-foot.L')].getWorldPosition(new THREE.Vector3()), fr = sb[SN('DEF-foot.R')].getWorldPosition(new THREE.Vector3());
      const low = fl.y < fr.y ? 'L' : 'R', fp = (low === 'L' ? fl : fr).clone().sub(hipsW).dot(sF);
      if (lastFoot && lastFoot.side === low && i > 0) { slide += (lastFoot.p - fp) * fps; slideN++; } lastFoot = { side: low, p: fp };
    }
    // keep quaternion tracks continuous
    for (const n of order) { const a = q[n]; for (let i = 4; i < a.length; i += 4) if (a[i] * a[i - 4] + a[i + 1] * a[i - 3] + a[i + 2] * a[i - 2] + a[i + 3] * a[i - 1] < 0) for (let j = 0; j < 4; j++) a[i + j] = -a[i + j]; }
    const tracks = order.map(n => new THREE.QuaternionKeyframeTrack(n + '.quaternion', times, q[n]));
    const pv = []; for (const y of hipsY) pv.push(hipsPos0.x, hipsPos0.y + y, hipsPos0.z); tracks.push(new THREE.VectorKeyframeTrack('Hips.position', times, pv));
    const json = THREE.AnimationClip.toJSON(new THREE.AnimationClip(name.replace(/_Loop$/, ''), clip.duration, tracks)); json.speed = slideN ? +(slide / slideN / sH).toFixed(3) : 0; out.push(json);
  }
  window.BAKED = JSON.stringify({ source: 'Universal Animation Library (Quaternius), CC0 1.0', clips: out });
  return JSON.stringify(log);
};
