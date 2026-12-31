# The painted city, joined (30 Dec 2026). Eight plates were rendered from the projector (0, 8, 0) at yaws 0, 45, ... 315
# degrees (0 = north = -z, turning east), vertical field 90 degrees, 720 x 1080; each was repainted (Gemini 3 Pro Image) and
# its distance pass kept (G.plateDepth). This joins them on a cylinder round the projector, the way the game samples it:
#   u = yaw / 360,  v from h = dy / |dxz| in [-HM, HM] (top row h = HM)
# paint.jpg: the paintings feathered together; depth.png: red and green the log distance (20 m .. 20 km) of the plate
# nearest its centre at each pixel, 0 where the plate saw sky.
import sys, math, numpy as np
from PIL import Image
PAINT, DEPTH, OUT = sys.argv[1], sys.argv[2], sys.argv[3]     # paint pattern with {i}, depth pattern with {i}, out dir
W, HM = 8192, 0.92; H = int(round(W / (2 * math.pi) * 2 * HM)); H -= H % 2
TX, TY = 720 / 1080, 1.0       # tan of the half fields: horizontal, vertical
def cyl(w, h):
    u = (np.arange(w) + .5) / w * 2 * math.pi; hh = HM - (np.arange(h) + .5) / h * 2 * HM
    return np.meshgrid(u, hh)
def join(w, h, load, mode):
    th, hh = cyl(w, h); acc = None; wsum = np.zeros((h, w)); best = np.full((h, w), -1.0); out_d = None
    for i in range(8):
        a = i * math.pi / 4; z = np.cos(th - a); x = np.sin(th - a)
        ok = z > 0.05; px = np.where(ok, x / np.where(ok, z, 1) / TX, 9); py = np.where(ok, hh / np.where(ok, z, 1) / TY, 9)
        ok &= (np.abs(px) < 1) & (np.abs(py) < 1)
        img = load(i); ih, iw = img.shape[:2]
        col = np.clip(((px + 1) / 2 * iw).astype(int), 0, iw - 1); row = np.clip(((1 - py) / 2 * ih).astype(int), 0, ih - 1)
        s = img[row, col]; wgt = np.where(ok, np.clip(1 - np.abs(px), 0, 1) ** 2, 0)
        if mode == 'paint':
            acc = s * wgt[..., None] if acc is None else acc + s * wgt[..., None]; wsum += wgt
        else:
            take = wgt > best; best = np.where(take, wgt, best)
            out_d = s if out_d is None else np.where(take[..., None], s, out_d)
    if mode == 'paint': return acc / np.maximum(wsum, 1e-6)[..., None]
    return out_d
def lp(i):   # each painting is scaled to the plate it was painted from
    return np.asarray(Image.open(PAINT.format(i=i)).convert('RGB').resize((720, 1080), Image.LANCZOS)).astype(np.float32)
def ld(i): return np.asarray(Image.open(DEPTH.format(i=i)).convert('RGB'))
p = join(W, H, lp, 'paint'); Image.fromarray(np.clip(p, 0, 255).astype(np.uint8)).save(OUT + '/paint.jpg', quality=86)
dw, dh = 4096, H // 2
d = join(dw, dh, ld, 'depth'); d[..., 2] = 0; Image.fromarray(d.astype(np.uint8)).save(OUT + '/depth.png', optimize=True)
print('paint', W, H, 'depth', dw, dh, 'HM', HM)
