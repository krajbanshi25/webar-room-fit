import { CanvasTexture, type MeshStandardMaterial, type Texture } from "three";
import { hexToRgb, maskedMeanLuminance, recolor } from "../lib/recolor";

type Drawable = CanvasImageSource & { width: number; height: number };

function pixels(image: Drawable, width: number, height: number): Uint8ClampedArray {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height).data;
}

/**
 * Swaps the colour of the fabric in a model's diffuse texture. The work is a
 * single pass over a 1024² texture on the CPU (a few milliseconds); doing it
 * on the CPU rather than in a shader means the result is an ordinary texture
 * that the USDZ export for Quick Look picks up unchanged.
 */
export class Fabric {
  private readonly original: Uint8ClampedArray;
  private readonly mask: Uint8ClampedArray;
  private readonly reference: number;
  private readonly canvas = document.createElement("canvas");
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  readonly texture: Texture;

  constructor(material: MeshStandardMaterial, maskImage: Drawable, private readonly contrast = 0.65) {
    const map = material.map;
    if (!map) throw new Error("Fabric needs a material with a colour texture");
    const src = map.image as Drawable;
    const { width, height } = src;
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext("2d")!;
    this.original = pixels(src, width, height);
    const m = pixels(maskImage, width, height);
    this.mask = new Uint8ClampedArray(width * height);
    for (let p = 0; p < this.mask.length; p++) this.mask[p] = m[p * 4]!;
    this.reference = maskedMeanLuminance(this.original, this.mask);
    this.image = this.ctx.createImageData(width, height);

    // Same sampling settings as the glTF texture (flipY false, sRGB, wrap...).
    const tex = new CanvasTexture(this.canvas);
    tex.copy(map as Texture as CanvasTexture);
    tex.image = this.canvas;
    tex.needsUpdate = true;
    this.texture = tex;
    material.map = tex;
    this.set(null);
  }

  /** `null` puts the original fabric back. */
  set(color: string | null) {
    if (color === null) this.image.data.set(this.original);
    else recolor(this.original, this.mask, hexToRgb(color), this.reference, this.image.data, this.contrast);
    this.ctx.putImageData(this.image, 0, 0);
    this.texture.needsUpdate = true;
  }
}
