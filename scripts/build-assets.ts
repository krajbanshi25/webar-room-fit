// Builds what the app ships from .sources/:
//   public/models/<id>.glb          geometry as-is, textures as 1024px WebP
//   public/models/<id>-fabric.png   fabric mask for pieces that can be recoloured
//   public/env/studio.jpg           lighting panorama
//
// Geometry is deliberately left uncompressed: the iPhone path exports the
// loaded model to USDZ in the browser, and quantised or meshopt-encoded
// attributes don't survive that export cleanly. The meshes are small anyway;
// the textures are what weigh.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, getBounds, prune, simplify, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import { CATALOG, type Piece } from "../src/lib/catalog.ts";
import { ENV_HDRI, PUBLIC, SOURCES } from "./paths.ts";

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

// Pieces whose source mesh is denser than a phone needs. The plant's leaves
// are ~45k vertices; half of that looks the same at room scale and keeps the
// USDZ that iPhones open small.
const SIMPLIFY: Record<string, number> = { potted_plant_02: 0.5 };

async function buildModel(piece: Piece) {
  const doc = await io.read(path.join(SOURCES, "models", piece.id, `${piece.id}.gltf`));
  const ratio = SIMPLIFY[piece.id];
  await MeshoptSimplifier.ready;
  await doc.transform(
    dedup(),
    prune(),
    weld(),
    ...(ratio ? [simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.01 })] : []),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [1024, 1024] }),
  );
  const b = getBounds(doc.getRoot().listScenes()[0]!);
  const size = b.max.map((v, i) => v - b.min[i]!);
  await io.write(path.join(PUBLIC, "models", `${piece.id}.glb`), doc);
  console.log(piece.id.padEnd(26), size.map((v) => `${Math.round(v * 100)}cm`).join(" x "));
}

/** Marks fabric texels in the diffuse atlas using the piece's colour rule. */
async function buildMask(piece: Piece) {
  if (!piece.fabric) return;
  const dir = path.join(SOURCES, "models", piece.id, "textures");
  const diffuse = (await fs.readdir(dir)).find((f) => /_diff_/i.test(f));
  if (!diffuse) throw new Error(`${piece.id}: no diffuse texture`);
  const { maxSaturation = 1, minValue = 0, maxWarmth = 1, blur = 0 } = piece.fabric.rule;
  // Measuring on a blurred copy classifies regions rather than single texels,
  // which matters for dark fabric where per-texel saturation is mostly noise.
  let img = sharp(path.join(dir, diffuse)).resize(1024, 1024).removeAlpha();
  if (blur > 0) img = img.blur(blur);
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const mask = Buffer.alloc(info.width * info.height);
  for (let p = 0, i = 0; p < mask.length; p++, i += 3) {
    const r = data[i]! / 255, g = data[i + 1]! / 255, b = data[i + 2]! / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const floor = Math.max(max, 0.08);
    const sat = (max - min) / floor;
    // "Warmth" separates orange-red wood from fabric even when both are dark.
    const warmth = (r - g) / floor;
    mask[p] = sat <= maxSaturation && max >= minValue && warmth <= maxWarmth ? 255 : 0;
  }
  // A light blur hides the stair-steps at seams between fabric and wood.
  await sharp(mask, { raw: { width: info.width, height: info.height, channels: 1 } })
    .blur(1.2)
    .png({ compressionLevel: 9 })
    .toFile(path.join(PUBLIC, "models", `${piece.id}-fabric.png`));
}

await fs.mkdir(path.join(PUBLIC, "models"), { recursive: true });
await fs.mkdir(path.join(PUBLIC, "env"), { recursive: true });
for (const piece of CATALOG) {
  await buildModel(piece);
  await buildMask(piece);
}
await sharp(path.join(SOURCES, "env", `${ENV_HDRI}.jpg`), { limitInputPixels: false })
  .resize(1024, 512)
  .jpeg({ quality: 85, mozjpeg: true })
  .toFile(path.join(PUBLIC, "env", "studio.jpg"));
console.log("env", ENV_HDRI);
