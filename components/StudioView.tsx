"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RecipeCard } from "@/components/RecipeCard";
import { snapTap } from "@/lib/color/extract";
import { recipeToPayload, solveRegions } from "@/lib/color/mix";
import { downscaleToWorking, runExtract } from "@/lib/color/run-extract";
import { rgbToHex } from "@/lib/color/rgb";
import { db, ensureSeeded } from "@/lib/db/schema";
import type {
  ExtractResult,
  MixRecipe,
  RegionPayload,
  Rgb,
  StoredColor,
} from "@/lib/types";

export function StudioView() {
  const [ready, setReady] = useState(false);
  const [paletteId, setPaletteId] = useState<string>("");
  const [status, setStatus] = useState("Pick a palette, then a reference.");
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [extract, setExtract] = useState<ExtractResult | null>(null);
  const [working, setWorking] = useState<ImageData | null>(null);
  const [jpeg, setJpeg] = useState<string | null>(null);
  const [recipes, setRecipes] = useState<MixRecipe[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [notesError, setNotesError] = useState<string | null>(null);
  const [flow, setFlow] = useState("");
  const [flowError, setFlowError] = useState<string | null>(null);
  const [flowBusy, setFlowBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void ensureSeeded().then(() => setReady(true));
  }, []);

  const palettes = useLiveQuery(() => db.palettes.toArray(), [ready]) ?? [];
  const colors = useLiveQuery(() => db.colors.toArray(), [ready]) ?? [];
  const colorMap = useMemo(
    () => new Map(colors.map((c) => [c.id, c])),
    [colors],
  );

  useEffect(() => {
    if (!paletteId && palettes[0]) setPaletteId(palettes[0].id);
  }, [paletteId, palettes]);

  const palette = palettes.find((p) => p.id === paletteId);
  const paletteColors: StoredColor[] = useMemo(
    () =>
      (palette?.colorIds ?? [])
        .map((id) => colorMap.get(id))
        .filter((c): c is StoredColor => Boolean(c)),
    [palette, colorMap],
  );

  const analyze = useCallback(
    async (bitmap: ImageBitmap, url: string) => {
      setBusy(true);
      setStatus("Finding washes…");
      setNotes("");
      setNotesError(null);
      setFlow("");
      setFlowError(null);
      setPreviewUrl(url);
      try {
        const { imageData, jpegDataUrl } = await downscaleToWorking(bitmap);
        setWorking(imageData);
        setJpeg(jpegDataUrl);
        const regions = await runExtract(imageData);
        setExtract(regions);
        setStatus("Mixing recipes…");
        const mixed = await solveRegions(regions.regions, paletteColors);
        setRecipes(mixed);
        setSelected(mixed[0]?.regionId ?? null);
        setStatus(
          `${regions.regions.length} washes · Mixbox recipes ready`,
        );
        void streamRoute(
          "/api/mix-notes",
          {
            paletteName: palette?.name ?? "Palette",
            allowedPaints: paletteColors.map(
              (c) => `${c.name} (${c.pigmentCodes.join(", ")})`,
            ),
            regions: toRegionPayloads(regions),
            recipes: mixed.map(recipeToPayload),
            imageDataUrl: jpegDataUrl,
          },
          (text) => setNotes(text),
        ).then(
          (text) => setNotes(text),
          (err: Error) => setNotesError(err.message),
        );
      } catch (error) {
        setStatus(
          error instanceof Error ? error.message : "Could not read that photo.",
        );
      } finally {
        setBusy(false);
        bitmap.close();
      }
    },
    [palette, paletteColors],
  );

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (paletteColors.length === 0) {
      setStatus("Add paints to this palette in Color Library first.");
      return;
    }
    const url = URL.createObjectURL(file);
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    await analyze(bitmap, url);
  }

  async function onStudyCard() {
    if (paletteColors.length === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const sky = ctx.createLinearGradient(0, 0, 0, 150);
    sky.addColorStop(0, "#9eb7d6");
    sky.addColorStop(1, "#c9d6e5");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 480, 170);
    ctx.fillStyle = "#6a8aa8";
    ctx.beginPath();
    ctx.moveTo(0, 170);
    ctx.lineTo(140, 110);
    ctx.lineTo(260, 165);
    ctx.lineTo(480, 130);
    ctx.lineTo(480, 190);
    ctx.lineTo(0, 190);
    ctx.fill();
    ctx.fillStyle = "#3d6a7a";
    ctx.fillRect(0, 188, 480, 90);
    ctx.fillStyle = "#4d3a2a";
    ctx.fillRect(0, 270, 480, 90);
    ctx.fillStyle = "#7a4a32";
    ctx.beginPath();
    ctx.moveTo(40, 360);
    ctx.lineTo(160, 250);
    ctx.lineTo(300, 360);
    ctx.fill();
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("blob"))),
        "image/jpeg",
        0.9,
      );
    });
    const file = new File([blob], "study.jpg", { type: "image/jpeg" });
    await onFile(file);
  }

  function onTap(event: React.MouseEvent<HTMLCanvasElement>) {
    if (!extract || !working) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width;
    const ny = (event.clientY - rect.top) / rect.height;
    const hit = snapTap(nx, ny, working, extract);
    if (!hit) return;
    setSelected(hit.region.id);
    void (async () => {
      const sampled = new Map<number, Rgb>(
        recipes.map((r) => [r.regionId, r.sampledRgb]),
      );
      sampled.set(hit.region.id, hit.sampledRgb);
      const mixed = await solveRegions(extract.regions, paletteColors, sampled);
      setRecipes(mixed);
    })();
  }

  async function onExpandFlow() {
    if (!extract || recipes.length === 0) return;
    setFlowBusy(true);
    setFlow("");
    setFlowError(null);
    try {
      const text = await streamRoute(
        "/api/expand-flow",
        {
          paletteName: palette?.name ?? "Palette",
          allowedPaints: paletteColors.map(
            (c) => `${c.name} (${c.pigmentCodes.join(", ")})`,
          ),
          regions: toRegionPayloads(extract),
          recipes: recipes.map(recipeToPayload),
          imageDataUrl: jpeg ?? undefined,
        },
        (chunk) => setFlow(chunk),
      );
      setFlow(text);
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : "Expand Flow failed");
    } finally {
      setFlowBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="block">
        <span className="text-xs uppercase tracking-wider text-ink-muted">
          Palette
        </span>
        <select
          className="mt-1 w-full rounded-2xl border border-rule bg-card px-3 text-base"
          value={paletteId}
          onChange={(e) => setPaletteId(e.target.value)}
        >
          {palettes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>

      <div className="flex gap-2">
        <button
          type="button"
          className="flex-1 rounded-2xl bg-ultramarine px-3 text-sm font-semibold text-card"
          onClick={() => fileRef.current?.click()}
          disabled={busy || paletteColors.length === 0}
        >
          {busy ? "Working…" : "Photo / camera"}
        </button>
        <button
          type="button"
          className="rounded-2xl border border-rule bg-card px-3 text-sm font-semibold"
          onClick={() => void onStudyCard()}
          disabled={busy || paletteColors.length === 0}
        >
          Study card
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </div>

      <p className="text-sm text-ink-muted">{status}</p>

      <Reference
        url={previewUrl}
        extract={extract}
        selected={selected}
        onTap={onTap}
      />

      {recipes.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl italic">Recipes</h2>
          {recipes.map((recipe) => (
            <RecipeCard
              key={recipe.regionId}
              recipe={recipe}
              region={extract?.regions.find((r) => r.id === recipe.regionId)}
              selected={selected === recipe.regionId}
              onSelect={() => setSelected(recipe.regionId)}
            />
          ))}
        </section>
      ) : null}

      {recipes.length > 0 ? (
        <section className="rounded-2xl border border-rule bg-card p-4 shadow-sm">
          <h2 className="font-display text-xl italic">Mix notes</h2>
          {notesError ? (
            <p className="mt-2 text-sm text-sienna">{notesError}</p>
          ) : (
            <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed">
              {notes || "Waiting for the notebook…"}
            </p>
          )}
        </section>
      ) : null}

      {recipes.length > 0 ? (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            className="rounded-2xl bg-sienna px-4 text-base font-semibold text-card"
            onClick={() => void onExpandFlow()}
            disabled={flowBusy}
          >
            {flowBusy ? "Writing Expand Flow…" : "Expand Flow"}
          </button>
          {flowError ? <p className="text-sm text-sienna">{flowError}</p> : null}
          {flow ? (
            <article className="rounded-2xl border border-rule bg-card p-4 shadow-sm">
              <h2 className="font-display text-xl italic">Expand Flow</h2>
              <div className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed">
                {flow}
              </div>
            </article>
          ) : null}
        </div>
      ) : null}

      <p className="text-center text-[11px] text-ink-muted">
        Pigment mixing by Mixbox / Secret Weapons · CC BY-NC
      </p>
    </div>
  );
}

function toRegionPayloads(result: ExtractResult): RegionPayload[] {
  return result.regions.map((r) => ({
    id: r.id,
    area: r.area,
    centroid: r.centroid,
    bbox: r.bbox,
    tag: r.tag,
    meanHex: rgbToHex(r.meanRgb),
    neighbors: r.neighborIds,
  }));
}

function Reference({
  url,
  extract,
  selected,
  onTap,
}: {
  url: string | null;
  extract: ExtractResult | null;
  selected: number | null;
  onTap: (event: React.MouseEvent<HTMLCanvasElement>) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !extract) return;
    const { width, height, labels } = extract;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const overlay = ctx.createImageData(width, height);
    for (let p = 0; p < labels.length; p++) {
      const id = labels[p];
      const x = p % width;
      const y = (p / width) | 0;
      const edge =
        (x + 1 < width && labels[p + 1] !== id) ||
        (y + 1 < height && labels[p + width] !== id);
      const i = p * 4;
      if (edge) {
        const hi = selected === id;
        overlay.data[i] = hi ? 122 : 42;
        overlay.data[i + 1] = hi ? 62 : 33;
        overlay.data[i + 2] = hi ? 46 : 24;
        overlay.data[i + 3] = 210;
      } else if (selected === id) {
        overlay.data[i] = 122;
        overlay.data[i + 1] = 62;
        overlay.data[i + 2] = 46;
        overlay.data[i + 3] = 55;
      }
    }
    ctx.putImageData(overlay, 0, 0);
  }, [extract, selected]);

  if (!url) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-dashed border-rule bg-paper-2 text-center text-sm text-ink-muted">
        Reference stays on this phone.
        <br />
        Tap the photo to snap a wash.
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-rule shadow-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Reference" className="block w-full" />
      <canvas
        ref={canvasRef}
        onClick={onTap}
        className="absolute inset-0 h-full w-full cursor-crosshair"
      />
    </div>
  );
}

async function streamRoute(
  path: string,
  body: unknown,
  onChunk?: (text: string) => void,
): Promise<string> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? `Request failed (${res.status})`);
  }
  if (!res.body) return "";
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onChunk?.(text);
  }
  return text;
}
