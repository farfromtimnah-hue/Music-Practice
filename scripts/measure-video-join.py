# Measures how the last frame of arrival.mp4 lines up with the first frames of
# to-piano.mp4, in the shared 1312 by 672 rectangle the preview page uses.
# Prints the CSS correction used for .imo-video-b in src/immersive/opening.css.
# Needs ffmpeg, numpy and opencv. Run: python3 scripts/measure-video-join.py
import cv2, numpy as np, glob, os, subprocess, tempfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "immersive")
W, H = 1312, 672
tmp = tempfile.mkdtemp(prefix="join-")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(ROOT, "arrival.mp4"), "-vf", "select=gte(n\\,181)", "-vsync", "0", os.path.join(tmp, "a_%02d.png")], check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(ROOT, "to-piano.mp4"), "-vf", "select=lt(n\\,8)", "-vsync", "0", os.path.join(tmp, "b_%02d.png")], check=True)
A = sorted(glob.glob(tmp + "/a_*.png")); B = sorted(glob.glob(tmp + "/b_*.png"))
ld = lambda p: cv2.resize(cv2.imread(p), (W, H), interpolation=cv2.INTER_CUBIC)
sift = cv2.SIFT_create(12000, contrastThreshold=0.02)
feats = lambda im: sift.detectAndCompute(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), None)
def pairs(fa, fb):
    (ka, da), (kb, db) = fa, fb
    m = cv2.BFMatcher().knnMatch(da, db, k=2)
    good = [x for x, y in m if x.distance < 0.75 * y.distance]
    return np.float32([ka[g.queryIdx].pt for g in good]), np.float32([kb[g.trainIdx].pt for g in good])
fa = feats(ld(A[-1]))
print("last frame of arrival.mp4 against frames of to-piano.mp4 (pixels of 1312 by 672)")
for i in range(0, 5):
    pa, pb = pairs(fa, feats(ld(B[i])))
    M, inl = cv2.estimateAffine2D(pa, pb, ransacReprojThreshold=1.2, maxIters=20000, confidence=0.999)
    k = inl.ravel() > 0; x, y, u, v = pa[k, 0], pa[k, 1], pb[k, 0], pb[k, 1]
    sx, tx = np.polyfit(x, u, 1); sy, ty = np.polyfit(y, v, 1)
    print(f"  frame {i}: scale x {sx:.5f} y {sy:.5f}  offset x {tx:+.2f} y {ty:+.2f}  corners move up to "
          f"{max(np.hypot(tx, ty), np.hypot(sx*W+tx-W, sy*H+ty-H)):.1f} px  ({k.sum()} matched points)")
    print(f"           css: translate({-tx/sx/W*100:.4f}%, {-ty/sy/H*100:.4f}%) scale({1/sx:.5f}, {1/sy:.5f})")
