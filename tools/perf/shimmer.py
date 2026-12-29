"""Shimmer: how much the picture flickers when the camera moves 0.2 mm, beyond what a still camera shows.
python tools/perf/shimmer.py still1.png still2.png moved.png   (same Preview, same moment of the game)"""
import sys, cv2, numpy as np
a, b, m = (cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2GRAY).astype(np.float32) for p in sys.argv[1:4])
h, w = a.shape
# Take the honest sub-pixel shift out first, so plain sliding of the picture is not counted as flicker.
flow = cv2.calcOpticalFlowFarneback(np.uint8(a), np.uint8(m), None, 0.5, 3, 41, 3, 7, 1.5, 0)
gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
back = cv2.remap(m, gx + flow[..., 0], gy + flow[..., 1], cv2.INTER_CUBIC)
still, moved = np.abs(a - b), np.abs(a - back)
rows = {"whole city": (0.30, 0.80, 0.18, 0.82), "river band": (0.36, 0.43, 0.20, 0.80), "plaza paving": (0.46, 0.60, 0.40, 0.60)}
for name, (y0, y1, x0, x1) in rows.items():
    r = slice(int(y0 * h), int(y1 * h)), slice(int(x0 * w), int(x1 * w)); quiet = still[r] < 6
    print(f"{name:13s} still {still[r].mean():.3f}  moved {moved[r][quiet].mean():.3f} levels; flickering pixels (>8 levels) still {(still[r] > 8).mean() * 100:.2f}%  moved {(moved[r][quiet] > 8).mean() * 100:.2f}%")
