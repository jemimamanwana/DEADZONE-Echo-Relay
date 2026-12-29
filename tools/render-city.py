"""Offline look at the city geometry with CityShader's lighting maths. NOT a Lens Studio capture.
Usage: python tools/render-city.py mesh.json out.png [power per district, 5 numbers]"""
import json, sys, zlib, struct
import numpy as np
W, H = 1100, 800
d = json.load(open(sys.argv[1])); powers = [float(x) for x in sys.argv[3:8]] or [1]*5
img = np.zeros((H, W, 3)); zb = np.full((H, W), 1e9)
eye = np.array([0, 31, 62.]); target = np.array([0, 3, -2.]); f = target-eye; f /= np.linalg.norm(f)
r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f); S = 1500
def shade(p, n, c, uv, extra_z):
    zone = np.floor(uv[:, 0]+.0005).astype(int); order = np.clip(uv[:, 0]-zone, 0, .95); pw = np.array(powers+[sum(powers[1:])/4])[np.clip(zone, 0, 5)]
    lit = np.clip((pw*1.05-order)/.05, 0, 1); lit = lit*lit*(3-2*lit)
    dot = lambda *v: np.maximum(n@np.array(v), 0)
    light = np.array([.42, .48, .60]) + np.outer(dot(-.40, .75, .53), [.75, .82, 1]) + np.outer(dot(.86, .20, -.47), [.10, .34, .42])
    light += np.outer(pw*.55*(1-n[:, 1]*.6), [.55, .34, .14])
    k = np.clip(pw/.8, 0, 1); light *= (.42+.58*k*k*(3-2*k))[:, None]
    e = (c[:, 3] > .5)[:, None]; off = c[:, :3]*.07+[.035, .055, .085]
    out = np.where(e, off+(c[:, :3]-off)*lit[:, None], c[:, :3]*light)
    return c[:, :3]*lit[:, None] if extra_z else out
def draw(m, add):
    v = np.array(m["verts"]).reshape(-1, 12); q = v[:, :3]-eye; z = q@f; x = W/2+S*(q@r)/z; y = H/2-S*(q@u)/z
    col = shade(v[:, :3], v[:, 3:6], v[:, 6:10], v[:, 10:12], add)
    for a, b, c in np.array(m["idx"]).reshape(-1, 3):
        X, Y, Z = x[[a, b, c]], y[[a, b, c]], z[[a, b, c]]
        area = (X[1]-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(Y[1]-Y[0])
        if area >= 0: continue  # back face
        x0, x1 = max(0, int(X.min())), min(W-1, int(X.max())+1); y0, y1 = max(0, int(Y.min())), min(H-1, int(Y.max())+1)
        if x0 > x1 or y0 > y1: continue
        gx, gy = np.meshgrid(np.arange(x0, x1+1)+.5, np.arange(y0, y1+1)+.5)
        w1 = ((gx-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(gy-Y[0]))/area; w2 = ((X[1]-X[0])*(gy-Y[0])-(gx-X[0])*(Y[1]-Y[0]))/area; w0 = 1-w1-w2
        depth = w0*Z[0]+w1*Z[1]+w2*Z[2]; s = np.s_[y0:y1+1, x0:x1+1]
        hit = (w0 >= 0) & (w1 >= 0) & (w2 >= 0) & (depth < zb[s])
        if not hit.any(): continue
        rgb = w0[..., None]*col[a]+w1[..., None]*col[b]+w2[..., None]*col[c]
        if add: img[s][hit] += rgb[hit]
        else: img[s][hit] = rgb[hit]; zb[s][hit] = depth[hit]
draw(d["solid"], False); draw(d["pools"], True)
raw = b"".join(b"\0"+row.tobytes() for row in (np.clip(img, 0, 1)*255).astype(np.uint8))
chunk = lambda t, b: struct.pack(">I", len(b))+t+b+struct.pack(">I", zlib.crc32(t+b))
open(sys.argv[2], "wb").write(b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 2, 0, 0, 0))+chunk(b"IDAT", zlib.compress(raw))+chunk(b"IEND", b""))
