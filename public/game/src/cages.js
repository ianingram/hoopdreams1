/* ==== the five cages, measured from the ring model (main.asm); metres, three.js axes */
export const CAGES = {
  basketball: {
    name: 'Basketball', key: '1', verb: 'Shoot', ball: { r: 0.12, color: 0xd9692b, m: 0.62, cd: 0.5, spin: { kind: 'back', w: 18 } }, start: [0, 1.25, 7.725], release: [0, 2.2, 7.725],
    lip: [0, 0.962, 8.936], goal: [0, 3.023, 11.975], elev: 52, floor: [36, 96], width: [8, 12], restitution: 0.55,
    rim: { c: [0, 3.023, 11.975], r: 0.2286 }, board: { z: 12.353, x: 0.914, y: [2.896, 3.962] },
    targets: [{ kind: 'rim', pts: 2, label: 'Basket' }],
    aimBox: { w: 1.4, h: [2.4, 4.0] }, tip: 'Aim at the rim, hold, let go in the green.',
  },
  soccer: {
    name: 'Soccer', key: '2', verb: 'Kick', ball: { r: 0.11, color: 0xf4f4f0, m: 0.43, cd: 0.25, speed: 21, spin: { kind: 'curl', w: 45 } }, start: [6.991, 0.11, 2.429],
    lip: [8.5, 0.175, 2.762], elev: 16, floor: [5, 42], width: [11, 15], restitution: 0.4,
    targets: [
      { kind: 'ring', c: [12.819, 2.09, 2.798], r: 0.29, pts: 3 }, { kind: 'ring', c: [12.015, 2.09, 5.271], r: 0.29, pts: 3 },
      { kind: 'ring', c: [12.602, 1.42, 3.464], r: 0.29, pts: 2 }, { kind: 'ring', c: [12.232, 1.42, 4.605], r: 0.29, pts: 2 }],
    n: [0.951, 0, 0.309], aimBox: { w: 3.6, h: [0.6, 2.9] }, tip: 'Pick a ring. The top two score 3.',
  },
  football: {
    name: 'Football', key: '3', verb: 'Throw', ball: { r: 0.11, color: 0x7a3b1d, egg: true, m: 0.41, cd: 0.05, speed: 17, spin: { kind: 'spiral', w: 63 } }, start: [4.75, 1.7, -6.215], release: [4.78, 1.95, -6.25],
    lip: [5.254, 0.733, -7.232], elev: 14, floor: [26, 74], width: [8, 12], restitution: 0.35,
    targets: [
      { kind: 'hole', c: [6.716, 2.578, -10.825], r: 0.224, pts: 3 }, { kind: 'hole', c: [7.468, 2.765, -10.279], r: 0.28, pts: 2 },
      { kind: 'hole', c: [8.220, 2.578, -9.733], r: 0.224, pts: 3 }],
    n: [0.588, 0, -0.809], board: { c: [7.468, 2.633, -10.279], hu: 1.55, hv: 0.55 }, aimBox: { w: 3.2, h: [1.9, 3.4] },
    tip: 'Thread a hole. The side holes score 3.',
  },
  tennis: {
    name: 'Tennis', key: '4', verb: 'Serve', ball: { r: 0.034, color: 0xd8f03a, m: 0.058, cd: 0.55, speed: 30, spin: { kind: 'top', w: 220 } }, start: [-5.01, 1.25, -6.794], release: [-5.01, 2.55, -6.794],
    lip: [-5.254, 0.962, -7.232], elev: 3, floor: [36, 50], width: [11, 15], restitution: 0.6,
    targets: [
      { kind: 'ring', c: [-8.685, 2.99, -9.828], r: 0.24, pts: 3 }, { kind: 'ring', c: [-6.663, 2.99, -11.297], r: 0.24, pts: 3 },
      { kind: 'ring', c: [-8.16, 1.65, -10.21], r: 0.24, pts: 2 }, { kind: 'ring', c: [-7.189, 1.65, -10.915], r: 0.24, pts: 2 }],
    n: [-0.588, 0, -0.809], aimBox: { w: 3.4, h: [1.1, 3.5] }, tip: 'Serve at a ring. The top two score 3.',
  },
  baseball: {
    name: 'Pitching', key: '5', verb: 'Pitch', ball: { r: 0.037, color: 0xf5f2ea, m: 0.145, cd: 0.35, speed: 33, spin: { kind: 'back', w: 230 } }, start: [-12.696, 1.75, 4.125],
    lip: [-20.009, 0.145, 6.632], elev: 1.5, floor: [5, 5], width: [64, 64], restitution: 0.3, lane: true,
    targets: [{ kind: 'zone', c: [-24.012, 1.2, 7.802], w: 0.43, h: 0.62, pts: 2 }],
    n: [-0.951, 0, 0.309], aimBox: { w: 1.6, h: [0.5, 2.0] }, tip: 'Paint the strike zone at the end of the lane.',
  },
};
export const ORDER = ['basketball', 'soccer', 'football', 'tennis', 'baseball'];
for (const k of ORDER) Object.assign(CAGES[k], { cageDepth: 4.572, netGap: 0.35 }, CAGES[k].lane ? { netGap: 0.4 } : {});
