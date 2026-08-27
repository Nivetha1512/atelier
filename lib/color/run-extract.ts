"use client";

import { extractRegions, WORKING_DEFAULT } from "@/lib/color/extract";
import type { ExtractResult } from "@/lib/types";

export async function downscaleToWorking(
  source: ImageBitmap | HTMLImageElement,
  longEdge = WORKING_DEFAULT,
): Promise<{
  canvas: HTMLCanvasElement;
  imageData: ImageData;
  jpegDataUrl: string;
}> {
  const sw = source.width;
  const sh = source.height;
  const scale = longEdge / Math.max(sw, sh);
  const width = Math.max(1, Math.round(sw * Math.min(1, scale)));
  const height = Math.max(1, Math.round(sh * Math.min(1, scale)));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D unavailable");
  ctx.drawImage(source, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.72);
  return { canvas, imageData, jpegDataUrl };
}

export async function runExtract(imageData: ImageData): Promise<ExtractResult> {
  try {
    const worker = new Worker(new URL("./extract.worker.ts", import.meta.url), {
      type: "module",
    });
    return await new Promise<ExtractResult>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        worker.terminate();
        resolve(extractRegions(imageData));
      }, 10_000);
      worker.onmessage = (event: MessageEvent<ExtractResult>) => {
        window.clearTimeout(timer);
        worker.terminate();
        const data = event.data;
        resolve({
          ...data,
          labels:
            data.labels instanceof Int32Array
              ? data.labels
              : new Int32Array(Object.values(data.labels)),
        });
      };
      worker.onerror = () => {
        window.clearTimeout(timer);
        worker.terminate();
        resolve(extractRegions(imageData));
      };
      worker.postMessage({
        data: imageData.data,
        width: imageData.width,
        height: imageData.height,
      });
    });
  } catch {
    return extractRegions(imageData);
  }
}
