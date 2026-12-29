# Hoop Dreams: the game — sources

`game.js` (scene, cages, rounds, profile), `sim.js` (the ball, worked out to the end when it leaves the hand) and
`cages.js` (the five cages, measured from the ring model's main.asm) and `athletes.js` (the players: one
human body cloned for each cage, each sport's motion steered through its skeleton, the ball leaving the hand at release) are bundled into `../game.js` with esbuild
(three 0.160: `esbuild src/game.js --bundle --format=iife --minify --outfile=game.js`). `../ring.glb` is the ring
model exported from the 3D Builds design, meshopt-compressed.

`../player.glb` is "The Basketball Player" from ara3d (CC0 MakeHuman body, CMU motion-capture clips), meshopt-compressed.

- `venues.js` — the four venues (City park L1, The mall L2, Cruise ship L3, Future city L4). `?all=1` unlocks all, `?venue=ship` opens one.
- `scoreboards.js` — the lit LED board over each cage (live score, ball, streak, hit flash; best in the ring), set where the player can read it. The Scoreboard panel (B) lists bests per cage and venue and the last rounds, kept on the device.
