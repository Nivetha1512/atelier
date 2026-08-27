import type { Rgb } from "@/lib/types";

export function hexToRgb(hex: string): Rgb {
  const raw = hex.replace("#", "").trim();
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  const n = Number.parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(rgb: Rgb): string {
  return `#${rgb
    .map((c) => Math.round(clamp(c, 0, 255)).toString(16).padStart(2, "0"))
    .join("")}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function roundRgb(rgb: number[]): Rgb {
  return [
    Math.round(clamp(rgb[0] ?? 0, 0, 255)),
    Math.round(clamp(rgb[1] ?? 0, 0, 255)),
    Math.round(clamp(rgb[2] ?? 0, 0, 255)),
  ];
}
