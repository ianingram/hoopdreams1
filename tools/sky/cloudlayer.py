# The city's painted clouds (31 Dec 2026, Ian: "we can use some sky and cloud painting"). The painted sky over Times Square
# (Moon Racer sites/nyc/sky.jpg, a 360-degree band) keeps only its clouds here, without the sky's colour, so the game's
# active sky lights them: dawn, noon, dusk and night all fall on the same clouds.
#   R  how lit the cloud is (bright tops 1, shaded bases 0)    G  how dense    B  0
# The band's horizon is row HZ; each row is 360/W degrees, as across.
import sys, numpy as np, cv2
SRC, OUT, HZ = sys.argv[1], sys.argv[2], int(sys.argv[3])
a = cv2.cvtColor(cv2.imread(SRC), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
h, w = a.shape[:2]; a = a[:HZ]
lum = a @ np.array([0.3, 0.59, 0.11], np.float32)
mx, mn = a.max(2), a.min(2); sat = (mx - mn) / np.maximum(mx, 1e-3)
# the clear sky round each pixel: the saturated (blue) pixels, spread by a wide normalized blur, so the sky's own
# gradient (lighter toward the painted sun, hazier near the horizon) is not mistaken for cloud
csat_r = np.percentile(sat, 92, axis=1)
skym = (sat > csat_r[:, None] * 0.82).astype(np.float32)
K = (0, 0); SG = 60
nb = lambda x: cv2.GaussianBlur(x * skym, K, SG) / np.maximum(cv2.GaussianBlur(skym, K, SG), 1e-3)
csat, clum = nb(sat), nb(lum)
d2 = np.clip((csat - sat) / np.maximum(csat * 0.5, 0.04), 0, 1)
d1 = np.clip((lum - clum) / np.maximum(1 - clum, 0.05) * 2.2, 0, 1)
dens = np.clip((np.maximum(d2 * 0.85 + d1 * 0.3, d1) - 0.12) / 0.88, 0, 1)
dens = cv2.GaussianBlur(dens, (3, 3), 0)
lo = np.percentile(lum[dens > .5], 5) if (dens > .5).any() else 0.5
lit = np.clip((lum - lo) / max(1e-3, 1 - lo), 0, 1)
out = np.clip(np.dstack([lit, dens, np.zeros_like(lit)]), 0, 1)
cv2.imwrite(OUT, cv2.cvtColor((out * 255 + .5).astype(np.uint8), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_PNG_COMPRESSION, 9])
print(OUT, out.shape, 'mean density', round(float(dens.mean()), 3))
