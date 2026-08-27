"use client";

import { differenceCiede2000 } from "culori";
import { rgbToHex, roundRgb } from "@/lib/color/rgb";
import type {
  MixIngredient,
  MixRecipe,
  PaintableRegion,
  Rgb,
  StoredColor,
  WashStrength,
} from "@/lib/types";

const PAPER: Rgb = [250, 246, 238];
const WASHES: { wash: WashStrength; opacity: number }[] = [
  { wash: "light", opacity: 0.22 },
  { wash: "mid", opacity: 0.5 },
  { wash: "strong", opacity: 0.8 },
];
const TWO_RATIOS = [
  [1, 1],
  [2, 1],
  [3, 1],
  [1, 2],
  [1, 3],
];
const THREE_RATIOS = [
  [1, 1, 1],
  [2, 1, 1],
  [1, 2, 1],
  [1, 1, 2],
  [3, 1, 1],
  [1, 3, 1],
  [1, 1, 3],
  [2, 2, 1],
  [2, 1, 2],
  [1, 2, 2],
];

const deltaE = differenceCiede2000();

type MixboxApi = typeof import("mixbox").default;

let mixboxPromise: Promise<MixboxApi> | null = null;

function loadMixbox(): Promise<MixboxApi> {
  if (!mixboxPromise) {
    mixboxPromise = import("mixbox").then((mod) => mod.default);
  }
  return mixboxPromise;
}

function paintRgb(color: StoredColor): Rgb {
  return color.mixboxRgb ?? roundRgb(hexToRgb(color.hex));
}

function hexToRgb(hex: string): Rgb {
  const raw = hex.replace("#", "");
  const n = Number.parseInt(raw, 16);
  if (Number.isNaN(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function isWhite(color: StoredColor): boolean {
  return color.pigmentCodes.some((c) => c.toUpperCase().startsWith("PW"));
}

function toRgb(value: unknown): Rgb {
  if (Array.isArray(value) && value.length >= 3) {
    return roundRgb(value as number[]);
  }
  if (typeof value === "string") {
    const m = value.match(/\d+/g);
    if (m && m.length >= 3) {
      return roundRgb(m.slice(0, 3).map(Number));
    }
  }
  return [128, 128, 128];
}

function glaze(pigment: Rgb, opacity: number): Rgb {
  return roundRgb([
    pigment[0] * opacity + PAPER[0] * (1 - opacity),
    pigment[1] * opacity + PAPER[1] * (1 - opacity),
    pigment[2] * opacity + PAPER[2] * (1 - opacity),
  ]);
}

function rgbDeltaE(a: Rgb, b: Rgb): number {
  return (
    deltaE(
      { mode: "rgb", r: a[0] / 255, g: a[1] / 255, b: a[2] / 255 },
      { mode: "rgb", r: b[0] / 255, g: b[1] / 255, b: b[2] / 255 },
    ) ?? 100
  );
}

function mixLatent(
  mixbox: MixboxApi,
  latents: number[][],
  parts: number[],
): Rgb {
  const size = mixbox.LATENT_SIZE;
  const z = new Array<number>(size).fill(0);
  const sum = parts.reduce((a, b) => a + b, 0) || 1;
  for (let i = 0; i < latents.length; i++) {
    const w = parts[i] / sum;
    const latent = latents[i];
    for (let j = 0; j < size; j++) z[j] += w * latent[j];
  }
  return toRgb(mixbox.latentToRgb(z));
}

function combinations<T>(items: T[], k: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, acc: T[]) => {
    if (acc.length === k) {
      out.push([...acc]);
      return;
    }
    for (let i = start; i < items.length; i++) rec(i + 1, [...acc, items[i]]);
  };
  rec(0, []);
  return out;
}

function ratioLabel(parts: number[]): string {
  return parts.join(":");
}

function recipeLabel(
  colors: StoredColor[],
  parts: number[],
  wash: WashStrength,
): string {
  const names = colors.map((c) => c.name).join(" + ");
  if (wash === "body") return `${names}, ${ratioLabel(parts)}`;
  if (colors.length === 1) return `${names}, ${wash} wash`;
  return `${names}, ${ratioLabel(parts)}, ${wash} wash`;
}

function ingredientsOf(colors: StoredColor[], parts: number[]): MixIngredient[] {
  return colors.map((c, i) => ({
    colorId: c.id,
    name: c.name,
    parts: parts[i],
    pigmentCodes: c.pigmentCodes,
    mixboxApproximate: c.mixboxApproximate,
  }));
}

interface Candidate {
  colors: StoredColor[];
  parts: number[];
  wash: WashStrength;
  mixed: Rgb;
  masstone: Rgb;
  dE: number;
}

function consider(
  list: Candidate[],
  colors: StoredColor[],
  parts: number[],
  wash: WashStrength,
  mixed: Rgb,
  masstone: Rgb,
  target: Rgb,
) {
  list.push({
    colors,
    parts,
    wash,
    mixed,
    masstone,
    dE: rgbDeltaE(mixed, target),
  });
}

function bestOf(list: Candidate[]): Candidate | null {
  if (list.length === 0) return null;
  list.sort((a, b) => {
    const d = a.dE - b.dE;
    if (Math.abs(d) > 0.35) return d;
    if (a.colors.length !== b.colors.length) {
      return a.colors.length - b.colors.length;
    }
    return d;
  });
  return list[0];
}

export async function solveRegion(
  target: Rgb,
  regionId: number,
  palette: StoredColor[],
): Promise<MixRecipe> {
  const mixbox = await loadMixbox();
  const latentCache = new Map<string, number[]>();
  const latentOf = (c: StoredColor) => {
    let z = latentCache.get(c.id);
    if (!z) {
      z = mixbox.rgbToLatent(paintRgb(c));
      latentCache.set(c.id, z);
    }
    return z;
  };

  const candidates: Candidate[] = [];

  const trySet = (colors: StoredColor[], parts: number[]) => {
    const hasWhite = colors.some(isWhite);
    const masstone = mixLatent(
      mixbox,
      colors.map(latentOf),
      parts,
    );
    if (hasWhite) {
      consider(candidates, colors, parts, "body", masstone, masstone, target);
      return;
    }
    for (const { wash, opacity } of WASHES) {
      consider(
        candidates,
        colors,
        parts,
        wash,
        glaze(masstone, opacity),
        masstone,
        target,
      );
    }
  };

  for (const c of palette) trySet([c], [1]);

  for (const pair of combinations(palette, 2)) {
    for (const parts of TWO_RATIOS) trySet(pair, parts);
  }

  const best12 = bestOf(candidates);
  if (!best12 || best12.dE > 3.5) {
    const ranked = [...palette]
      .filter((c) => !isWhite(c) && !c.pigmentCodes.some((p) => p.startsWith("PBk")))
      .sort(
        (a, b) =>
          rgbDeltaE(paintRgb(a), target) - rgbDeltaE(paintRgb(b), target),
      )
      .slice(0, 6);
    for (const trio of combinations(ranked, 3)) {
      for (const parts of THREE_RATIOS) trySet(trio, parts);
    }
  }

  const best = bestOf(candidates);
  if (!best) {
    const fallback = palette[0];
    const rgb = paintRgb(fallback);
    return {
      regionId,
      ingredients: ingredientsOf([fallback], [1]),
      ratioLabel: "1",
      wash: "mid",
      sampledRgb: target,
      mixedRgb: glaze(rgb, 0.5),
      masstoneRgb: rgb,
      deltaE: rgbDeltaE(glaze(rgb, 0.5), target),
      approximate: fallback.mixboxApproximate,
      label: recipeLabel([fallback], [1], "mid"),
    };
  }

  return {
    regionId,
    ingredients: ingredientsOf(best.colors, best.parts),
    ratioLabel: ratioLabel(best.parts),
    wash: best.wash,
    sampledRgb: target,
    mixedRgb: best.mixed,
    masstoneRgb: best.masstone,
    deltaE: best.dE,
    approximate: best.colors.some((c) => c.mixboxApproximate),
    label: recipeLabel(best.colors, best.parts, best.wash),
  };
}

export async function solveRegions(
  regions: PaintableRegion[],
  palette: StoredColor[],
  sampled?: Map<number, Rgb>,
): Promise<MixRecipe[]> {
  if (palette.length === 0) return [];
  const recipes: MixRecipe[] = [];
  for (const region of regions) {
    const target = sampled?.get(region.id) ?? region.meanRgb;
    recipes.push(await solveRegion(target, region.id, palette));
  }
  return recipes;
}

export function recipeToPayload(recipe: MixRecipe) {
  return {
    regionId: recipe.regionId,
    label: recipe.label,
    ingredients: recipe.ingredients.map((i) => ({
      name: i.name,
      parts: i.parts,
      pigmentCodes: i.pigmentCodes,
    })),
    wash: recipe.wash,
    ratioLabel: recipe.ratioLabel,
    sampledHex: rgbToHex(recipe.sampledRgb),
    mixedHex: rgbToHex(recipe.mixedRgb),
    deltaE: recipe.deltaE,
  };
}

export { rgbToHex };
