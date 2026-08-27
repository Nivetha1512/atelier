export type Transparency = "transparent" | "semi-transparent" | "opaque";
export type Staining = "none" | "low" | "medium" | "high";
export type Temperature = "warm" | "cool" | "neutral";
export type RegionTag = "sky" | "water" | "foreground" | "passage";
export type WashStrength = "light" | "mid" | "strong" | "body";

export type Rgb = [number, number, number];
export type Lab = [number, number, number];

export interface StoredColor {
  id: string;
  name: string;
  brand: string;
  pigmentCodes: string[];
  hex: string;
  transparency: Transparency;
  granulating: boolean;
  staining: Staining;
  temperature: Temperature;
  /** Mixbox table RGB when a pigment-family analog exists. */
  mixboxRgb?: Rgb;
  /** True when there is no Mixbox analog; masstone is approximate. */
  mixboxApproximate: boolean;
}

export interface StoredPalette {
  id: string;
  name: string;
  brand: string;
  builtIn: boolean;
  colorIds: string[];
  factoryColorIds?: string[];
  extraSlots?: number;
}

export interface PaintableRegion {
  id: number;
  meanRgb: Rgb;
  meanLab: Lab;
  centroid: { x: number; y: number };
  bbox: { x: number; y: number; w: number; h: number };
  area: number;
  neighborIds: number[];
  tag: RegionTag;
}

export interface ExtractResult {
  width: number;
  height: number;
  labels: Int32Array;
  regions: PaintableRegion[];
}

export interface MixIngredient {
  colorId: string;
  name: string;
  parts: number;
  pigmentCodes: string[];
  mixboxApproximate: boolean;
}

export interface MixRecipe {
  regionId: number;
  ingredients: MixIngredient[];
  ratioLabel: string;
  wash: WashStrength;
  sampledRgb: Rgb;
  mixedRgb: Rgb;
  masstoneRgb: Rgb;
  deltaE: number;
  approximate: boolean;
  label: string;
}

export interface RecipePayload {
  regionId: number;
  label: string;
  ingredients: { name: string; parts: number; pigmentCodes: string[] }[];
  wash: WashStrength;
  ratioLabel: string;
  sampledHex: string;
  mixedHex: string;
  deltaE: number;
}

export interface RegionPayload {
  id: number;
  area: number;
  centroid: { x: number; y: number };
  bbox: { x: number; y: number; w: number; h: number };
  tag: RegionTag;
  meanHex: string;
  neighbors: number[];
}
