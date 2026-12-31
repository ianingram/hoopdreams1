/* ==== casual kit: tees, hoodies, track jackets, joggers, a cap or a headband
   The model came in a basketball jersey and shorts. New clothes are grown from the body itself: the skin over the
   arms and legs (and the jersey over the torso) is copied, pushed out a little along its normals, and kept on the
   same bones with the same weights, so it moves exactly as he does. Sleeves are cut short or run to the wrist by how
   far down the arm each point lies; joggers stop above the ankle. A cap or headband is a small shell on the head. */
import * as THREE from 'three';

// what each player wears
export const OUTFITS = {
  basketball: { top: 'tee', topColor: 0x18191d, trim: 0xd9692b, bottom: 'shorts', bottomColor: 0x2b2f38 },
  soccer: { top: 'track', topColor: 0x1f7a44, trim: 0xf2f2ee, bottom: 'joggers', bottomColor: 0x15171c },
  football: { top: 'hoodie', topColor: 0x8b8f96, trim: 0xb8323a, bottom: 'shorts', bottomColor: 0x1d2a52 },
  tennis: { top: 'tee', topColor: 0xf3f3ee, trim: 0x2c6be0, bottom: 'shorts', bottomColor: 0x1d2a52, head: 'band', headColor: 0xf3f3ee },
  baseball: { top: 'long', topColor: 0xe0702a, trim: 0x1d2a52, bottom: 'joggers', bottomColor: 0x6d7078, head: 'cap', headColor: 0x1d2a52 },
  you: { top: 'hoodie', topColor: 0x1d2a52, trim: 0xffc53d, bottom: 'joggers', bottomColor: 0x15171c, head: 'cap', headColor: 0x15171c, backwards: true },
};

let FABRIC = null;
function fabric() {             // a soft knit, so a flat colour reads as cloth
  if (FABRIC) return FABRIC;
  const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#808080'; q.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) { const v = 118 + ((x * 7 + y * 13) % 17) + Math.random() * 14; q.fillStyle = `rgb(${v},${v},${v})`; q.fillRect(x, y, 2, 1); }
  FABRIC = new THREE.CanvasTexture(c); FABRIC.wrapS = FABRIC.wrapT = THREE.RepeatWrapping; FABRIC.repeat.set(6, 6); return FABRIC;
}
const cloth = (color, vc = false) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, bumpMap: fabric(), bumpScale: 0.6, vertexColors: vc });

/* ---- where every bone sits in the bind pose, in the mesh's own space */
function bindPoints(mesh) {
  const sk = mesh.skeleton, out = {};
  sk.bones.forEach((b, i) => { const m = new THREE.Matrix4().copy(sk.boneInverses[i]).invert(); out[b.name] = new THREE.Vector3().setFromMatrixPosition(m).applyMatrix4(mesh.bindMatrixInverse); });
  return out;
}
const dominant = (g, i, sk) => { const si = g.attributes.skinIndex, sw = g.attributes.skinWeight; let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k); } } return sk.bones[bi].name; };
// how far along a bone (0 at its joint, 1 at the next) a point lies
const along = (p, a, b) => { const ab = b.clone().sub(a); return p.clone().sub(a).dot(ab) / ab.lengthSq(); };

/* ---- copy the triangles a test keeps, pushed out by `out` along the normals, onto the same skeleton */
function shell(src, keep, out, mat, colorOf) {
  const g = src.geometry, pos = g.attributes.position, nor = g.attributes.normal, idx = g.index; if (!nor) g.computeVertexNormals();
  const N = g.attributes.normal, map = new Map(), P = [], Nn = [], UV = [], SI = [], SW = [], C = [], I = [];
  const add = i => { if (map.has(i)) return map.get(i); const j = map.size; map.set(i, j);
    const o = typeof out === 'function' ? out(i) : out;
    P.push(pos.getX(i) + N.getX(i) * o, pos.getY(i) + N.getY(i) * o, pos.getZ(i) + N.getZ(i) * o); Nn.push(N.getX(i), N.getY(i), N.getZ(i));
    if (g.attributes.uv) UV.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
    for (let k = 0; k < 4; k++) { SI.push(g.attributes.skinIndex.getComponent(i, k)); SW.push(g.attributes.skinWeight.getComponent(i, k)); }
    if (colorOf) { const c = colorOf(i); C.push(c.r, c.g, c.b); } return j; };
  const tri = idx ? idx.count / 3 : pos.count / 3;
  for (let t = 0; t < tri; t++) { const a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    if (keep(a) && keep(b) && keep(c)) I.push(add(a), add(b), add(c)); }
  if (!I.length) return null;
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ng.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  if (UV.length) ng.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  ng.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); ng.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  if (C.length) ng.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  ng.setIndex(I);
  const m = new THREE.SkinnedMesh(ng, mat); m.bind(src.skeleton, src.bindMatrix); m.castShadow = true; m.frustumCulled = false; return m;
}

/* ---- a cap or headband: a shell over the top of the head, all on the head bone */
function headwear(skin, kind, color, backwards, B) {
  const g = skin.geometry, pos = g.attributes.position, sk = skin.skeleton, head = sk.bones.findIndex(b => b.name === 'Head');
  // the head's own size, from the skin it carries
  const box = new THREE.Box3(); for (let i = 0; i < pos.count; i++) if (dominant(g, i, sk) === 'Head') box.expandByPoint(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
  const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()), top = B.HeadTop_End || new THREE.Vector3(c.x, box.max.y, c.z);
  const R = Math.max(sz.x, sz.z) * 0.53, geos = [];
  const up = top.clone().sub(B.Head).normalize(), fwd = new THREE.Vector3(0, 0, 1);       // the model faces +z
  if (kind === 'cap') {
    const crown = new THREE.SphereGeometry(R, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5); crown.scale(1, 0.8, 1.08); geos.push(crown);
    const brim = new THREE.CylinderGeometry(R * 0.95, R * 0.95, R * 0.05, 24, 1, false, -Math.PI / 2 - 0.9, 1.8); brim.scale(1, 1, 1.45); brim.translate(0, 0, (backwards ? -1 : 1) * R * 0.25); geos.push(brim);
    var y0 = top.y - R * 0.72;
  } else {
    const band = new THREE.CylinderGeometry(R * 1.01, R * 1.03, R * 0.34, 32, 1, true); geos.push(band); var y0 = top.y - R * 0.95;
  }
  const merged = mergeGeos(geos); merged.translate(c.x, y0, c.z);
  const n = merged.attributes.position.count, SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4); for (let i = 0; i < n; i++) { SI[i * 4] = head; SW[i * 4] = 1; }
  merged.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); merged.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  const m = new THREE.SkinnedMesh(merged, cloth(color)); m.material.side = THREE.DoubleSide; m.bind(sk, skin.bindMatrix); m.castShadow = true; m.frustumCulled = false; return m;
}
function mergeGeos(list) {
  const P = [], N = [], I = []; let off = 0;
  for (const g0 of list) { const g = g0.index ? g0 : g0; const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); }
    const ix = g.index; for (let i = 0; i < ix.count; i++) I.push(ix.getX(i) + off); off += p.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}

export function dress(model, o) {
  if (!o) return;
  let skin = null, jersey = null, shorts = null; const hide = [];
  model.traverse(x => { if (!x.isSkinnedMesh) return; const n = x.material.name || '';
    if (n === 'Skin') skin = x; else if (n === 'Basketball jersey') jersey = x; else if (n === 'Loose shorts fabric') shorts = x;
    // the jersey's trims and its number go; the sneakers' palette parts (weighted to the feet) stay
    if (/^PaletteMaterial/.test(n) && dominant(x.geometry, 0, x.skeleton) !== 'Foot' && !/Foot/.test(dominant(x.geometry, 0, x.skeleton))) hide.push(x); });
  if (!skin) return;
  const sk = skin.skeleton, g = skin.geometry, pos = g.attributes.position, B = bindPoints(skin), parent = skin.parent;
  const P = i => new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
  const side = n => n.startsWith('Left') ? 'Left' : 'Right';
  const longSleeve = o.top !== 'tee';
  // the sleeves: the arm's skin, down to the middle of the upper arm, or to just above the wrist
  const sleeveKeep = i => { const n = dominant(g, i, sk), s = side(n);
    if (/Shoulder$/.test(n)) return true;
    if (/Arm$/.test(n) && !/ForeArm$/.test(n)) return longSleeve || along(P(i), B[s + 'Arm'], B[s + 'ForeArm']) < 0.5;
    if (/ForeArm$/.test(n)) return longSleeve && along(P(i), B[s + 'ForeArm'], B[s + 'Hand']) < 0.9;
    if (/Spine2$/.test(n)) return true;                     // the skin left at the top of the chest and the armpits
    return false; };
  // a stripe down the outside of each sleeve, for the track jacket and the hoodie's piping
  const trim = new THREE.Color(o.trim), body = new THREE.Color(o.topColor);
  const stripe = i => { if (o.top !== 'track') return body; const n = dominant(g, i, sk); if (!/Arm$|ForeArm$|Shoulder$/.test(n)) return body; const s = side(n), a = B[s + 'Arm'], b = B[s + 'ForeArm'];
    const ax = b.clone().sub(a).normalize(), r = P(i).sub(a); r.addScaledVector(ax, -r.dot(ax)); r.normalize();
    const outward = new THREE.Vector3(Math.sign(a.x || 1), 0.15, 0).normalize(); return r.dot(outward) > 0.55 ? trim : body; };
  const topMat = cloth(0xffffff, true);
  const sleeves = shell(skin, sleeveKeep, longSleeve ? 0.012 : 0.014, topMat, i => stripe(i)); if (sleeves) parent.add(sleeves);
  // the body of the top: the jersey, a touch looser, in the new colour
  if (jersey) { const tg = jersey.geometry; const torso = shell(jersey, () => true, 0.004, cloth(o.topColor)); if (torso) { parent.add(torso); jersey.visible = false; } }
  // the bottoms: shorts recoloured, or joggers grown from the legs' skin down to the ankle
  if (shorts) { shorts.material = cloth(o.bottomColor); }
  if (o.bottom === 'joggers') {
    const legs = shell(skin, i => { const n = dominant(g, i, sk), s = side(n); if (/UpLeg$/.test(n)) return true; if (/Leg$/.test(n)) return along(P(i), B[s + 'Leg'], B[s + 'Foot']) < 0.9; return /Hips$/.test(n); },
      0.016, cloth(o.bottomColor)); if (legs) parent.add(legs);
  }
  for (const h of hide) h.visible = false;
  if (o.head) parent.add(headwear(skin, o.head, o.headColor, o.backwards, B));
}
