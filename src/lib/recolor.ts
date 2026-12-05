// Recolours the fabric part of a texture atlas. The mask (from
// scripts/build-assets.ts) says which texels are fabric; those are replaced by
// the new colour, keeping their light and dark variation so the weave, seams
// and baked shading survive.

export type RGB = [number, number, number];

export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Average brightness of the masked texels, used as the "neutral" level. */
export function maskedMeanLuminance(rgba: Uint8ClampedArray, mask: Uint8ClampedArray | Uint8Array): number {
  let sum = 0, weight = 0;
  for (let i = 0, p = 0; p < mask.length; p++, i += 4) {
    const m = mask[p]! / 255;
    if (m === 0) continue;
    sum += luminance(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!) * m;
    weight += m;
  }
  return weight ? sum / weight : 128;
}

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Writes the recoloured texture into `out` (same size as `rgba`).
 * `mask` has one byte per texel. `reference` is maskedMeanLuminance() of the original.
 * `contrast` is how much of the original texture's light and dark to keep.
 */
export function recolor(
  rgba: Uint8ClampedArray,
  mask: Uint8ClampedArray | Uint8Array,
  tint: RGB,
  reference: number,
  out: Uint8ClampedArray,
  contrast = 0.65,
): void {
  // Below 1 the contrast is softened: dark fabrics have deep shadows and
  // noisy highlights that look blotchy once tinted a lighter colour.
  const ref = Math.max(1, reference);
  const flat = 1 - contrast;
  for (let i = 0, p = 0; p < mask.length; p++, i += 4) {
    const m = mask[p]! / 255;
    const r = rgba[i]!, g = rgba[i + 1]!, b = rgba[i + 2]!;
    if (m === 0) {
      out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = rgba[i + 3]!;
      continue;
    }
    const shade = flat + contrast * (luminance(r, g, b) / ref);
    out[i] = r + (Math.min(255, tint[0] * shade) - r) * m;
    out[i + 1] = g + (Math.min(255, tint[1] * shade) - g) * m;
    out[i + 2] = b + (Math.min(255, tint[2] * shade) - b) * m;
    out[i + 3] = rgba[i + 3]!;
  }
}

/** Formats metres as a "W × D × H cm" label. */
export function dimensionLabel(width: number, depth: number, height: number): string {
  const cm = (m: number) => Math.round(m * 100);
  return `${cm(width)} × ${cm(depth)} × ${cm(height)} cm`;
}
