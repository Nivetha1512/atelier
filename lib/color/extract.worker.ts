/// <reference lib="webworker" />
import { extractRegions } from "@/lib/color/extract";
import type { ExtractResult } from "@/lib/types";

addEventListener("message", (event: MessageEvent<{ data: Uint8ClampedArray; width: number; height: number }>) => {
  const { data, width, height } = event.data;
  const result: ExtractResult = extractRegions({ data, width, height });
  self.postMessage({
    width: result.width,
    height: result.height,
    labels: result.labels,
    regions: result.regions,
  });
});
