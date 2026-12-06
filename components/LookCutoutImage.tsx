"use client";

import { useEffect, useState } from "react";

const MAX_EDGE = 900;

function isBackdrop(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return min > 228 && max - min < 24;
}

/** Flood near-white pixels that touch the photo edge. Interior whites stay. */
function knockOutEdgeBackdrop(img: HTMLImageElement): string | null {
  const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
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

  let alreadyClear = 0;
  for (let i = 3; i < data.length; i += 16 * 4) {
    if (data[i]! < 240) alreadyClear++;
  }
  if (alreadyClear > 30) return null;

  const visited = new Uint8Array(width * height);
  const stack: number[] = [];

  const seed = (x: number, y: number) => {
    const index = y * width + x;
    if (visited[index]) return;
    const p = index * 4;
    if (!isBackdrop(data[p]!, data[p + 1]!, data[p + 2]!)) return;
    visited[index] = 1;
    data[p + 3] = 0;
    stack.push(index);
  };

  for (let x = 0; x < width; x++) {
    seed(x, 0);
    seed(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    seed(0, y);
    seed(width - 1, y);
  }

  let removed = stack.length;
  while (stack.length > 0) {
    const index = stack.pop()!;
    const x = index % width;
    const y = (index - x) / width;
    const neighbors = [
      x > 0 ? index - 1 : -1,
      x < width - 1 ? index + 1 : -1,
      y > 0 ? index - width : -1,
      y < height - 1 ? index + width : -1,
    ];
    for (const next of neighbors) {
      if (next < 0 || visited[next]) continue;
      const p = next * 4;
      if (!isBackdrop(data[p]!, data[p + 1]!, data[p + 2]!)) continue;
      visited[next] = 1;
      data[p + 3] = 0;
      stack.push(next);
      removed++;
    }
  }

  if (removed < width * 2 || removed > width * height * 0.85) return null;

  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}

export function LookCutoutImage({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const [cutout, setCutout] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (cancelled) return;
      try {
        const url = knockOutEdgeBackdrop(img);
        if (url) setCutout(url);
      } catch {
        /* keep the original photo */
      }
    };
    img.src = src;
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
