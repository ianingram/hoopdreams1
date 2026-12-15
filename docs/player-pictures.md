# Test player pictures

These are made the same way as the Amenti Studios pictures: Midjourney prompts on the Prompt Desk, with takes sent through the Media Door.

1. **Faces first:** batch "Hoop Dreams: five test players, faces first" (tags `HD1-*`).
2. **Courtside next:** two shots per player, using the picked face as `--oref` (tags `HD2-*`).

Picked images are stored on the Media Door (`misc/hd-*`), and `src/data/testPlayers.js` points at them. Until a photo exists, the SVG avatar fills in.
