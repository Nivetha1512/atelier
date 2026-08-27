"use client";

import { rgbToHex } from "@/lib/color/rgb";
import type { MixRecipe, PaintableRegion } from "@/lib/types";

export function RecipeCard({
  recipe,
  region,
  selected,
  onSelect,
}: {
  recipe: MixRecipe;
  region?: PaintableRegion;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-2xl border p-3 text-left shadow-sm ${
        selected ? "border-sienna bg-card" : "border-rule bg-card/80"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-lg italic leading-tight">{recipe.label}</p>
          {region ? (
            <p className="mt-1 text-xs uppercase tracking-wide text-ink-muted">
              {region.tag} · {(region.area * 100).toFixed(0)}% of frame
            </p>
          ) : null}
        </div>
        <p className="shrink-0 text-xs text-ink-muted">ΔE {recipe.deltaE.toFixed(1)}</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Swatch hex={rgbToHex(recipe.sampledRgb)} label="Sampled" />
        <Swatch hex={rgbToHex(recipe.mixedRgb)} label="Mixed" />
      </div>
      <p className="pigment mt-2 text-xs text-ink-muted">
        {recipe.ingredients
          .map((i) => i.pigmentCodes.join(" + ") || i.name)
          .join(" · ")}
        {recipe.approximate ? " · approx." : ""}
      </p>
    </button>
  );
}

function Swatch({ hex, label }: { hex: string; label: string }) {
  return (
    <div>
      <div
        className="h-12 rounded-xl border border-rule"
        style={{ background: hex }}
        title={hex}
      />
      <p className="mt-1 text-[11px] uppercase tracking-wider text-ink-muted">
        {label} {hex}
      </p>
    </div>
  );
}
