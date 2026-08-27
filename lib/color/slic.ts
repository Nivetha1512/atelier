/**
 * Compact SLIC superpixels in CIELAB + (x, y).
 * Local 2S × 2S search — linear in pixel count. No OpenCV.
 */

export interface SlicOptions {
  /** Target cluster count (~200–400). */
  k: number;
  /** Compactness m — mid range so regions follow edges without becoming a grid. */
  compactness?: number;
  iterations?: number;
}

export function slic(
  lab: Float32Array,
  width: number,
  height: number,
  options: SlicOptions,
): Int32Array {
  const n = width * height;
  const kTarget = Math.max(4, Math.min(options.k, n));
  const compactness = options.compactness ?? 16;
  const iterations = options.iterations ?? 10;
  const S = Math.max(2, Math.sqrt(n / kTarget));
  const step = Math.max(2, Math.round(S));

  const centers: number[] = [];
  const gridY: number[] = [];
  const gridX: number[] = [];
  for (let y = Math.floor(step / 2); y < height; y += step) gridY.push(y);
  for (let x = Math.floor(step / 2); x < width; x += step) gridX.push(x);
  if (gridY.length === 0) gridY.push(Math.floor(height / 2));
  if (gridX.length === 0) gridX.push(Math.floor(width / 2));

  for (const y of gridY) {
    for (const x of gridX) {
      const p = perturb(lab, width, height, x, y);
      const i = (p.y * width + p.x) * 3;
      centers.push(lab[i], lab[i + 1], lab[i + 2], p.x, p.y);
    }
  }

  const nClusters = centers.length / 5;
  const labels = new Int32Array(n).fill(-1);
  const dist = new Float32Array(n);
  const invS = 1 / S;
  const m = compactness;

  for (let it = 0; it < iterations; it++) {
    dist.fill(1e30);
    for (let c = 0; c < nClusters; c++) {
      const o = c * 5;
      const cL = centers[o];
      const cA = centers[o + 1];
      const cB = centers[o + 2];
      const cx = centers[o + 3];
      const cy = centers[o + 4];
      const y0 = Math.max(0, Math.floor(cy - S));
      const y1 = Math.min(height, Math.ceil(cy + S));
      const x0 = Math.max(0, Math.floor(cx - S));
      const x1 = Math.min(width, Math.ceil(cx + S));
      for (let y = y0; y < y1; y++) {
        const dy = y - cy;
        const row = y * width;
        for (let x = x0; x < x1; x++) {
          const p = row + x;
          const li = p * 3;
          const dL = lab[li] - cL;
          const dA = lab[li + 1] - cA;
          const dB = lab[li + 2] - cB;
          const dLab2 = dL * dL + dA * dA + dB * dB;
          const dx = x - cx;
          const dxy2 = dx * dx + dy * dy;
          const D = Math.sqrt(dLab2 + (dxy2 * invS * invS) * m * m);
          if (D < dist[p]) {
            dist[p] = D;
            labels[p] = c;
          }
        }
      }
    }

    const sum = new Float64Array(nClusters * 5);
    const count = new Float64Array(nClusters);
    for (let p = 0; p < n; p++) {
      const c = labels[p];
      if (c < 0) continue;
      const o = c * 5;
      const li = p * 3;
      sum[o] += lab[li];
      sum[o + 1] += lab[li + 1];
      sum[o + 2] += lab[li + 2];
      sum[o + 3] += p % width;
      sum[o + 4] += (p / width) | 0;
      count[c] += 1;
    }
    for (let c = 0; c < nClusters; c++) {
      if (count[c] === 0) continue;
      const o = c * 5;
      const inv = 1 / count[c];
      centers[o] = sum[o] * inv;
      centers[o + 1] = sum[o + 1] * inv;
      centers[o + 2] = sum[o + 2] * inv;
      centers[o + 3] = sum[o + 3] * inv;
      centers[o + 4] = sum[o + 4] * inv;
    }
  }

  for (let p = 0; p < n; p++) {
    if (labels[p] >= 0) continue;
    const x = p % width;
    const y = (p / width) | 0;
    let best = 0;
    let bestD = Infinity;
    for (let c = 0; c < nClusters; c++) {
      const o = c * 5;
      const dx = x - centers[o + 3];
      const dy = y - centers[o + 4];
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    labels[p] = best;
  }

  return labels;
}

function perturb(
  lab: Float32Array,
  width: number,
  height: number,
  x: number,
  y: number,
): { x: number; y: number } {
  let bestX = x;
  let bestY = y;
  let bestG = Infinity;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) continue;
      const g = gradient(lab, width, nx, ny);
      if (g < bestG) {
        bestG = g;
        bestX = nx;
        bestY = ny;
      }
    }
  }
  return { x: bestX, y: bestY };
}

function gradient(
  lab: Float32Array,
  width: number,
  x: number,
  y: number,
): number {
  const i = (y * width + x) * 3;
  const ix1 = (y * width + x + 1) * 3;
  const ix0 = (y * width + x - 1) * 3;
  const iy1 = ((y + 1) * width + x) * 3;
  const iy0 = ((y - 1) * width + x) * 3;
  const dx =
    (lab[ix1] - lab[ix0]) ** 2 +
    (lab[ix1 + 1] - lab[ix0 + 1]) ** 2 +
    (lab[ix1 + 2] - lab[ix0 + 2]) ** 2;
  const dy =
    (lab[iy1] - lab[iy0]) ** 2 +
    (lab[iy1 + 1] - lab[iy0 + 1]) ** 2 +
    (lab[iy1 + 2] - lab[iy0 + 2]) ** 2;
  return dx + dy;
}
