# Where each painted plate's camera really stood (30 Dec 2026). The first plates were rendered while the orbit controls
# still clamped the camera within 90 m of its target and the walk camera drifted it toward the avatar, so they were not
# taken from (0, 8, 0). The paintings follow those plates, so their cameras are recovered here: features in each old
# plate are matched to the exact re-render from (0, 8, 0) (whose distance pass gives each pixel's 3D point), and the
# old camera's pose is solved from those points (fov 90 vertical, 720 x 1080). Writes poses.json: per plate the
# position and the world-to-camera rotation, ready for the game's projector.
import sys, json, math, numpy as np, cv2
OLD, REF, REFD, OUT = sys.argv[1:5]    # patterns with {i}
W, H = 720, 1080; f = (H / 2) / math.tan(math.radians(45)); K = np.array([[f, 0, W / 2], [0, f, H / 2], [0, 0, 1.0]])
def cam_basis(d):   # three.js camera looking along d with world up y: right, up, back(=-forward)
    fwd = np.array(d, float); fwd /= np.linalg.norm(fwd); right = np.cross(fwd, [0, 1, 0]); right /= np.linalg.norm(right); up = np.cross(right, fwd); return right, up, fwd
orb = cv2.SIFT_create(6000); bf = cv2.BFMatcher(cv2.NORM_L2)
poses = []
for i in range(8):
    a = i * math.pi / 4; d = [math.sin(a), 0, -math.cos(a)]; C = np.array([0, 8, 0.0]); right, up, fwd = cam_basis(d)
    old = cv2.imread(OLD.format(i=i), 0); ref = cv2.imread(REF.format(i=i), 0); dep = cv2.imread(REFD.format(i=i))[..., ::-1].astype(float)
    k1, d1 = orb.detectAndCompute(old, None); k2, d2 = orb.detectAndCompute(ref, None)
    m = [p for p, q in bf.knnMatch(d1, d2, k=2) if p.distance < 0.75 * q.distance]
    obj, img = [], []
    for mm in m:
        u, v = k2[mm.trainIdx].pt; px = dep[int(v), int(u)]; t = (px[0] + px[1] / 255) / 255
        if px[0] == 0 and px[1] == 0: continue
        dist = 20 * 1000 ** t; x = (u - W / 2) / f; y = -(v - H / 2) / f
        ray = fwd + x * right + y * up; ray /= np.linalg.norm(ray); obj.append(C + ray * dist); img.append(k1[mm.queryIdx].pt)
    obj = np.array(obj, np.float64); img = np.array(img, np.float64)
    # OpenCV camera: x right, y down, z forward. Initial guess: the exact camera
    R0 = np.array([right, -up, fwd]); rv0, _ = cv2.Rodrigues(R0); G0 = np.array([0, 6.6, 0]) - fwd * 10.4; tv0 = -R0 @ G0   # the drift seen on most plates: ~10 m back, 1.4 m down
    ok, rv, tv, inl = cv2.solvePnPRansac(obj, img, K, None, rv0.copy(), tv0.copy(), True, 4000, 2.0, 0.999)
    R, _ = cv2.Rodrigues(rv); pos = (-R.T @ tv).ravel(); fw = R[2]
    print(i, len(obj), 0 if inl is None else len(inl), 'pos', pos.round(2), 'fwd', fw.round(3))
    poses.append({'pos': pos.tolist(), 'R': R.tolist(), 'n': 0 if inl is None else int(len(inl))})
json.dump(poses, open(OUT, 'w'), indent=1)
