"""Reads a Lens Studio Preview .pftrace without any extra software. Usage: python tools/perf/trace.py file.pftrace [slices to list]
Per thread: total and self time of each slice name, per frame. A frame is one 'Scene Update' (or the most regular top slice)."""
import sys, collections
def varint(b, i):
    r = s = 0
    while True:
        c = b[i]; i += 1; r |= (c & 127) << s; s += 7
        if c < 128: return r, i
def fields(b):
    i, n = 0, len(b)
    while i < n:
        k, i = varint(b, i); f, w = k >> 3, k & 7
        if w == 0: v, i = varint(b, i)
        elif w == 1: v = int.from_bytes(b[i:i+8], "little"); i += 8
        elif w == 2: l, i = varint(b, i); v = b[i:i+l]; i += l
        elif w == 5: v = int.from_bytes(b[i:i+4], "little"); i += 4
        else: raise ValueError(w)
        yield f, v
names, tracks, parent, default, clock = {}, {}, {}, {}, {}
events = []
for f, p in fields(open(sys.argv[1], "rb").read()):
    if f != 1: continue
    d = collections.defaultdict(list)
    for k, v in fields(p): d[k].append(v)
    seq = d[10][0] if d[10] else 0
    if d[41] or (d[13] and d[13][0] & 1): 
        for k in [k for k in names if k[0] == seq]: del names[k]
    for x in d[12]:
        for k, v in fields(x):
            if k == 2: e = dict(fields(v)); names[seq, e[1]] = e[2].decode("utf8", "replace")
    for x in d[59]:
        for k, v in fields(x):
            if k == 11:
                for a, u in fields(v):
                    if a == 11: default[seq] = u
    for x in d[60]:
        e = dict(fields(x)); nm = e.get(2, b"")
        if 4 in e: nm = dict(fields(e[4])).get(5, b"") or nm
        tracks[e.get(1, 0)] = nm.decode("utf8", "replace") if isinstance(nm, bytes) else str(nm); parent[e.get(1, 0)] = e.get(5)
    ts = d[8][0] if d[8] else 0
    if d[58] and d[58][0] >= 64: clock[seq] = ts = clock.get(seq, 0) + ts
    for x in d[11]:
        e = dict(fields(x)); nm = e[23].decode() if 23 in e else names.get((seq, e.get(10)), "?")
        events.append((ts, e.get(9, 0), e.get(11, default.get(seq, 0)), nm))
events.sort(key=lambda e: e[0])
span = (events[-1][0] - events[0][0])
stacks = collections.defaultdict(list); tot = collections.defaultdict(lambda: [0, 0, 0])
for ts, ty, tr, nm in events:
    if ty == 1: stacks[tr].append([nm, ts, 0])
    elif ty == 2 and stacks[tr]:
        n, t0, kids = stacks[tr].pop(); dur = ts - t0
        a = tot[tr, n]; a[0] += dur; a[1] += dur - kids; a[2] += 1
        if stacks[tr]: stacks[tr][-1][2] += dur
top = int(sys.argv[2]) if len(sys.argv) > 2 else 25
by = collections.defaultdict(list)
for (tr, n), a in tot.items(): by[tr].append((n, *a))
unit = 1e6 if span > 1e9 else 1e3
sec = span / unit / 1000
frames = max([a[2] for (tr, n), a in tot.items() if n in ("Scene Update", "Scene::Update")] or [0]) or round(sec * 20)
print(f"{len(events)} events, {sec:.1f} s, {frames} frames = {frames/sec:.1f} fps, {1000*sec/frames:.1f} ms per frame")
for tr, l in sorted(by.items(), key=lambda t: -sum(x[2] for x in t[1])):
    busy = sum(x[2] for x in l) / unit / frames
    if busy < 0.3: continue
    print(f"\n== {tracks.get(tr) or hex(tr)}: busy {busy:.2f} ms/frame")
    for n, t, s, c in sorted(l, key=lambda x: -x[2])[:top]: 
        if s / unit / frames >= 0.05: print(f"  self {s/unit/frames:6.2f}  total {t/unit/frames:6.2f}  x{c/frames:5.1f}  {n[:90]}")
