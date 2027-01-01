# New York Harbor for the cruise ship (1 Jan 2027, Ian chose "New York Harbor" as the coast to sail past). The ship lies
# in the Upper Bay between Liberty Island and Governors Island, bow to the north, Lower Manhattan ahead. Around it:
# NYC's 3-D Building Model within R metres (Lower Manhattan, Brooklyn Heights, Governors, Ellis and Liberty islands), and
# the ground from the same aerial mosaic as the city, its water cut away so the game's own sea shows through.
#   harbor.bin: as midtown.bin, but coordinates relative to the ship in fifths of a metre (e east, n north)
#   harbor-ground.jpg: 2048 px square, +-G m round the ship, north up; harbor-land.png: its land mask (black on the water)
import json, math, struct, sys, numpy as np
from PIL import Image, ImageFilter
B, OUT = sys.argv[1], sys.argv[2]
SE, SN, R, G = -3800.0, -7500.0, 4200.0, 6000.0
LAT0, LON0 = 40.758902, -73.985101; MLAT, MLON = 111132.0, 111320.0 * math.cos(math.radians(LAT0))
J = json.load(open(B + '/nyc-city.json'))
rows = [(r[0], r[1], 0.0, r[2:]) for r in J['p']] + [(r[0], r[1], r[2], r[3:]) for r in J.get('f', [])]
out = bytearray(); kept = 0
for sk, h, lift, pts in rows:
    xs, ns = [x - SE for x in pts[0::2]], [n - SN for n in pts[1::2]]
    cx, cn = sum(xs) / len(xs), sum(ns) / len(ns)
    if math.hypot(cx, cn) > R or len(xs) > 255: continue
    if math.hypot(cx + SE + 5012, cn + SN + 7700) < 120: continue   # Liberty's pedestal and fort: the game builds them (they came out as an office block)
    out += struct.pack('<BBHh', sk, len(xs), max(0, min(65535, round(h * 10))), round(lift * 10))
    for x, n in zip(xs, ns): out += struct.pack('<hh', round(x * 5), round(n * 5))
    kept += 1
open(OUT + '/harbor.bin', 'wb').write(struct.pack('<i', kept) + out); print('buildings', kept, len(out))
def merc(lat): return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
img = Image.open(B + '/close.jpg').convert('RGB'); N, S, W, E = 40.797177, 40.663973, -74.091797, -73.916016; w, h = img.size
def px(e, n):
    lat, lon = LAT0 + (n + SN) / MLAT, LON0 + (e + SE) / MLON
    return ((lon - W) / (E - W) * w, (merc(N) - merc(lat)) / (merc(N) - merc(S)) * h)
(x0, y0), (x1, y1) = px(-G, G), px(G, -G)
g = img.transform((2048, 2048), Image.EXTENT, (x0, y0, x1, y1), Image.BICUBIC)
a = np.asarray(g).astype(np.float32) / 255
# water: darker and bluer than the land; outside the picture (black) counts as water too
lum = a @ np.array([0.3, 0.59, 0.11], np.float32)
# water: smooth (little texture at the scale of streets and roofs) and grey-green; outside the picture (black) is water too
import cv2
mu = cv2.blur(lum, (11, 11)); sd = np.sqrt(np.maximum(cv2.blur(lum * lum, (11, 11)) - mu * mu, 0))
green = (a[..., 1] >= a[..., 0] - 0.01) & (np.abs(a[..., 2] - a[..., 1]) < 0.06)
water = ((sd < 0.035) & green & (lum < 0.42)) | (lum < 0.02)
water = cv2.morphologyEx(water.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
water = cv2.morphologyEx(water, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)).astype(bool)
# keep only big water bodies (the bay and rivers), so a smooth roof or a car park stays land
n, lab, st, _ = cv2.connectedComponentsWithStats(water.astype(np.uint8), 8)
keep = np.zeros(n, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] > 4000; water = keep[lab]
# and the boats out on the bay (small specks of 'land') go back to water; islands (Liberty, Ellis, Governors) stay
n, lab, st, _ = cv2.connectedComponentsWithStats((~water).astype(np.uint8), 8)
small = np.zeros(n, bool); small[1:] = st[1:, cv2.CC_STAT_AREA] < 2500; water = water | small[lab]
m = Image.fromarray((~water * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))
g.save(OUT + '/harbor-ground.jpg', quality=84); m.resize((1024, 1024), Image.BILINEAR).save(OUT + '/harbor-land.png', optimize=True); print('land', round(float(1 - water.mean()), 3))
