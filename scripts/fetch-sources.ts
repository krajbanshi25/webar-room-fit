// Downloads the original Poly Haven files (CC0, https://polyhaven.com/license)
// into .sources/: each model's 1k glTF with its textures, plus the studio
// panorama used for lighting.
import fs from "node:fs/promises";
import path from "node:path";
import { CATALOG } from "../src/lib/catalog.ts";
import { ENV_HDRI, SOURCES } from "./paths.ts";

const headers = { "User-Agent": "room-fit-asset-script" };
type Entry = { url: string; include?: Record<string, { url: string }> };

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return (await res.json()) as T;
}

async function download(url: string, dest: string) {
  if (await fs.access(dest).then(() => true, () => false)) return;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.writeFile(dest, Buffer.from(await res.arrayBuffer()));
  console.log("  ", path.relative(SOURCES, dest));
}

for (const piece of CATALOG) {
  console.log(piece.id);
  const files = await json<{ gltf: Record<string, { gltf: Entry }> }>(`https://api.polyhaven.com/files/${piece.id}`);
  const entry = files.gltf["1k"]!.gltf;
  const dir = path.join(SOURCES, "models", piece.id);
  await download(entry.url, path.join(dir, `${piece.id}.gltf`));
  for (const [rel, f] of Object.entries(entry.include ?? {})) await download(f.url, path.join(dir, rel));
}

const env = await json<{ tonemapped: Entry }>(`https://api.polyhaven.com/files/${ENV_HDRI}`);
await download(env.tonemapped.url, path.join(SOURCES, "env", `${ENV_HDRI}.jpg`));
