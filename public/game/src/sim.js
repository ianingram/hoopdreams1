/* ==== the ball, worked out in one go when it leaves the hand
   A shot is simulated to the end at 480 steps a second the moment it is taken; the game then plays the path
   back in real time. That keeps every shot the same on a fast or slow computer, and lets the cages be tested
   without drawing anything.

   The flight is real: gravity, air drag (each ball its own mass, size and drag), and the Magnus force of its spin.
   A basketball leaves with backspin, a soccer ball curls, a football spirals (spin along its path, so no swerve),
   a serve carries topspin and dips, a fastball's backspin holds it up. When the ball meets the rim, board, wall or
   ring, friction at the contact trades speed for spin and back, so backspin softens a basketball off the rim. */
import * as THREE from 'three';

export const IN = 0.0254, G = 9.81, RHO = 1.2;
const V3 = a => new THREE.Vector3(...a), UP = new THREE.Vector3(0, 1, 0);

export function prepare(c) {      // each cage's frame: f from the lip toward the goal, s across it
  c.goalC = c.goal ? V3(c.goal) : c.targets.reduce((a, t) => a.add(V3(t.c)), new THREE.Vector3()).multiplyScalar(1 / c.targets.length);
  const lip = V3(c.lip), f = c.goalC.clone().sub(lip); f.y = 0; f.normalize();
  c.f = f; c.s = new THREE.Vector3(-f.z, 0, f.x); c.lipV = lip;
  c.releaseV = V3(c.release || c.start); c.startDepth = V3(c.start).sub(lip).dot(f);
  c.planeN = c.n ? V3(c.n).multiplyScalar(V3(c.n).dot(f) > 0 ? 1 : -1) : f.clone();
  const b = c.ball, A = Math.PI * b.r * b.r; b.kd = 0.5 * RHO * b.cd * A / b.m; b.km = 0.5 * RHO * A / b.m;   // drag and lift, per unit mass
  return c;
}
const floorAt = (c, depth) => { const t = THREE.MathUtils.clamp(depth / c.cageDepth, 0, 1); return (c.floor[0] + (c.floor[1] - c.floor[0]) * t) * IN; };
const halfWidth = (c, depth) => { const t = THREE.MathUtils.clamp(depth / c.cageDepth, 0, 1); return (c.width[0] + (c.width[1] - c.width[0]) * t) * 0.3048 / 2 - c.ball.r; /* widths in feet */ };

/* ---- the spin a ball leaves with, as a world vector (rad/s), from its kind and the way it is going */
export function spinFor(c, v, scale = 1) {
  const sp = c.ball.spin; if (!sp) return new THREE.Vector3();
  const d = v.clone(); d.y = 0; d.normalize(); const right = d.clone().cross(UP).normalize(), w = sp.w * scale;
  if (sp.kind === 'back') return right.multiplyScalar(w);           // backspin: the top of the ball turns back toward you; lift
  if (sp.kind === 'top') return right.multiplyScalar(-w);           // topspin: the top turns forward; it dips
  if (sp.kind === 'curl') return UP.clone().multiplyScalar(w);      // sidespin about the vertical: a right foot's curl bends it left
  if (sp.kind === 'spiral') return v.clone().normalize().multiplyScalar(w);   // spin along the path: steady, no swerve
  return new THREE.Vector3();
}
/* ---- the forces in flight, per unit mass */
const _a = new THREE.Vector3(), _m = new THREE.Vector3();
function accel(c, v, w) {
  const b = c.ball, s = v.length(); _a.set(0, -G, 0);
  if (s > 1e-6) {
    _a.addScaledVector(v, -b.kd * s);                                 // drag, against the motion, as speed squared
    _m.crossVectors(w, v); const wp = _m.length() / s;                // the part of the spin across the path
    if (wp > 1e-3) { const S = b.r * wp / s, cl = 1 / (2.022 + 0.981 / S); _a.addScaledVector(_m.normalize(), b.km * cl * s * s); }
  }
  return _a;
}
/* ---- a bounce with friction: the normal part is restituted, the contact point's slip is cut by friction (up to rolling),
   and the friction's torque changes the spin */
function contact(v, w, n, e, mu, r) {
  const vn = v.dot(n); if (vn >= 0) return false;
  v.addScaledVector(n, -(1 + e) * vn);
  const vt = v.clone().addScaledVector(n, -v.dot(n)), vc = vt.add(w.clone().cross(n.clone().multiplyScalar(-r))), slip = vc.length();
  if (slip > 1e-6) { const ch = vc.multiplyScalar(1 / slip), j = Math.min(mu * (1 + e) * -vn, slip * 2 / 7);
    v.addScaledVector(ch, -j); w.addScaledVector(n.clone().cross(ch), (5 * j) / (2 * r)); }
  return true;
}

/* ---- free flight only, to aim: where the ball crosses the target's plane (or, for a rim, comes down through its height) */
function fly(c, from, v0, w, cross) {
  const p = from.clone(), v = v0.clone(), h = 1 / 480; let prev = p.clone();
  for (let i = 0; i < 480 * 3; i++) {
    prev.copy(p); v.addScaledVector(accel(c, v, w), h); p.addScaledVector(v, h);
    const hit = cross(prev, p, v); if (hit) return hit;
    if (p.y < -1) break;
  }
  return null;
}
/* aim a shot so it arrives at the target. A basketball keeps its arc (the release angle) and finds its speed; the flat
   sports keep their speed and find their angle. A few corrections, each from a real flight with drag and spin. */
export function aimShot(c, from, target) {
  const d = target.clone().sub(from), dist = Math.hypot(d.x, d.z); let phi = Math.atan2(d.x, d.z);
  const dirOf = (ph, th, V) => new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.sin(th), Math.cos(ph) * Math.cos(th)).multiplyScalar(V);
  const sideOf = ph => new THREE.Vector3(Math.cos(ph), 0, -Math.sin(ph));
  if (c.rim) {
    const th = THREE.MathUtils.degToRad(c.elev), h = d.y;
    let V = dist / Math.cos(th) * Math.sqrt(G / (2 * Math.max(0.05, dist * Math.tan(th) - h)));
    for (let it = 0; it < 12; it++) {
      const v0 = dirOf(phi, th, V), w = spinFor(c, v0);
      const p = fly(c, from, v0, w, (a, b, v) => (v.y < 0 && a.y >= target.y && b.y < target.y ? a.clone().lerp(b, (a.y - target.y) / (a.y - b.y)) : null));
      if (!p) { V *= 1.05; continue; }
      const e = p.sub(target), fwd = new THREE.Vector3(Math.sin(phi), 0, Math.cos(phi)), along = e.dot(fwd), lat = e.dot(sideOf(phi));
      if (Math.abs(along) < 0.002 && Math.abs(lat) < 0.002) break;
      V *= 1 - along / (2 * dist); phi -= lat / dist;
    }
    const v0 = dirOf(phi, th, V); return { v0, w: spinFor(c, v0) };
  }
  const V = c.ball.speed, n = c.planeN, y = d.y;
  // the low arc that gets there without air, to start from
  const disc = V ** 4 - G * (G * dist * dist + 2 * y * V * V); let th = Math.atan2(V * V - Math.sqrt(Math.max(0, disc)), G * dist);
  for (let it = 0; it < 12; it++) {
    const v0 = dirOf(phi, th, V), w = spinFor(c, v0);
    const p = fly(c, from, v0, w, (a, b) => { const za = a.clone().sub(target).dot(n), zb = b.clone().sub(target).dot(n); return za < 0 && zb >= 0 ? a.clone().lerp(b, za / (za - zb)) : null; });
    if (!p) { th += 0.03; continue; }
    const e = p.sub(target), dv = e.y, du = e.dot(sideOf(phi));
    if (Math.abs(dv) < 0.002 && Math.abs(du) < 0.002) break;
    th -= dv / dist * 0.9; phi -= du / dist * 0.9;
  }
  const v0 = dirOf(phi, th, V); return { v0, w: spinFor(c, v0) };
}

/* early or late on the meter: a basketball comes up short or long; the flatter shots go low or high */
export function shotFor(c, from, aim, power, sweet) {
  const err = power - sweet, target = aim.clone();
  if (c.rim) { const s = aimShot(c, from, target); s.v0.multiplyScalar(1 + err * 0.28); s.w = spinFor(c, s.v0, 1 - Math.abs(err) * 1.5); return s; }
  target.y += err * 2.4; const s = aimShot(c, from, target); s.w = spinFor(c, s.v0, 1 - Math.min(0.6, Math.abs(err) * 1.2)); return s;
}
// kept for the old callers: the launch velocity alone
export function launchVelocity(c, from, target) { return aimShot(c, from, target).v0; }

export function simulate(c, from, v0, w0) {
  const p = from.clone(), v = v0.clone(), w = w0 ? w0.clone() : spinFor(c, v0), path = [], events = []; let t = 0, result = null, touched = false, netted = false, end = 'timeout';
  const h = 1 / 480, r = c.ball.r, launch = { speed: v0.length(), spin: w.length(), kind: c.ball.spin ? c.ball.spin.kind : null, angle: THREE.MathUtils.radToDeg(Math.atan2(v0.y, Math.hypot(v0.x, v0.z))) };
  const keep = () => path.push([t, p.x, p.y, p.z, w.x, w.y, w.z]);
  keep();
  for (let i = 0; i < 480 * 5; i++) {
    const prev = p.clone(); v.addScaledVector(accel(c, v, w), h); p.addScaledVector(v, h); t += h;
    const rel = p.clone().sub(c.lipV), depth = rel.dot(c.f), side = rel.dot(c.s);
    if (c.rim) {                                     // basketball: rim, board, and the make
      const rc = V3(c.rim.c), dx = p.x - rc.x, dz = p.z - rc.z, radial = Math.hypot(dx, dz);
      const ring = new THREE.Vector3(dx, 0, dz).normalize().multiplyScalar(c.rim.r).add(rc), to = p.clone().sub(ring), dr = to.length();
      if (dr < r + 0.008) { const n = to.normalize(); if (contact(v, w, n, c.restitution, 0.35, r)) { p.copy(ring).addScaledVector(n, r + 0.008); touched = true; events.push([t, 'clank']); } }
      if (prev.y > rc.y && p.y <= rc.y && radial < c.rim.r - r * 0.5 && !result) {
        result = { pts: touched ? 2 : 3, label: touched ? 'Bucket' : 'Swish', entry: THREE.MathUtils.radToDeg(Math.atan2(-v.y, Math.hypot(v.x, v.z))) }; events.push([t, 'score', result]); }
      const bz = c.board.z;
      if (p.z + r > bz && prev.z + r <= bz && Math.abs(p.x) < c.board.x && p.y > c.board.y[0] && p.y < c.board.y[1]) { p.z = bz - r; contact(v, w, new THREE.Vector3(0, 0, -1), 0.62, 0.45, r); touched = true; events.push([t, 'thud']); }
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
      else if (d < tg.r + r + 0.03 && !result) { contact(v, w, c.planeN.clone().negate(), 0.4, 0.3, r); v.multiplyScalar(0.7); events.push([t, 'clank']); }
    }
    if (c.board && c.board.c && !result) {           // football: a solid board around the holes
      const bc = V3(c.board.c), a = prev.clone().sub(bc).dot(c.planeN), z = p.clone().sub(bc).dot(c.planeN);
      if (a < 0 && z >= 0) { const off = p.clone().sub(bc);
        if (Math.abs(off.dot(c.s)) < c.board.hu && Math.abs(off.y) < c.board.hv) { contact(v, w, c.planeN.clone().negate(), 0.35, 0.4, r); v.multiplyScalar(0.7); events.push([t, 'thud']); } }
    }
    if (!c.rim) {                                    // the soft net behind the targets
      const behind = p.clone().sub(c.goalC).dot(c.planeN);
      if (behind > c.netGap) {                     // it sinks into the net, then drops
        p.addScaledVector(c.planeN, c.netGap - behind); const vn = v.dot(c.planeN); if (vn > 0) v.addScaledVector(c.planeN, -vn * 1.1);
        if (!netted) { netted = true; v.x *= 0.4; v.z *= 0.4; if (v.y > 0) v.y *= 0.3; w.multiplyScalar(0.3); events.push([t, 'net']); } }
    }
    if (depth > 0.05 && Math.abs(side) > halfWidth(c, depth) && v.dot(c.s) * side > 0) { contact(v, w, c.s.clone().multiplyScalar(-Math.sign(side)), 0.45, 0.4, r); v.multiplyScalar(0.8); events.push([t, 'wall']); }
    const fy = depth > 0 && depth < c.cageDepth + 1.5 ? floorAt(c, depth) : 0;
    if (p.y - r < fy && v.y < 0) { if (t > 0.12) { p.y = fy + r; end = 'floor'; if (!netted) events.push([t, 'thud']); break; } p.y = fy + r; contact(v, w, UP.clone(), 0.3, 0.5, r); }
    if (depth < c.startDepth - 2) { end = 'out'; break; }
    if (i % 4 === 0) keep();
  }
  keep();
  return { path, events, result, end, at: p.clone(), t, launch };
}
