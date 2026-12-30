# Hoop Dreams: the game — sources

`game.js` (scene, cages, rounds, profile), `sim.js` (the ball, worked out to the end when it leaves the hand) and
`cages.js` (the five cages, measured from the ring model's main.asm) and `athletes.js` (the players: one
human body cloned for each cage, each sport's motion steered through its skeleton, the ball leaving the hand at release) are bundled into `../game.js` with esbuild
(three 0.160: `esbuild src/game.js --bundle --format=iife --minify --outfile=game.js`). `../ring.glb` is the ring
model exported from the 3D Builds design, meshopt-compressed.

`../player.glb` is "The Basketball Player" from ara3d (CC0 MakeHuman body, CMU motion-capture clips), meshopt-compressed.

- `venues.js` — the four venues (City park L1, The mall L2, Cruise ship L3, Future city L4). `?all=1` unlocks all, `?venue=ship` opens one.
- `scoreboards.js` — the lit LED board over each cage (live score, ball, streak, hit flash; best in the ring), set where the player can read it. The Scoreboard panel (B) lists bests per cage and venue and the last rounds, kept on the device.

- `fx.js` — the streak show: 3 in a row the goal glows; 5 it burns, the net sparkles, the backboard or target wall lights up; 10 brings lightning and thunder outdoors, or a blackout and floodlights indoors (the mall).
- `sound.js` — all sound made in Web Audio: swish, rim, board, chain link, net, the zone's pop, a crowd that swells with the streak, thunder, the venue's own bed (birds far off in the park, the sea, the city's drone). M or the Sound button mutes.
- `daylight.js` — the light follows the real sun over New York (Live), or Day / Dusk / Night; stars, moon, floodlight masts and lit windows after dark.
- `drills.js` — Training: five drills per cage (Warm up, Call the target / Swish only / Paint the middle, Step back, Beat the clock, Hot hand), up to three stars each, career ranks from Rookie to Legend.
- Ring run: five balls at every cage in turn on one clock, the streak carried from cage to cage, points plus a time bonus.
- Challenges: a link (?ch=…) carries your name, the round and the score; your friend's round-over screen settles it.
- Shared boards: `tools/scores-worker/worker.js` is a Cloudflare Worker ready to deploy; set BOARD_URL in game.js to switch the boards on.
