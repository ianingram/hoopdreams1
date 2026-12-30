/* ==== sound: all made on the fly with Web Audio, nothing to download
   Every effect goes through one master bus with a soft compressor, and a send to a reverb whose size the venue sets
   (a small park, a big mall atrium), so far-off things - the crowd, the birds, thunder - sit back in the space and
   never sit close to the microphone. No whistles anywhere; the crowd rises and falls with the play. */

let ac = null, master = null, dry = null, wet = null, verb = null, bedGain = null, crowdGain = null, muted = false;
let bed = null, crowdLevel = 0, venue = 'park';

function noiseBuffer(sec, color = 'white') {
  const b = ac.createBuffer(1, Math.floor(ac.sampleRate * sec), ac.sampleRate), d = b.getChannelData(0); let last = 0, p = [0, 0, 0];
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1;
    if (color === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else if (color === 'pink') { p[0] = 0.997 * p[0] + w * 0.029; p[1] = 0.985 * p[1] + w * 0.032; p[2] = 0.95 * p[2] + w * 0.048; d[i] = (p[0] + p[1] + p[2] + w * 0.03) * 2.2; }
    else d[i] = w; }
  return b;
}
function impulse(sec, decay) {    // a made-up room: noise dying away, a little different in each ear
  const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
  return b;
}
let NB = null;   // shared noise buffers

export function init() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return ac; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.9;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  master.connect(comp); comp.connect(ac.destination);
  dry = ac.createGain(); dry.connect(master);
  verb = ac.createConvolver(); wet = ac.createGain(); wet.gain.value = 0.5; verb.connect(wet); wet.connect(master);
  bedGain = ac.createGain(); bedGain.gain.value = 0.0; bedGain.connect(verb); bedGain.connect(dry);
  crowdGain = ac.createGain(); crowdGain.gain.value = 0.0; crowdGain.connect(verb);
  const cg2 = ac.createGain(); cg2.gain.value = 0.25; crowdGain.connect(cg2); cg2.connect(dry);
  NB = { white: noiseBuffer(2), pink: noiseBuffer(4, 'pink'), brown: noiseBuffer(6, 'brown') };
  setVenue(venue);
  return ac;
}
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.05); }
export const isMuted = () => muted;

/* ---- small building blocks: a burst of filtered noise, a tone, both with their own envelopes */
function out(dist) {            // dist 0 = close, 1 = far back in the room
  const g = ac.createGain(), s = ac.createGain(); g.gain.value = 1 - dist * 0.75; s.gain.value = 0.25 + dist * 0.9; g.connect(dry); s.connect(verb);
  const node = ac.createGain(); node.connect(g); node.connect(s); return node;
}
function burst({ t = 0, dur = 0.2, type = 'bandpass', f = 1000, q = 1, vol = 0.3, attack = 0.002, color = 'white', dist = 0.1, f2 }) {
  const now = ac.currentTime + t, s = ac.createBufferSource(); s.buffer = NB[color]; s.loop = true;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, now); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, now + dur); fl.Q.value = q;
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(vol, now + attack); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  s.connect(fl); fl.connect(g); g.connect(out(dist)); s.start(now, Math.random() * 1.5); s.stop(now + dur + 0.05);
}
function tone({ t = 0, f = 440, f2, dur = 0.3, vol = 0.1, type = 'sine', attack = 0.003, dist = 0.1 }) {
  const now = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, now);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + dur);
  g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(vol, now + attack); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(g); g.connect(out(dist)); o.start(now); o.stop(now + dur + 0.05);
}

/* ---- the effects */
const FX = {
  launch(o = {}) { burst({ dur: 0.14, f: 700, q: 0.8, vol: 0.16, f2: 1600 }); if (o.kick) burst({ dur: 0.08, type: 'lowpass', f: 300, vol: 0.5 }); },
  swish() { burst({ dur: 0.32, type: 'highpass', f: 2400, q: 0.5, vol: 0.32, attack: 0.02 }); burst({ t: 0.04, dur: 0.22, f: 5200, q: 2, vol: 0.12 }); },
  rim() {                                   // a steel hoop: a few inharmonic partials that ring and die
    for (const [f, v, d] of [[523, 0.12, 0.6], [1379, 0.07, 0.4], [2610, 0.04, 0.25], [3870, 0.025, 0.18]]) tone({ f, dur: d, vol: v, type: 'triangle' });
    burst({ dur: 0.05, f: 3000, q: 1, vol: 0.2 }); },
  board() { burst({ dur: 0.16, type: 'lowpass', f: 420, vol: 0.55 }); burst({ dur: 0.35, f: 900, q: 3, vol: 0.08 }); },
  chain() {                                 // chain link taking a ball: a shiver of tiny clicks
    for (let i = 0; i < 18; i++) burst({ t: i * 0.018 + Math.random() * 0.01, dur: 0.05, f: 2800 + Math.random() * 2500, q: 6, vol: 0.09 * (1 - i / 22) });
    burst({ dur: 0.12, type: 'lowpass', f: 260, vol: 0.25 }); },
  net() { burst({ dur: 0.28, f: 520, q: 0.7, vol: 0.3, attack: 0.01 }); burst({ dur: 0.2, type: 'highpass', f: 1800, vol: 0.1, attack: 0.02 }); },
  pop() { burst({ dur: 0.07, f: 1500, q: 1.2, vol: 0.6 }); burst({ dur: 0.12, type: 'lowpass', f: 350, vol: 0.5 }); },   // ball into the zone's pad
  thud() { burst({ dur: 0.18, type: 'lowpass', f: 190, q: 0.7, vol: 0.55 }); },
  score(level = 0) { tone({ f: 880, dur: 0.22, vol: 0.06, dist: 0.2 }); tone({ t: 0.06, f: 1320, dur: 0.3, vol: 0.045, dist: 0.2 });
    if (level >= 1) tone({ t: 0.12, f: 1760, dur: 0.35, vol: 0.04, dist: 0.2 });
    if (level >= 2) { tone({ t: 0.18, f: 2640, dur: 0.4, vol: 0.03, dist: 0.3 }); burst({ t: 0.1, dur: 0.6, type: 'highpass', f: 6000, vol: 0.05, attack: 0.05 }); } },
  hype(level) {                             // the rising chord when the streak steps up
    const base = [0, 220, 262, 330][level] || 220;
    [1, 1.25, 1.5, 2].forEach((m, i) => tone({ t: i * 0.07, f: base * m, dur: 0.9, vol: 0.05, type: 'sawtooth', attack: 0.02, dist: 0.4 })); },
  thunder() {                               // the crack, then a rumble that rolls away
    burst({ dur: 0.25, type: 'highpass', f: 1500, vol: 0.7, attack: 0.001 });
    burst({ t: 0.02, dur: 0.6, type: 'lowpass', f: 900, vol: 0.6, color: 'brown', attack: 0.005 });
    for (let i = 0; i < 7; i++) burst({ t: 0.25 + i * 0.45 + Math.random() * 0.3, dur: 1.6 + Math.random(), type: 'lowpass', f: 140 + Math.random() * 120, vol: 0.55 * (1 - i / 9), color: 'brown', attack: 0.2, dist: 0.7 }); },
  powerDown() { tone({ f: 120, f2: 28, dur: 1.4, vol: 0.18, type: 'sawtooth', dist: 0.5 }); burst({ t: 0.05, dur: 0.12, type: 'lowpass', f: 300, vol: 0.6, dist: 0.6 }); burst({ t: 0.05, dur: 0.06, f: 3500, q: 2, vol: 0.2, dist: 0.6 }); },
  clunk() { burst({ dur: 0.14, type: 'lowpass', f: 240, vol: 0.7, dist: 0.6 }); burst({ dur: 0.05, f: 2200, q: 3, vol: 0.18, dist: 0.6 }); tone({ t: 0.04, f: 100, dur: 1.6, vol: 0.03, type: 'sawtooth', dist: 0.7 }); },
  zap() { burst({ dur: 0.18, type: 'highpass', f: 3000, vol: 0.25 }); tone({ f: 2400, f2: 400, dur: 0.2, vol: 0.05, type: 'square' }); },
  buzzer() { tone({ f: 180, dur: 0.55, vol: 0.09, type: 'square', dist: 0.3 }); tone({ f: 186, dur: 0.55, vol: 0.06, type: 'square', dist: 0.3 }); },
  tick() { tone({ f: 1800, dur: 0.04, vol: 0.05, type: 'square' }); },
  levelUp() { [523, 659, 784, 1047].forEach((f, i) => tone({ t: i * 0.09, f, dur: 0.4, vol: 0.06, type: 'triangle', dist: 0.2 })); },
};
export function play(kind, opt) { if (!ac || muted || !FX[kind]) return; try { FX[kind](opt); } catch (e) {} }

/* ---- the crowd: a murmur that is always there, cheers that swell on a hit, and applause; the level follows the streak */
export function crowd(level, cheer = false) {
  if (!ac) return; crowdLevel = level;
  const target = [0.05, 0.08, 0.13, 0.2][Math.min(3, level)] || 0.05; crowdGain.gain.setTargetAtTime(muted ? 0 : target, ac.currentTime, 0.8);
  if (!cheer || muted) return;
  const big = Math.min(3, level), dur = 1.2 + big * 0.7;
  // a swell of many voices: two bands of pink noise, rising then falling
  burst({ dur, f: 900, q: 0.6, vol: 0.05 + big * 0.05, attack: 0.25, color: 'pink', dist: 0.85 });
  burst({ t: 0.05, dur: dur * 0.9, f: 1900, q: 0.9, vol: 0.025 + big * 0.03, attack: 0.3, color: 'pink', dist: 0.9 });
  // applause: hundreds of small hand claps, thinning out
  const claps = 30 + big * 50; for (let i = 0; i < claps; i++) { const tt = 0.15 + Math.pow(Math.random(), 1.6) * (dur + 0.8); burst({ t: tt, dur: 0.03, f: 1300 + Math.random() * 1600, q: 1.5, vol: 0.03 + Math.random() * 0.03, dist: 0.8 + Math.random() * 0.2 }); }
}

/* ---- the venue's own sound: birds far off in the park, the hum of the mall, the sea, the city's drone */
export function setVenue(k) {
  venue = k; if (!ac) return;
  const size = { park: [1.6, 3], mall: [3.6, 2.2], ship: [1.2, 3.5], city: [2.8, 2.6] }[k] || [2, 3];
  verb.buffer = impulse(size[0], size[1]); wet.gain.value = k === 'mall' ? 0.75 : 0.45;
  if (bed) { bed.stop(); bed = null; }
  const now = ac.currentTime;
  // the murmur of people round the ring, quiet and far back
  const mur = ac.createBufferSource(); mur.buffer = NB.pink; mur.loop = true; const mf = ac.createBiquadFilter(); mf.type = 'bandpass'; mf.frequency.value = 650; mf.Q.value = 0.7;
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.35; const mg = ac.createGain(); mg.gain.value = 0.6; lfo.connect(lg); lg.connect(mg.gain);
  mur.connect(mf); mf.connect(mg); mg.connect(crowdGain); mur.start(now); lfo.start(now);
  // the place itself
  const pl = ac.createBufferSource(); pl.loop = true; const pf = ac.createBiquadFilter(); const pg = ac.createGain();
  if (k === 'ship') { pl.buffer = NB.brown; pf.type = 'lowpass'; pf.frequency.value = 500; pg.gain.value = 0.5;
    const sw = ac.createOscillator(), sg = ac.createGain(); sw.frequency.value = 0.11; sg.gain.value = 0.35; sw.connect(sg); sg.connect(pg.gain); sw.start(now); }
  else if (k === 'city') { pl.buffer = NB.brown; pf.type = 'lowpass'; pf.frequency.value = 180; pg.gain.value = 0.35; const hum = ac.createOscillator(), hg = ac.createGain(); hum.frequency.value = 55; hg.gain.value = 0.012; hum.connect(hg); hg.connect(bedGain); hum.start(now); }
  else if (k === 'mall') { pl.buffer = NB.pink; pf.type = 'bandpass'; pf.frequency.value = 420; pf.Q.value = 0.5; pg.gain.value = 0.22; }
  else { pl.buffer = NB.pink; pf.type = 'lowpass'; pf.frequency.value = 900; pg.gain.value = 0.08; }   // the park: a breeze in the trees
  pl.connect(pf); pf.connect(pg); pg.connect(bedGain); pl.start(now);
  bed = { stop() { try { mur.stop(); pl.stop(); lfo.stop(); } catch (e) {} } };
  bedGain.gain.setTargetAtTime(muted ? 0 : 0.5, now, 1.2); crowd(crowdLevel);
}
// now and then: birds far off in the park, a gull's call over the sea is left out (too like a whistle), a craft passing in the city
export function ambientTick(dt, outdoorsDay) {
  if (!ac || muted) return;
  if (venue === 'park' && outdoorsDay > 0.3 && Math.random() < dt * 0.25) {           // a short phrase of birdsong, well away from us
    const n = 2 + Math.floor(Math.random() * 4), f0 = 2600 + Math.random() * 1800;
    for (let i = 0; i < n; i++) tone({ t: i * 0.09, f: f0 * (1 + (Math.random() - 0.5) * 0.25), f2: f0 * (1.2 + Math.random() * 0.3), dur: 0.07, vol: 0.012, dist: 0.95 });
  }
  if (venue === 'city' && Math.random() < dt * 0.06) burst({ dur: 2.4, f: 600, f2: 180, q: 0.8, vol: 0.05, attack: 1.0, color: 'pink', dist: 0.9 });
}
