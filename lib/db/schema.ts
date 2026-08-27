"use client";

import Dexie, { type EntityTable } from "dexie";
import {
  COTMAN_FACTORY_COLORS,
  COTMAN_PALETTE,
  COTMAN_PALETTE_ID,
} from "@/lib/palettes/cotman-travel-tin-12";
import {
  DS_FACTORY_COLORS,
  DS_PALETTE,
} from "@/lib/palettes/daniel-smith-split-primary";
import type { StoredColor, StoredPalette } from "@/lib/types";

export class AtelierDB extends Dexie {
  colors!: EntityTable<StoredColor, "id">;
  palettes!: EntityTable<StoredPalette, "id">;

  constructor() {
    super("atelier");
    this.version(1).stores({
      colors: "id, brand, name",
      palettes: "id, name, builtIn",
    });
  }
}

export const db = new AtelierDB();

const FACTORY_COLORS = [...COTMAN_FACTORY_COLORS, ...DS_FACTORY_COLORS];
const FACTORY_PALETTES = [COTMAN_PALETTE, DS_PALETTE];

export async function ensureSeeded(): Promise<void> {
  const count = await db.palettes.count();
  if (count > 0) return;
  await db.transaction("rw", db.colors, db.palettes, async () => {
    await db.colors.bulkAdd(FACTORY_COLORS);
    await db.palettes.bulkAdd(FACTORY_PALETTES);
  });
}

export async function resetCotmanFactory(): Promise<void> {
  await db.transaction("rw", db.colors, db.palettes, async () => {
    await db.colors.bulkPut(COTMAN_FACTORY_COLORS);
    const palette = await db.palettes.get(COTMAN_PALETTE_ID);
    if (!palette) {
      await db.palettes.add({ ...COTMAN_PALETTE });
      return;
    }
    await db.palettes.put({
      ...palette,
      name: COTMAN_PALETTE.name,
      brand: COTMAN_PALETTE.brand,
      builtIn: true,
      extraSlots: 12,
      factoryColorIds: [...COTMAN_PALETTE.factoryColorIds!],
      colorIds: [...COTMAN_PALETTE.factoryColorIds!],
    });
  });
}

export async function addPalette(name: string, brand: string): Promise<string> {
  const id = crypto.randomUUID();
  await db.palettes.add({
    id,
    name: name.trim() || "Untitled palette",
    brand: brand.trim() || "Custom",
    builtIn: false,
    colorIds: [],
  });
  return id;
}

export async function addColorToPalette(
  paletteId: string,
  color: Omit<StoredColor, "id">,
): Promise<string> {
  const id = crypto.randomUUID();
  await db.transaction("rw", db.colors, db.palettes, async () => {
    await db.colors.add({ ...color, id });
    const palette = await db.palettes.get(paletteId);
    if (!palette) throw new Error("Palette not found");
    await db.palettes.put({
      ...palette,
      colorIds: [...palette.colorIds, id],
    });
  });
  return id;
}

export async function updateColor(color: StoredColor): Promise<void> {
  await db.colors.put(color);
}

export async function removeColorFromPalette(
  paletteId: string,
  colorId: string,
): Promise<void> {
  await db.transaction("rw", db.colors, db.palettes, async () => {
    const palette = await db.palettes.get(paletteId);
    if (!palette) return;
    await db.palettes.put({
      ...palette,
      colorIds: palette.colorIds.filter((id) => id !== colorId),
    });
    const stillUsed = await db.palettes
      .filter((p) => p.colorIds.includes(colorId))
      .count();
    const factory = palette.factoryColorIds?.includes(colorId);
    if (!stillUsed && !factory) {
      await db.colors.delete(colorId);
    }
  });
}
