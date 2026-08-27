import { labDeltaE, rgbToLab } from "@/lib/color/lab";
import { slic } from "@/lib/color/slic";
import type {
  ExtractResult,
  Lab,
  PaintableRegion,
  RegionTag,
  Rgb,
} from "@/lib/types";

export const WORKING_MIN = 320;
export const WORKING_MAX = 480;
export const WORKING_DEFAULT = 400;

const MAX_REGIONS = 12;
const BASE_DE = 9;
const LOOSE_DE = 14.5;
const LONG_BORDER = 10;

export function clampWorkingEdge(longEdge: number): number {
  return Math.min(WORKING_MAX, Math.max(WORKING_MIN, Math.round(longEdge)));
}

export function extractRegions(image: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}): ExtractResult {
  const { width, height, data } = image;
  const n = width * height;
  const lab = new Float32Array(n * 3);
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    const L = rgbToLab(data[i], data[i + 1], data[i + 2]);
    lab[p * 3] = L[0];
    lab[p * 3 + 1] = L[1];
    lab[p * 3 + 2] = L[2];
  }

  const k = Math.round(
    Math.min(400, Math.max(200, (n / 380) | 0)),
  );
  let labels = slic(lab, width, height, {
    k,
    compactness: 16,
    iterations: 10,
  });
  labels = splitDisconnected(labels, width, height);
  labels = ragMerge(labels, lab, width, height);
  labels = splitDisconnected(labels, width, height);
  labels = absorbSpecks(labels, lab, width, height);
  labels = capRegionCount(labels, lab, width, height, MAX_REGIONS);
  labels = compactLabels(labels);

  const regions = regionStats(labels, data, lab, width, height);
  return { width, height, labels, regions };
}

export function snapTap(
  nx: number,
  ny: number,
  image: { data: Uint8ClampedArray; width: number; height: number },
  result: ExtractResult,
  radius = 5,
): { region: PaintableRegion; sampledRgb: Rgb } | null {
  const x = Math.min(result.width - 1, Math.max(0, Math.round(nx * result.width)));
  const y = Math.min(
    result.height - 1,
    Math.max(0, Math.round(ny * result.height)),
  );
  const regionId = result.labels[y * result.width + x];
  const region = result.regions.find((r) => r.id === regionId);
  if (!region) return null;

  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  const x0 = Math.max(0, x - radius);
  const x1 = Math.min(result.width - 1, x + radius);
  const y0 = Math.max(0, y - radius);
  const y1 = Math.min(result.height - 1, y + radius);
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      if (result.labels[py * result.width + px] !== regionId) continue;
      const i = (py * image.width + px) * 4;
      r += image.data[i];
      g += image.data[i + 1];
      b += image.data[i + 2];
      count += 1;
    }
  }
  const sampledRgb: Rgb =
    count > 0
      ? [Math.round(r / count), Math.round(g / count), Math.round(b / count)]
      : region.meanRgb;
  return { region, sampledRgb };
}

function splitDisconnected(
  labels: Int32Array,
  width: number,
  height: number,
): Int32Array {
  const n = labels.length;
  const out = new Int32Array(n).fill(-1);
  const stack = new Int32Array(n);
  let next = 0;
  for (let i = 0; i < n; i++) {
    if (out[i] !== -1) continue;
    const orig = labels[i];
    let top = 0;
    stack[top++] = i;
    out[i] = next;
    while (top > 0) {
      const p = stack[--top];
      const x = p % width;
      const y = (p / width) | 0;
      const neighbors = [
        x > 0 ? p - 1 : -1,
        x < width - 1 ? p + 1 : -1,
        y > 0 ? p - width : -1,
        y < height - 1 ? p + width : -1,
      ];
      for (const q of neighbors) {
        if (q >= 0 && out[q] === -1 && labels[q] === orig) {
          out[q] = next;
          stack[top++] = q;
        }
      }
    }
    next += 1;
  }
  return out;
}

class UnionFind {
  parent: Int32Array;
  sumL: Float64Array;
  sumA: Float64Array;
  sumB: Float64Array;
  count: Float64Array;

  constructor(k: number, means: Lab[], counts: number[]) {
    this.parent = new Int32Array(k);
    this.sumL = new Float64Array(k);
    this.sumA = new Float64Array(k);
    this.sumB = new Float64Array(k);
    this.count = new Float64Array(k);
    for (let i = 0; i < k; i++) {
      this.parent[i] = i;
      this.sumL[i] = means[i][0] * counts[i];
      this.sumA[i] = means[i][1] * counts[i];
      this.sumB[i] = means[i][2] * counts[i];
      this.count[i] = counts[i];
    }
  }

  find(x: number): number {
    let r = x;
    while (this.parent[r] !== r) r = this.parent[r];
    while (this.parent[x] !== x) {
      const p = this.parent[x];
      this.parent[x] = r;
      x = p;
    }
    return r;
  }

  mean(x: number): Lab {
    const r = this.find(x);
    const c = this.count[r] || 1;
    return [this.sumL[r] / c, this.sumA[r] / c, this.sumB[r] / c];
  }

  union(a: number, b: number): boolean {
    let ra = this.find(a);
    let rb = this.find(b);
    if (ra === rb) return false;
    if (this.count[ra] < this.count[rb]) {
      const t = ra;
      ra = rb;
      rb = t;
    }
    this.parent[rb] = ra;
    this.sumL[ra] += this.sumL[rb];
    this.sumA[ra] += this.sumA[rb];
    this.sumB[ra] += this.sumB[rb];
    this.count[ra] += this.count[rb];
    return true;
  }

  roots(): number {
    let n = 0;
    for (let i = 0; i < this.parent.length; i++) {
      if (this.find(i) === i) n += 1;
    }
    return n;
  }
}

function ragMerge(
  labels: Int32Array,
  lab: Float32Array,
  width: number,
  height: number,
): Int32Array {
  const { k, means, counts, borders } = adjacency(labels, lab, width, height);
  if (k <= MAX_REGIONS) return labels;
  const uf = new UnionFind(k, means, counts);

  const edges = [...borders.entries()]
    .map(([key, len]) => {
      const [i, j] = key.split("-").map(Number);
      return { i, j, len, dE: labDeltaE(means[i], means[j]) };
    })
    .sort((a, b) => a.dE - b.dE);

  for (const e of edges) {
    const a = uf.find(e.i);
    const b = uf.find(e.j);
    if (a === b) continue;
    const dE = labDeltaE(uf.mean(a), uf.mean(b));
    const thresh = e.len >= LONG_BORDER ? LOOSE_DE : BASE_DE;
    if (dE < thresh) uf.union(a, b);
  }

  const mapped = new Int32Array(labels.length);
  for (let p = 0; p < labels.length; p++) {
    mapped[p] = uf.find(labels[p]);
  }
  return compactLabels(mapped);
}

function capRegionCount(
  labels: Int32Array,
  lab: Float32Array,
  width: number,
  height: number,
  max: number,
): Int32Array {
  let current = labels;
  for (let guard = 0; guard < 80; guard++) {
    const { k, means, counts, borders } = adjacency(
      current,
      lab,
      width,
      height,
    );
    if (k <= max) return current;
    let bestKey = "";
    let best = Infinity;
    for (const [key] of borders) {
      const [i, j] = key.split("-").map(Number);
      const d = labDeltaE(means[i], means[j]);
      if (d < best) {
        best = d;
        bestKey = key;
      }
    }
    if (!bestKey) return current;
    const [a, b] = bestKey.split("-").map(Number);
    const uf = new UnionFind(k, means, counts);
    uf.union(a, b);
    const mapped = new Int32Array(current.length);
    for (let p = 0; p < current.length; p++) mapped[p] = uf.find(current[p]);
    current = compactLabels(mapped);
  }
  return current;
}

function absorbSpecks(
  labels: Int32Array,
  lab: Float32Array,
  width: number,
  height: number,
): Int32Array {
  const n = labels.length;
  const minArea = Math.max(18, 0.004 * n);
  let current = labels;
  for (let pass = 0; pass < 6; pass++) {
    const { k, means, counts, borders } = adjacency(
      current,
      lab,
      width,
      height,
    );
    const remap = new Int32Array(k);
    for (let i = 0; i < k; i++) remap[i] = i;
    let changed = false;
    for (let i = 0; i < k; i++) {
      if (counts[i] >= minArea) continue;
      let best = i;
      let bestD = Infinity;
      for (const [key] of borders) {
        const [a, b] = key.split("-").map(Number);
        if (a !== i && b !== i) continue;
        const other = a === i ? b : a;
        if (counts[other] < minArea && counts[other] <= counts[i]) continue;
        const d = labDeltaE(means[i], means[other]);
        if (d < bestD) {
          bestD = d;
          best = other;
        }
      }
      if (best !== i) {
        remap[i] = best;
        changed = true;
      }
    }
    if (!changed) break;
    const next = new Int32Array(n);
    for (let p = 0; p < n; p++) next[p] = remap[current[p]];
    current = compactLabels(next);
  }
  return current;
}

function adjacency(
  labels: Int32Array,
  lab: Float32Array,
  width: number,
  height: number,
) {
  let max = 0;
  for (let i = 0; i < labels.length; i++) if (labels[i] > max) max = labels[i];
  const k = max + 1;
  const sums = new Float64Array(k * 3);
  const counts = new Array<number>(k).fill(0);
  const borders = new Map<string, number>();

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const id = labels[p];
      counts[id] += 1;
      sums[id * 3] += lab[p * 3];
      sums[id * 3 + 1] += lab[p * 3 + 1];
      sums[id * 3 + 2] += lab[p * 3 + 2];
      if (x + 1 < width) bump(id, labels[p + 1]);
      if (y + 1 < height) bump(id, labels[p + width]);
    }
  }

  const means: Lab[] = [];
  for (let i = 0; i < k; i++) {
    const c = counts[i] || 1;
    means.push([sums[i * 3] / c, sums[i * 3 + 1] / c, sums[i * 3 + 2] / c]);
  }
  return { k, means, counts, borders };

  function bump(a: number, b: number) {
    if (a === b) return;
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    borders.set(key, (borders.get(key) ?? 0) + 1);
  }
}

function compactLabels(labels: Int32Array): Int32Array {
  const map = new Map<number, number>();
  let next = 0;
  const out = new Int32Array(labels.length);
  for (let i = 0; i < labels.length; i++) {
    let id = map.get(labels[i]);
    if (id === undefined) {
      id = next++;
      map.set(labels[i], id);
    }
    out[i] = id;
  }
  return out;
}

function regionStats(
  labels: Int32Array,
  data: Uint8ClampedArray,
  lab: Float32Array,
  width: number,
  height: number,
): PaintableRegion[] {
  const { k, means, counts, borders } = adjacency(labels, lab, width, height);
  const rgbSum = new Float64Array(k * 3);
  const cx = new Float64Array(k);
  const cy = new Float64Array(k);
  const minX = new Float64Array(k).fill(width);
  const minY = new Float64Array(k).fill(height);
  const maxX = new Float64Array(k).fill(-1);
  const maxY = new Float64Array(k).fill(-1);
  const n = width * height;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const id = labels[p];
      const i = p * 4;
      rgbSum[id * 3] += data[i];
      rgbSum[id * 3 + 1] += data[i + 1];
      rgbSum[id * 3 + 2] += data[i + 2];
      cx[id] += x;
      cy[id] += y;
      if (x < minX[id]) minX[id] = x;
      if (y < minY[id]) minY[id] = y;
      if (x > maxX[id]) maxX[id] = x;
      if (y > maxY[id]) maxY[id] = y;
    }
  }

  const neighborMap = new Map<number, Set<number>>();
  for (const key of borders.keys()) {
    const [a, b] = key.split("-").map(Number);
    if (!neighborMap.has(a)) neighborMap.set(a, new Set());
    if (!neighborMap.has(b)) neighborMap.set(b, new Set());
    neighborMap.get(a)!.add(b);
    neighborMap.get(b)!.add(a);
  }

  const regions: PaintableRegion[] = [];
  for (let id = 0; id < k; id++) {
    const c = counts[id] || 1;
    const meanRgb: Rgb = [
      Math.round(rgbSum[id * 3] / c),
      Math.round(rgbSum[id * 3 + 1] / c),
      Math.round(rgbSum[id * 3 + 2] / c),
    ];
    const centroid = { x: cx[id] / c / width, y: cy[id] / c / height };
    const area = c / n;
    const meanLab = means[id];
    regions.push({
      id,
      meanRgb,
      meanLab,
      centroid,
      bbox: {
        x: minX[id] / width,
        y: minY[id] / height,
        w: (maxX[id] - minX[id] + 1) / width,
        h: (maxY[id] - minY[id] + 1) / height,
      },
      area,
      neighborIds: [...(neighborMap.get(id) ?? [])],
      tag: tagRegion(centroid, meanLab, area),
    });
  }

  return regions;
}

function tagRegion(
  centroid: { x: number; y: number },
  lab: Lab,
  area: number,
): RegionTag {
  const cool = lab[2] < -6;
  if (centroid.y < 0.38 && cool) return "sky";
  if (centroid.y > 0.62 && cool && area > 0.04) return "water";
  if (centroid.y > 0.55 && area > 0.1) return "foreground";
  return "passage";
}
