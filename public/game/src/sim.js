/* ==== the ball, worked out in one go when it leaves the hand
   A shot is simulated to the end at 480 steps a second the moment it is taken; the game then plays the path
   back in real time. That keeps every shot the same on a fast or slow computer, and lets the cages be tested
   without drawing anything. */
import * as THREE from 'three';

export const IN = 0.0254, G = 9.81;
const V3 = a => new THREE.Vector3(...a);

export function prepare(c) {      // each cage's frame: f from the lip toward the goal, s across it
  c.goalC = c.goal ? V3(c.goal) : c.targets.reduce((a, t) => a.add(V3(t.c)), new THREE.Vector3()).multiplyScalar(1 / c.targets.length);
  const lip = V3(c.lip), f = c.goalC.clone().sub(lip); f.y = 0; f.normalize();
  c.f = f; c.s = new THREE.Vector3(-f.z, 0, f.x); c.lipV = lip;
  c.releaseV = V3(c.release || c.start); c.startDepth = V3(c.start).sub(lip).dot(f);
  c.planeN = c.n ? V3(c.n).multiplyScalar(V3(c.n).dot(f) > 0 ? 1 : -1) : f.clone();
  return c;
}
const floorAt = (c, depth) => { const t = THREE.MathUtils.clamp(depth / c.cageDepth, 0, 1); return (c.floor[0] + (c.floor[1] - c.floor[0]) * t) * IN; };
const halfWidth = (c, depth) => { const t = THREE.MathUtils.clamp(depth / c.cageDepth, 0, 1); return (c.width[0] + (c.width[1] - c.width[0]) * t) * 0.3048 / 2 - c.ball.r; /* widths in feet */ };

/* early or late on the meter: a basketball comes up short or long; the flatter shots go low or high */
export function shotFor(c, from, aim, power, sweet) {
  const err = power - sweet, target = aim.clone();
  if (c.rim) return launchVelocity(c, from, target).multiplyScalar(1 + err * 0.16);
  target.y += err * 2.4; return launchVelocity(c, from, target);
}
export function launchVelocity(c, from, target) {     // speed for the cage's arc to land on the target
  const d = target.clone().sub(from), h = d.y; d.y = 0; const dist = d.length(); d.normalize();
  let th = THREE.MathUtils.degToRad(c.elev); while (dist * Math.tan(th) - h <= 0.05 && th < 1.4) th += 0.02;
  const v0 = dist / Math.cos(th) * Math.sqrt(G / (2 * (dist * Math.tan(th) - h)));
  return d.multiplyScalar(Math.cos(th) * v0).setY(Math.sin(th) * v0);
}

export function simulate(c, from, v0) {
  const p = from.clone(), v = v0.clone(), path = [], events = []; let t = 0, result = null, touched = false, netted = false, end = 'timeout';
  const h = 1 / 480, r = c.ball.r;
  const keep = () => path.push([t, p.x, p.y, p.z]);
  keep();
  for (let i = 0; i < 480 * 5; i++) {
    const prev = p.clone(); v.y -= G * h; p.addScaledVector(v, h); t += h;
    const rel = p.clone().sub(c.lipV), depth = rel.dot(c.f), side = rel.dot(c.s);
    if (c.rim) {                                     // basketball: rim, board, and the make
      const rc = V3(c.rim.c), dx = p.x - rc.x, dz = p.z - rc.z, radial = Math.hypot(dx, dz);
      const ring = new THREE.Vector3(dx, 0, dz).normalize().multiplyScalar(c.rim.r).add(rc), to = p.clone().sub(ring), dr = to.length();
      if (dr < r + 0.01) { const n = to.normalize(), vn = v.dot(n); if (vn < 0) { v.addScaledVector(n, -(1 + c.restitution) * vn); v.multiplyScalar(0.9); touched = true; events.push([t, 'clank']); } }
      if (prev.y > rc.y && p.y <= rc.y && radial < c.rim.r - r * 0.5 && !result) { result = { pts: touched ? 2 : 3, label: touched ? 'Bucket' : 'Swish' }; events.push([t, 'score', result]); }
      const bz = c.board.z;
      if (p.z + r > bz && prev.z + r <= bz && Math.abs(p.x) < c.board.x && p.y > c.board.y[0] && p.y < c.board.y[1]) { v.z = -Math.abs(v.z) * 0.6; p.z = bz - r; touched = true; events.push([t, 'thud']); }
    }
    for (const tg of c.targets) {                    // rings, holes, the strike zone
      if (tg.kind === 'rim') continue;
      const tc = V3(tg.c), a = prev.clone().sub(tc).dot(c.planeN), z = p.clone().sub(tc).dot(c.planeN);
      if (!(a < 0 && z >= 0)) continue;
      const at = prev.clone().lerp(p, a / (a - z)), off = at.clone().sub(tc);
      if (tg.kind === 'zone') { const sx = Math.abs(off.dot(c.s)), sy = Math.abs(off.y);
        if (sx < tg.w / 2 && sy < tg.h / 2 && !result) { const mid = sx < tg.w / 4 && sy < tg.h / 4; result = { pts: tg.pts + (mid ? 1 : 0), label: mid ? 'Right down the middle' : 'Strike', t: tg }; events.push([t, 'score', result]); }
        continue; }
      const d = off.length();
      if (d < tg.r - r * 0.5 && !result) { result = { pts: tg.pts, label: tg.pts === 3 ? 'Top target' : 'Target', t: tg }; events.push([t, 'score', result]); }
      else if (d < tg.r + r + 0.03 && !result) { v.addScaledVector(c.planeN, -1.5 * v.dot(c.planeN)); v.multiplyScalar(0.5); events.push([t, 'clank']); }
    }
    if (c.board && c.board.c && !result) {           // football: a solid board around the holes
      const bc = V3(c.board.c), a = prev.clone().sub(bc).dot(c.planeN), z = p.clone().sub(bc).dot(c.planeN);
      if (a < 0 && z >= 0) { const off = p.clone().sub(bc);
        if (Math.abs(off.dot(c.s)) < c.board.hu && Math.abs(off.y) < c.board.hv) { v.addScaledVector(c.planeN, -1.4 * v.dot(c.planeN)); v.multiplyScalar(0.45); events.push([t, 'thud']); } }
    }
    if (!c.rim) {                                    // the soft net behind the targets
      const behind = p.clone().sub(c.goalC).dot(c.planeN);
      if (behind > c.netGap) {                     // it sinks into the net, then drops
        p.addScaledVector(c.planeN, c.netGap - behind); const vn = v.dot(c.planeN); if (vn > 0) v.addScaledVector(c.planeN, -vn * 1.1);
        if (!netted) { netted = true; v.x *= 0.4; v.z *= 0.4; if (v.y > 0) v.y *= 0.3; events.push([t, 'net']); } }
    }
    if (depth > 0.05 && Math.abs(side) > halfWidth(c, depth) && v.dot(c.s) * side > 0) { v.addScaledVector(c.s, -1.6 * v.dot(c.s)); v.multiplyScalar(0.6); events.push([t, 'wall']); }
    const fy = depth > 0 && depth < c.cageDepth + 1.5 ? floorAt(c, depth) : 0;
    if (p.y - r < fy && v.y < 0) { if (t > 0.12) { p.y = fy + r; end = 'floor'; if (!netted) events.push([t, 'thud']); break; } p.y = fy + r; v.y = -v.y * 0.3; }
    if (depth < c.startDepth - 2) { end = 'out'; break; }
    if (i % 8 === 0) keep();
  }
  keep();
  return { path, events, result, end, at: p.clone(), t };
}
