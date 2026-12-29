# Hoop Dreams: the game — sources

`game.js` (scene, cages, rounds, profile), `sim.js` (the ball, worked out to the end when it leaves the hand) and
`cages.js` (the five cages, measured from the ring model's main.asm) are bundled into `../game.js` with esbuild
(three 0.160: `esbuild src/game.js --bundle --format=iife --minify --outfile=game.js`). `../ring.glb` is the ring
model exported from the 3D Builds design, meshopt-compressed.
