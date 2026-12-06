"use client";

import { useEffect, useState } from "react";

const MAX_EDGE = 720;
const BG_DIST2 = 62 * 62;
const cache = new Map<string, string>();
let queue: Promise<void> = Promise.resolve();

type Rgb = { r: number; g: number; b: number };

function dist2(r: number, g: number, b: number, c: Rgb): number {
  const dr = r - c.r;
  const dg = g - c.g;
  const db = b - c.b;
  return dr * dr + dg * dg + db * db;
}

function backgroundColors(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): Rgb[] {
  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>();
  const add = (x: number, y: number) => {
    const p = (y * width + x) * 4;
    const r = data[p]!;
    const g = data[p + 1]!;
    const b = data[p + 2]!;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    bucket.n += 1;
    buckets.set(key, bucket);
  };

  const band = Math.max(2, Math.round(Math.min(width, height) * 0.02));
  for (let y = 0; y < band; y++) {
    for (let x = 0; x < width; x++) add(x, y);
  }
  for (let y = height - band; y < height; y++) {
    for (let x = 0; x < width; x++) add(x, y);
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < band; x++) add(x, y);
    for (let x = width - band; x < width; x++) add(x, y);
  }

  return [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, 6)
    .map((bucket) => ({
      r: bucket.r / bucket.n,
      g: bucket.g / bucket.n,
      b: bucket.b / bucket.n,
    }));
}

function matchesBackground(r: number, g: number, b: number, colors: Rgb[]): boolean {
  for (const color of colors) {
    if (dist2(r, g, b, color) <= BG_DIST2) return true;
  }
  return false;
}

/** Remove the backdrop connected to the photo edge (carpet, wall, floor). */
function knockOutBackdrop(img: HTMLImageElement): string | null {
  const scale = Math.min(
    1,
    MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight),
  );
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, width, height);
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const colors = backgroundColors(data, width, height);
  if (colors.length === 0) return null;

  const visited = new Uint8Array(width * height);
  const stack: number[] = [];
  let removed = 0;

  const clearAt = (index: number) => {
    if (visited[index]) return;
    visited[index] = 1;
    const p = index * 4;
    if (!matchesBackground(data[p]!, data[p + 1]!, data[p + 2]!, colors)) return;
    data[p + 3] = 0;
    stack.push(index);
    removed++;
  };

  for (let x = 0; x < width; x++) {
    clearAt(x);
    clearAt((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    clearAt(y * width);
    clearAt(y * width + width - 1);
  }

  while (stack.length > 0) {
    const index = stack.pop()!;
    const x = index % width;
    const y = (index - x) / width;
    const next = [
      x > 0 ? index - 1 : -1,
      x < width - 1 ? index + 1 : -1,
      y > 0 ? index - width : -1,
      y < height - 1 ? index + width : -1,
    ];
    for (const neighbor of next) {
      if (neighbor < 0 || visited[neighbor]) continue;
      clearAt(neighbor);
    }
  }

  const total = width * height;
  if (removed < total * 0.08 || removed > total * 0.92) return null;

  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}

function enqueueCutout(src: string): Promise<string | null> {
  const hit = cache.get(src);
  if (hit) return Promise.resolve(hit);

  let resolveCutout!: (value: string | null) => void;
  const result = new Promise<string | null>((resolve) => {
    resolveCutout = resolve;
  });

  queue = queue.then(async () => {
    if (cache.has(src)) {
      resolveCutout(cache.get(src)!);
      return;
    }
    try {
      const img = await loadImage(src);
      const url = knockOutBackdrop(img);
      if (url) cache.set(src, url);
      resolveCutout(url);
    } catch {
      resolveCutout(null);
    }
  });

  return result;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image"));
    img.src = src;
  });
}

export function LookCutoutImage({ src, alt }: { src: string; alt: string }) {
  const [cutout, setCutout] = useState<string | null>(() => cache.get(src) ?? null);

  useEffect(() => {
    let cancelled = false;
    const cached = cache.get(src);
    if (cached) {
      setCutout(cached);
      return;
    }
    void enqueueCutout(src).then((url) => {
      if (!cancelled && url) setCutout(url);
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cutout ?? src}
      alt={alt}
      className="h-full w-full object-contain object-bottom drop-shadow-[0_16px_32px_rgba(0,0,0,0.45)]"
    />
  );
}
