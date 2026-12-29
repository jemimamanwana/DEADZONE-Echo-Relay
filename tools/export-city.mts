import { writeFileSync } from "node:fs";
import { buildCity } from "../Assets/Scripts/CityPlan.ts";
const { solid, pools } = buildCity();
writeFileSync(process.argv[2], JSON.stringify({ solid: { verts: solid.verts, idx: solid.idx }, pools: { verts: pools.verts, idx: pools.idx } }));
