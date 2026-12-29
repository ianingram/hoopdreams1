/* ==== scoreboards: a lit LED board on top of every cage
   Each board stands on two short posts over the cage's goal end, facing the player, so it reads from the
   ring and from the shooter's spot. In the ring it shows the cage's best; in play, the live score, the ball
   and the streak, with a flash on every hit. Drawn on a canvas, so it costs one texture per cage. */
import * as THREE from 'three';

const CW = 512, CH = 256, MONO = 'ui-monospace, Menlo, Consolas, monospace';
const AMBER = '#ffb627', ORANGE = '#ff7a2e', CYAN = '#4fe0ff', DIM = '#5d6676';

function ledMask() {                          // the dark grid between the LEDs, drawn once and laid over every frame
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; const q = c.getContext('2d');
  q.fillStyle = 'rgba(0,0,0,0.42)';
  for (let x = 0; x < CW; x += 4) q.fillRect(x, 0, 1, CH);
  for (let y = 0; y < CH; y += 4) q.fillRect(0, y, CW, 1);
  return c;
}

export function makeBoards(scene, root, CAGES, ORDER) {
  const mask = ledMask(), boards = {};
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.6, metalness: 0.4 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x9aa1aa, roughness: 0.5, metalness: 0.6 });
  root.updateMatrixWorld(true);
  for (const k of ORDER) {
    const c = CAGES[k], box = new THREE.Box3();
    root.traverse(o => { if (o.isMesh && o.name.startsWith(k + '__') && !/__(player|racket|ball)$/.test(o.name)) box.expandByObject(o); });
    const W = c.lane ? 3.6 : 3.0, H = W / 2, gap = 0.45;
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const g = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    face.position.z = 0.065; g.add(face);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(W + 0.14, H + 0.14, 0.12), frameMat); shell.castShadow = true; g.add(shell);
    const posts = []; for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), postMat); p.position.x = s * W * 0.33; p.castShadow = true; g.add(p); posts.push(p); }
    // over the goal end of the cage, facing back down the line to the player; fit() then sets it where the player can read it
    const goal = c.goalC.clone(), top = isFinite(box.max.y) ? box.max.y : 3.5;
    scene.add(g);
    boards[k] = { k, c, cv, q: cv.getContext('2d'), tex, g, posts, W, H, top, flash: null, state: null };
    place(boards[k], goal.x, top + gap + H / 2, goal.z);
  }

  // stands the board at (x, y, z) on posts down to the ground, facing the player's spot
  function place(b, x, y, z) {
    b.g.position.set(x, y, z); const st = new THREE.Vector3(...b.c.start); b.g.lookAt(st.x, y, st.z);
    const len = y - b.H / 2; for (const p of b.posts) { p.scale.y = len; p.position.y = -b.H / 2 - len / 2; }
  }
  /* The board must sit whole in the player's view of the cage. From the cage camera, lower it until its top
     is inside the picture; if that would sink it into the cage's roof, walk it back behind the cage, where
     the picture is taller, and try again. */
  function fit(k, camPos, camAt, fov = 50, aspect = 16 / 9) {
    const b = boards[k], cam = new THREE.PerspectiveCamera(fov, aspect, 0.1, 500); cam.position.fromArray(camPos); cam.lookAt(new THREE.Vector3(...camAt)); cam.updateMatrixWorld(true);
    const f = b.c.f.clone().setY(0).normalize(), base = b.c.goalC.clone().setY(0), lowest = b.top + 0.25;
    let best = null;
    for (let back = 0; back <= 16; back += 0.5) {
      const p = base.clone().addScaledVector(f, back);
      for (let y = lowest + b.H / 2 + 1.5; y >= lowest + b.H / 2 - 1e-6; y -= 0.1) {
        const tp = new THREE.Vector3(p.x, y + b.H / 2 + 0.07, p.z).project(cam);
        if (tp.y < 0.86) { place(b, p.x, y, p.z); return { back, y, ok: true }; }
        if (!best || tp.y < best.ndc) best = { ndc: tp.y, x: p.x, y, z: p.z, back };
      }
    }
    place(b, best.x, best.y, best.z); return { back: best.back, y: best.y, ndc: best.ndc };   // as near to whole as it gets
  }

  function draw(b) {
    const { q } = b, s = b.state || { mode: 'hub', best: 0 };
    q.fillStyle = '#05070c'; q.fillRect(0, 0, CW, CH);
    q.textBaseline = 'middle';
    // the header: the cage, and the best on the right
    q.fillStyle = ORANGE; q.font = `800 34px ${MONO}`; q.textAlign = 'left'; q.fillText(b.c.name.toUpperCase(), 22, 34);
    q.textAlign = 'right'; q.fillStyle = s.mode === 'live' ? AMBER : DIM; q.font = `700 28px ${MONO}`;
    q.fillText(s.mode === 'live' ? 'BEST ' + (s.best || 0) : 'CAGE ' + b.c.key, CW - 22, 34);
    q.fillStyle = 'rgba(255,122,46,0.35)'; q.fillRect(22, 60, CW - 44, 3);
    if (s.mode === 'live') {
      q.textAlign = 'left'; q.fillStyle = AMBER; q.font = `900 132px ${MONO}`; q.fillText(String(s.score).padStart(2, '0'), 22, 150);
      q.textAlign = 'right'; q.fillStyle = CYAN; q.font = `800 34px ${MONO}`; q.fillText('BALL ' + Math.min(s.ball, s.balls) + '/' + s.balls, CW - 22, 108);
      q.fillStyle = s.streak >= 3 ? AMBER : DIM; q.font = `700 26px ${MONO}`; q.fillText(s.streak >= 2 ? 'STREAK ' + s.streak : '', CW - 22, 150);
      for (let i = 0; i < s.balls; i++) { const r = s.marks[i]; q.fillStyle = r === 'hit' ? AMBER : r === 'miss' ? '#3a404c' : '#1b2029';
        q.beginPath(); q.arc(CW - 22 - (s.balls - 1 - i) * 26 - 9, 206, 9, 0, Math.PI * 2); q.fill(); }
    } else {
      q.textAlign = 'center'; q.fillStyle = DIM; q.font = `700 26px ${MONO}`; q.fillText('BEST', CW / 2, 92);
      q.fillStyle = s.best ? AMBER : '#3a404c'; q.font = `900 120px ${MONO}`; q.fillText(s.best ? String(s.best) : '--', CW / 2, 168);
      q.fillStyle = CYAN; q.font = `700 24px ${MONO}`; q.fillText(s.venue ? s.venue.toUpperCase() : '', CW / 2, 230);
    }
    if (b.flash) {                              // a hit: the points across the board for a moment
      q.fillStyle = 'rgba(5,7,12,0.82)'; q.fillRect(0, 66, CW, CH - 66);
      q.textAlign = 'center'; q.fillStyle = AMBER; q.font = `900 112px ${MONO}`; q.fillText(b.flash, CW / 2, 160);
    }
    q.drawImage(mask, 0, 0); b.tex.needsUpdate = true;
  }

  return {
    hub(best, venue) { for (const k of ORDER) { const b = boards[k]; b.flash = null; b.state = { mode: 'hub', best: best[k] || 0, venue }; draw(b); } },
    live(k, game, balls, marks) { const b = boards[k]; b.state = { mode: 'live', score: game.score, best: game.profile.best[k] || 0,
      ball: game.shots + (game.ball && game.ball.state === 'ready' ? 1 : 0), balls, streak: game.streak, marks }; draw(b); },
    flash(k, text) { const b = boards[k]; b.flash = text; draw(b); clearTimeout(b.ft); b.ft = setTimeout(() => { b.flash = null; draw(b); }, 900); },
    fit, boards,
  };
}
