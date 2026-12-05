import { Box3, Group, ImageBitmapLoader, Mesh, Vector3, type MeshStandardMaterial } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Piece } from "../lib/catalog";
import { Fabric } from "./fabric";

export interface LoadedPiece {
  piece: Piece;
  /** Origin on the floor at the centre of the footprint, front facing +z. Units are metres. */
  root: Group;
  size: Vector3;
  fabric: Fabric | null;
}

const gltf = new GLTFLoader();
const cache = new Map<string, Promise<LoadedPiece>>();

async function load(piece: Piece, onProgress?: (f: number) => void): Promise<LoadedPiece> {
  const base = import.meta.env.BASE_URL;
  const model = await gltf.loadAsync(`${base}models/${piece.id}.glb`, (e) => {
    if (e.total) onProgress?.(e.loaded / e.total);
  });

  const root = new Group();
  root.name = piece.id;
  const content = model.scene;
  content.traverse((o) => {
    if ((o as Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  content.rotation.y = ((piece.turn ?? 0) * Math.PI) / 180;
  content.updateMatrixWorld(true);
  const box = new Box3().setFromObject(content);
  const centre = box.getCenter(new Vector3());
  content.position.set(-centre.x, -box.min.y, -centre.z);
  root.add(content);
  const size = box.getSize(new Vector3());

  let fabric: Fabric | null = null;
  if (piece.fabric) {
    const mask = await new ImageBitmapLoader()
      .setOptions({ imageOrientation: "none", premultiplyAlpha: "none" })
      .loadAsync(`${base}models/${piece.id}-fabric.png`);
    let material: MeshStandardMaterial | null = null;
    content.traverse((o) => {
      const m = (o as Mesh).material as MeshStandardMaterial | undefined;
      if (!material && m?.map) material = m;
    });
    if (material) fabric = new Fabric(material, mask, piece.fabric.contrast);
  }
  return { piece, root, size, fabric };
}

export function loadPiece(piece: Piece, onProgress?: (f: number) => void): Promise<LoadedPiece> {
  let p = cache.get(piece.id);
  if (!p) {
    p = load(piece, onProgress);
    p.catch(() => cache.delete(piece.id));
    cache.set(piece.id, p);
  }
  return p;
}
