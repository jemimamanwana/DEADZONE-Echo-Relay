"""Builds test-only copies of the city shader in Assets/Profiling, one material each, for PerfProbe to compare in one session.
Usage: python tools/perf/variants.py 1=path.glsl 2=path.glsl ...   (slots 1 to 6)"""
import re, sys, time, uuid, os
template = open("Assets/Materials/CityShader.graphShader", encoding="utf8").read()
def inject(code):
    body = "\n".join("            " + l if l else "" for l in code.rstrip("\n").split("\n"))
    return re.sub(r"(        Code:\n          ClassType1: TEXT\n          String: \|-\n).*?(?=\n        CustomCodeNodeAsset:)", lambda m: m.group(1) + body, template, flags=re.S)
slots = [a.split("=", 1) for a in sys.argv[1:]]
for n, path in slots: open(f"Assets/Profiling/V{n}.graphShader", "w", encoding="utf8", newline="\n").write(inject(open(path, encoding="utf8").read()))
mat = open("Assets/Materials/City.mat", encoding="utf8").read()
for n, _ in slots:
    m = f"Assets/Profiling/V{n}.mat"
    if os.path.exists(m): continue
    for _ in range(60):
        if os.path.exists(f"Assets/Profiling/V{n}.graphShader.meta"): break
        time.sleep(0.5)
    ref = re.search(r"ShaderGraph: !<reference> (\S+)", open(f"Assets/Profiling/V{n}.graphShader.meta").read())[1]
    ids = re.findall(r"!<(?:Material|PassInfo)/([0-9a-f-]+)>", mat); s = mat
    for i in ids: s = s.replace(i, str(uuid.uuid4()))
    s = re.sub(r"  Pass: !<reference> \S+", f"  Pass: !<reference> {ref}", s)
    open(m, "w", encoding="utf8", newline="\n").write(s)
print("variants written:", ", ".join(n for n, _ in slots))
