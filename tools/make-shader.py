"""Puts tools/shader/city.glsl into Assets/Materials/CityShader.graphShader (pixel stage) and wires its two textures."""
import re, sys
G = "Assets/Materials/CityShader.graphShader"
src = open(G, encoding="utf8").read()
code = open("tools/shader/city.glsl", encoding="utf8").read().rstrip("\n")
if "--stages" in sys.argv:
    # Profiling build: extra.z above 1 stops the shader early, so PerfProbe can price each part. Never ship it.
    def cut(before, line):
        global code
        assert code.count(before) == 1, before
        code = code.replace(before, line + "\n" + before)
    code = code.replace("if (in_extra.z > 0.5)", "if (in_extra.z > 1.5 && in_extra.z < 2.5) result = vec4(c.rgb * (0.5 + 0.5 * n.y), 1.0);\n\telse if (in_extra.z > 0.5 && in_extra.z < 1.5)")
    code = code.replace("if (isWindow > 0.5)\n", "if (in_extra.z > 2.5 && in_extra.z < 3.5) color = albedo * light;\n\t\telse if (isWindow > 0.5 && in_extra.z > 3.5 && in_extra.z < 4.5) color = albedo * light;\n\t\telse if (isWindow > 0.5)\n", 1)
    cut("\t\tfloat level = step(0.5, n.y);", "\t\tif (in_extra.z > 4.5 && in_extra.z < 5.5) kind = 0.0;")
    code = code.replace("x = (x * (2.51", "if (in_extra.z < 5.5) x = (x * (2.51")
body = "\n".join("            " + l if l else "" for l in code.split("\n"))
src = re.sub(r"(        Code:\n          ClassType1: TEXT\n          String: \|-\n).*?(?=\n        CustomCodeNodeAsset:)", lambda m: m.group(1) + body, src, flags=re.S)
src = src.replace('          ItemIndex: 0\n          ItemList: "Vertex : Pixel"', '          ItemIndex: 1\n          ItemList: "Vertex : Pixel"')
def tex(n, level, name, title, y):
    return f"""    Node{n}:
      DependencyIndex: {level}
      LevelID: {level}
      NodeCount: 0
      NodeType: 1
      Ports:
        DepthMap:
          Variable: false
        ExtraOutputs:
          Variable: false
        Group:
          String: ""
        ScriptName:
          String: {name}
        SortIndex:
          Variable: 2
        Texture:
          ClassType2: TEXTURE_OBJECT_2D
          IOType: 1
        Title:
          String: {title}
        Tooltip:
          String: ""
      PositionX: -313
      PositionY: {y}
      TemplateID: nodes_inputs_parameters_texture2d_object
      Title1: Texture 2D Object Parameter
      Title2: {title}
"""
if "ScriptName:\n          String: lightMap" not in src:
    src = src.replace("    Node2:\n", tex(12, 12, "lightMap", "Light map", 456) + tex(13, 13, "grainMap", "Grain", 596) + "    Node2:\n", 1)
    link = lambda port, lv: f"        {port}:\n          ClassType2: TEXTURE_OBJECT_2D\n          Connection0:\n            NodeLevelID: {lv}\n            PortID: Texture\n"
    src = src.replace("        in_zones:\n", link("in_light", 12) + link("in_grain", 13) + "        in_zones:\n", 1)
open(G, "w", encoding="utf8", newline="\n").write(src)
print("shader written,", len(code.split("\n")), "lines")
