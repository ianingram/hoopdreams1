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

- Ball flight (`sim.js`): gravity, air drag per ball (mass, size, drag coefficient) and Magnus lift from spin — basketball backspin (~170 rpm, 52° release), soccer curl, football spiral (no swerve), serve topspin (~2,100 rpm), fastball backspin (~2,200 rpm). Shots are aimed with real flights; contacts with rim, board, rings and walls use friction that trades speed for spin. The HUD shows speed, arc and spin; the basketball shows its entry angle.
- Motions (`athletes.js`): built as a kinetic chain — planted feet (leg IK), pelvis turn first, trunk after (separation), then shoulder, elbow, wrist. The soccer kick has a run-up from the left, a plant foot beside the ball, backswing and follow-through; the throw, serve and pitch stride and land. Bones are reset to the clip pose each frame so bends never pile up.

- On foot (`avatar.js`, `moves.json`): you walk, jog and sprint round the ring (W A S D or arrows, Shift to sprint, Space to jump; a thumb stick on the left of a touch screen), the camera following over your shoulder. Step up to a cage and press E (or tap the prompt) to play it; afterwards you step back out in front of it. A new best or a five-in-a-row round ends with a little dance.
- The moves are from the Universal Animation Library by Quaternius (CC0 1.0, see UAL-LICENSE.txt), retargeted onto our player's skeleton by `tools/retarget/bake.js` (both rigs matched in a T-pose, then each bone's turn carried across). The gaits blend by speed on one shared step and play at the rate of his real speed.

- Casual kit (`outfits.js`): tees, a track top, sweatshirts, long sleeves, joggers, shorts, a cap and a headband, grown from the body's own skin and the jersey (pushed out along the normals, on the same bones and weights), so the clothes move exactly with the player. Each cage's player and you have their own look.
- Future city: glass towers between the platform and the painted skyline, floor after floor lit at night, light strips up the corners; the painting fades back by day; no floodlight poles on the platform.


## The future city is Midtown (30 Dec 2026)

Ian: "establish a 3d scene first and then paint it ... what we have is a city in the distance, but it's a sham." The painted band on a cylinder and the random towers are gone. The platform now hangs 170 m over Times Square, and round it stands Midtown as it really is: 17,214 buildings from NYC's 3-D Building Model out to 2.6 km (city/midtown.bin), with the facade pictures and night window masks from Moon Racer's Times Square, on the aerial picture of Midtown (city/ground.jpg, 6 km) and of the harbour (city/far.jpg, 19 km). The street canyons darken toward the pavement and the far walls settle into the haze. Credits: city/CREDITS.md. Next: render the plates from the ring (G.plate(true), G.fov(90)), paint over them, and project the painting back onto the buildings.

## The painted city (31 Dec 2026)

The 3D Midtown is now painted. Eight plates rendered from the platform (G.plate, G.fov(90), G.plateDepth for each plate's distance pass) were repainted with Gemini 3 Pro Image as "future Midtown": same towers and streets, glass and pale stone, roof gardens (Amenti-Readings hoop-dreams/storyboard/city-plates.json, run 52919555988). Each painting is projected back onto the buildings from the camera that took its plate. tools/city/platepose.py recovered those cameras (the first plates were shot while the orbit controls clamped and drifted the camera; G.look now holds it still). city/paint.jpg holds the eight paintings and city/paint-depth.png their distance passes plus the painted sky in blue, both 4 across and 2 down; city/paint.json holds the cameras. A wall takes paint only from plates that saw it. Walls no plate saw keep a paled facade. At dusk the paint warms with the low sun; at night it goes dark and its bright window grid lights in scattered bays.

## Painted skies (31 Dec 2026)

Ian: "we can use some sky and cloud painting." The sky dome now holds a painted 360-degree sky: the Cape's afternoon from Moon Racer (sky/afternoon.jpg, cape-sky-afternoon.jpg). Its clouds keep their painted shapes, and the active sky relights them by the ratio of the sky now to the venue's own day sky at each height, so dusk sets them glowing red and orange and night leaves them faint under the stars. The band turns so that its painted sun sits where the real sun is (the daylight passes the sun's bearing to the dome as saz). It's laid over the park, the ship and the Future city. tools/sky/cloudlayer.py, an attempt to pull the clouds out of a painting on their own, is kept for later.

## The active sky (31 Dec 2026)

Ian: "we have the active sky where the sun goes down and the sky changes colors, we can use this here." Outdoor venues now use Moon Racer's active sky (SKY_KF from grounds.html). The zenith colour, the horizon colour and the glow round the sun all follow the sun's real height over New York, and the glow gathers toward the sun itself, gold and rose low in the west at sunset. There's a sun disc as well. The painted clouds are relit by it: near the setting sun they burn orange, and on the far side they go dusky blue. Night is the deep near-black of the KF table, with the stars.

## The ship's rooftop garden (31 Dec 2026)

Ian: "build out the deck a little more, in a rooftop garden style ... orange trees, planters, double railings, on the edge of the ship." A timber planter with a lawn top now runs along the ship's edge, from the stern deckhouse round the bow. It holds orange trees every 4.5 m with shrubs between them. A second railing (top and middle rail) runs on its deck side, and the ship's own railing got a middle rail too, so the trees stand between two double rails. Festoon lights hang on poles along the inner rail and come on at dusk. Urns with clipped cypress stand round the pool and along the aft terrace. Models are planted as instanced meshes (plant() in venues.js: each part is one draw however many are planted). Credits: garden/CREDITS.md.

## Ringside seating (31 Dec 2026)

Ian: "around the ring itself we need seating and some small urns with fountain grass." Ten curved teak benches on steel frames (ringside.js) stand 2 m off the slab's edge, two to each gap between the cages. They flank the floodlight masts and face the ring, with their backs to the deck. Small stone urns (the garden's urn, its flowers left out) stand at the bench ends, holding fountain grass drawn in code: arching blades, dark green paling to straw, with soft pinkish plumes. It goes with the ring into every venue. The walker steps round the benches and urns.

## Luxury seating and cabanas (31 Dec 2026)

Ian: "these are park benches, this is a luxury ship, we can do better ... cabanas on the deck surrounding the circular platform behind the benches, about 10 feet." The ringside seats now come in two styles, and the venue picks one (ctx.ringside): the park keeps its teak park benches, while the ship, the city and the mall get curved banquettes. Each banquette has a teak plinth, deep white seat and back cushions, and navy, coral and sand throw cushions. On the ship, a ring of 21 cabanas, evenly spaced, stands 6 m behind the seats (moved back 10 ft and thinned by 10 at Ian's word), open toward the ring. Each has four teak posts, a white canvas canopy with a valance, curtains along the back and half the sides gathered at the front posts, and a teak daybed with a white mattress and cushions. A side table with a lantern lights at dusk. The pitching lane is left clear.

## The cruiser (1 Jan 2027)

Ian: "let's work on the cruiser we are on." The sports deck is now the top of a real cruise ship. The hull is lofted from the deck's outline down to a narrower, raked waterline 40 m below. Twelve decks of balconies run down its sides, with two rows of portholes, a gold line and navy boot-topping at the water. The bow is solid white with hawse pipes and the name. Eight lifeboats a side hang in davits halfway down. The superstructure aft has a glass-fronted lounge looking forward over the ring, with four decks of cabins stepping back above it, each with a terraced rail. On top sits a bridge with wraparound windows and wings spanning the ship, a radar mast with a turning scanner, and a raked red funnel with a hood and the HOOP DREAMS logo. On the sea there's a bow wave and a foaming V wake astern, and the pale cone "mountains" are gone, so it's open sea to the horizon.

## New York Harbor and the pool deck (1 Jan 2027)

Ian chose New York Harbor as the coast. The ship lies in the Upper Bay between Liberty and Governors Island with her bow NNE toward Lower Manhattan. The skyline, One World Trade Center among it, is 641 buildings from NYC's 3-D Building Model within 4.2 km; Brooklyn is to starboard, and the Statue of Liberty stands on her pedestal and Fort Wood's star off the port quarter. The ground is the aerial mosaic with its water cut away (harbor/, tools/harbor/bakeharbor.py), so the animated sea fills the bay and rivers. The pool deck now has teak sun loungers with cushions and rolled navy towels, parasols with navy fringes, and a water slide that spirals down from a white steel tower into the pool's forward end. Next is step 3, the paint run over 8 plates (about $1.10), once Ian has seen it.
