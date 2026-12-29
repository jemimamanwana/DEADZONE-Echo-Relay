// Colours and material kinds of the city. Pure data, no Lens Studio imports.
// A painted vertex carries its material in uv.y; the city shader turns that into concrete, glass, metal, asphalt and so on.
// Colours are display values of matte daylight paint. The shader squares them, lights them in linear space and tone-maps.
// The glasses add light to the room, so black is see-through: even the deepest tone keeps some light in it.
import type { RGB } from "./MeshData";

export const Kind = { Plaster: 0, Concrete: 1, Glass: 2, Metal: 3, Asphalt: 4, Leaf: 5, Water: 6, Paving: 7, Soil: 8, Roof: 9, Solar: 10, RoofMetal: 11 };
/** Added to the kind of anything that moves: the baked light map belongs to the ground plan, so moving things skip it. */
export const LOOSE = 32;

export const BASE: RGB = [0.24, 0.24, 0.25], STREET: RGB = [0.37, 0.375, 0.39], KERB: RGB = [0.58, 0.575, 0.56], PAVE: RGB = [0.53, 0.52, 0.50];
export const OFFICE: RGB = [0.56, 0.565, 0.57], STONE: RGB = [0.66, 0.62, 0.55], IVORY: RGB = [0.80, 0.79, 0.76], OCHRE: RGB = [0.62, 0.52, 0.41];
export const CLAY: RGB = [0.53, 0.38, 0.31], METAL: RGB = [0.60, 0.62, 0.64], RIB: RGB = [0.30, 0.31, 0.33], GLASS: RGB = [0.20, 0.25, 0.29];
export const LEAF: RGB = [0.40, 0.44, 0.28], TRUNK: RGB = [0.37, 0.31, 0.26], GRASS: RGB = [0.43, 0.44, 0.29], DRY: RGB = [0.60, 0.53, 0.40], SOLAR: RGB = [0.19, 0.22, 0.30];
export const LINE: RGB = [0.72, 0.72, 0.69], ROOF: RGB = [0.50, 0.50, 0.49], SHEET: RGB = [0.52, 0.55, 0.57], TILE: RGB = [0.52, 0.36, 0.29], EARTH: RGB = [0.56, 0.49, 0.40];
export const WARM: RGB[] = [[1, 0.76, 0.46], [1, 0.82, 0.58], [1, 0.72, 0.42], [0.94, 0.74, 0.50], [0.80, 0.60, 0.38]];
export const PALE: RGB = [0.80, 0.97, 1];

const KINDS = new Map<RGB, number>([
  [BASE, Kind.Concrete], [STREET, Kind.Asphalt], [KERB, Kind.Concrete], [PAVE, Kind.Paving], [OFFICE, Kind.Concrete], [METAL, Kind.Metal], [RIB, Kind.Metal],
  [GLASS, Kind.Glass], [LEAF, Kind.Leaf], [GRASS, Kind.Soil], [DRY, Kind.Soil], [EARTH, Kind.Soil], [SOLAR, Kind.Solar], [ROOF, Kind.Roof], [SHEET, Kind.RoofMetal], [TILE, Kind.RoofMetal],
]);
/** Named colours know what they are made of. Anything mixed on the spot is painted plaster unless told otherwise. */
export const kindOf = (c: RGB): number => KINDS.get(c) || Kind.Plaster;

/** Where the baked light map lies over the city, in cm. tools/bake-light.mts and the shader use the same numbers. */
export const MAP = { x: -30.5, z: -31, w: 61, d: 45, low: -0.5, high: 15.5 };
