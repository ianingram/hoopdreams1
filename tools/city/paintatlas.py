# The painted city's atlases (30 Dec 2026): the eight paintings (each scaled to 1024 x 1536) and the eight distance passes
# rendered from the cameras platepose.py recovered (each halved to 360 x 540), four across and two down, plus paint.json
# with each plate's camera (position, forward, right; the plates are level) and focal length in plate pixels.
import sys, json, numpy as np, cv2
from PIL import Image
PAINT, DEPTH, POSES, OUT = sys.argv[1:5]
P = json.load(open(POSES)); pw, ph, dw, dh = 1024, 1536, 720, 1080
A = Image.new('RGB', (pw * 4, ph * 2)); D = Image.new('RGB', (dw * 4, dh * 2))
for i in range(8):
    c, r = i % 4, i // 4
    A.paste(Image.open(PAINT.format(i=i)).convert('RGB').resize((pw, ph), Image.LANCZOS), (c * pw, r * ph))
    # the painted sky: flooded from the top of the painting; its pixels go in the blue channel so the game lays no
    # paint there (where the painter's skyline differs from the buildings, the sky would land on a wall)
    small = cv2.cvtColor(np.asarray(Image.open(PAINT.format(i=i)).convert('RGB').resize((dw, dh), Image.LANCZOS)), cv2.COLOR_RGB2BGR)
    mask = np.zeros((dh + 2, dw + 2), np.uint8)
    for x in range(0, dw, 12): cv2.floodFill(small.copy(), mask, (x, 1), 0, (5, 5, 5), (5, 5, 5), cv2.FLOODFILL_FIXED_RANGE * 0 | 4 | cv2.FLOODFILL_MASK_ONLY | (1 << 8))
    sky = mask[1:-1, 1:-1] > 0
    dep = np.asarray(Image.open(DEPTH.format(i=i)).convert('RGB').resize((dw, dh), Image.NEAREST)).copy(); dep[..., 2] = np.where(sky, 255, 0)
    D.paste(Image.fromarray(dep), (c * dw, r * dh))
    print(i, 'sky', round(sky.mean(), 3))
A.save(OUT + '/paint.jpg', quality=85); D.save(OUT + '/paint-depth.png', optimize=True)
plates = []
for q in P:
    R = np.array(q['R']); plates.append({'pos': [round(x, 3) for x in q['pos']], 'fwd': [round(x, 5) for x in R[2]], 'right': [round(x, 5) for x in R[0]]})
json.dump({'plates': plates, 'f': P[0].get('f', 540), 'w': 720, 'h': 1080}, open(OUT + '/paint.json', 'w'), indent=1)
print('atlas', A.size, 'depth', D.size)
