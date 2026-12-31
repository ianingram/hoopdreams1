# The future city's ground truth (30 Dec 2026, Ian: "establish a 3d scene first and then paint it ... what we have is a
# city in the distance, but it's a sham"). The platform hangs over Times Square; round it stands Midtown as it really is:
# New York City's 3-D Building Model (NYC Office of Technology and Innovation, LoD2 from the 2014 aerial survey), cut into
# columns for Moon Racer's Times Square mission (moon-racer grounds/nyc/city.json). This keeps every building within
# R metres and packs it small; under it the ground is the Sentinel-2 cloudless 2016 mosaic by EOX (CC BY 4.0) with the
# streets from OpenStreetMap (ODbL) drawn on it.
#   midtown.bin: int32 count, then per building: uint8 skin, uint8 n, uint16 height (dm), int16 lift (dm), n x (int16 e, int16 n) in dm
#   ground.jpg: 2048 px square, +-G metres round the court, north up; far.jpg: 1024 px square, +-F metres
import json, math, struct, sys
from PIL import Image, ImageDraw, ImageFilter
B = sys.argv[1]; OUT = sys.argv[2]
R, CLEAR, G, F = 2600.0, 44.0, 3000.0, 9500.0
LAT0, LON0 = 40.758902, -73.985101
MLAT, MLON = 111132.0, 111320.0 * math.cos(math.radians(LAT0))
J = json.load(open(B + '/nyc-city.json'))
rows = [(r[0], r[1], 0.0, r[2:]) for r in J['p']] + [(r[0], r[1], r[2], r[3:]) for r in J.get('f', [])]
out = bytearray(); kept = 0
for sk, h, lift, pts in rows:
    xs, ns = pts[0::2], pts[1::2]; cx, cn = sum(xs) / len(xs), sum(ns) / len(ns)
    if math.hypot(cx, cn) > R: continue
    if min(math.hypot(x, n) for x, n in zip(xs, ns)) < CLEAR - 8 or math.hypot(cx, cn) < CLEAR: continue   # room for the platform
    if len(xs) > 255: continue
    out += struct.pack('<BBHh', sk, len(xs), max(0, min(65535, round(h * 10))), round(lift * 10))
    for x, n in zip(xs, ns): out += struct.pack('<hh', max(-32767, min(32767, round(x * 10))), max(-32767, min(32767, round(n * 10))))
    kept += 1
open(OUT + '/midtown.bin', 'wb').write(struct.pack('<i', kept) + out)
print('buildings', kept, 'bytes', len(out))

def merc(lat): return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
def crop(img, bounds, half, size):   # bounds N, S, W, E of a Web-Mercator picture; a north-up square of +-half metres
    N, S, W, E = bounds; w, h = img.size
    def px(e, n):
        lat, lon = LAT0 + n / MLAT, LON0 + e / MLON
        return ((lon - W) / (E - W) * w, (merc(N) - merc(lat)) / (merc(N) - merc(S)) * h)
    (x0, y0), (x1, y1) = px(-half, half), px(half, -half)
    return img.transform((size, size), Image.EXTENT, (x0, y0, x1, y1), Image.BICUBIC)
close = Image.open(B + '/close.jpg').convert('RGB')
g = crop(close, [40.797177, 40.663973, -74.091797, -73.916016], G, 2048)
# the streets on it: roadway asphalt, the crossings' paint left to the painting
S = json.load(open(B + '/streets.json')); d = ImageDraw.Draw(g, 'RGBA'); k = 2048 / (2 * G)
P = lambda e, n: ((e + G) * k, (G - n) * k)
for r in S['road']:
    pts = [P(e, n) for e, n in r['p']]
    if len(pts) > 1: d.line(pts, fill=(58, 60, 64, 150), width=max(1, round(r['w'] * k)))
g = g.filter(ImageFilter.UnsharpMask(2, 60, 2))
g.save(OUT + '/ground.jpg', quality=84)
near = Image.open(B + '/near.jpg').convert('RGB')
crop(near, [40.84706, 40.580585, -74.179688, -73.828125], F, 1024).save(OUT + '/far.jpg', quality=82)
print('ground', G, 'far', F)
