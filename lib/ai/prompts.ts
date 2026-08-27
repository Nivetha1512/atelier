import type { RecipePayload, RegionPayload } from "@/lib/types";

export interface MixNotesRequest {
  paletteName: string;
  allowedPaints: string[];
  regions: RegionPayload[];
  recipes: RecipePayload[];
  imageDataUrl?: string;
}

const PAINT_RULES = `You are a watercolor instructor writing in a painter's notebook.

HARD RULES:
- You may ONLY name paints that appear in the allowed paints list or in the Mixbox recipes below.
- Never invent a brand, tube, or pigment. If it is not on the palette, it does not exist.
- Do not change Mixbox ratios, washes, or recipes. The solver already owns the math.
- Treat recipes as starting points to test on scrap paper, not spectrophotometer matches.
- Handling hints (granulation, staining, opacity) may be mentioned only for listed paints.
- Position tags (sky / water / foreground / passage) are hints; name the passage from the photo when you can.`;

export function mixNotesPrompt(req: MixNotesRequest): string {
  return `${PAINT_RULES}

Palette in use: ${req.paletteName}
Allowed paints:
${req.allowedPaints.map((p) => `- ${p}`).join("\n")}

Paintable regions (contiguous washes, not global color buckets):
${JSON.stringify(req.regions, null, 2)}

Mixbox recipes (do not alter):
${JSON.stringify(req.recipes, null, 2)}

Write a short mix-notes card for the whole study: 1–2 sentences of overall advice, then one compact bullet per region with the recipe label and a practical mixing / water note. No extra paints. No preamble.`;
}

export function expandFlowPrompt(req: MixNotesRequest): string {
  return `${PAINT_RULES}

Palette in use: ${req.paletteName}
Allowed paints:
${req.allowedPaints.map((p) => `- ${p}`).join("\n")}

Paintable regions:
${JSON.stringify(req.regions, null, 2)}

Mixbox recipes (do not alter):
${JSON.stringify(req.recipes, null, 2)}

Write an Expand Flow lesson: numbered layer cards a watercolor painter can follow wet-on-wet and glaze.
- Start with paper and large light washes (sky / water as SEPARATE washes if they are separate regions).
- Then mid forms, then darks and accents.
- Mention drying, granulation, staining, and opacity only for paints that are actually in a region's recipe.
- Each layer should name the region(s) and the exact recipe label.
- 5–8 layers. Notebook voice. No extra paints. No preamble.`;
}

export function visionMessages(text: string, imageDataUrl?: string) {
  if (!imageDataUrl) {
    return [{ role: "user" as const, content: text }];
  }
  const comma = imageDataUrl.indexOf(",");
  const meta = imageDataUrl.slice(0, Math.max(0, comma));
  const data = comma >= 0 ? imageDataUrl.slice(comma + 1) : imageDataUrl;
  const mediaType = meta.includes("image/png") ? "image/png" : "image/jpeg";
  return [
    {
      role: "user" as const,
      content: [
        { type: "text" as const, text },
        { type: "file" as const, mediaType, data },
      ],
    },
  ];
}
