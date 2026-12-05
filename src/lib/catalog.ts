import raw from "../catalog.json";

export interface FabricOption {
  name: string;
  /** null keeps the original fabric. */
  color: string | null;
}

export interface Piece {
  id: string;
  name: string;
  category: string;
  blurb: string;
  author: string;
  /** Degrees to turn the model so its front faces the viewer. */
  turn?: number;
  fabric?: {
    /** What the swatches are called in the UI: "Fabric", "Leather". */
    label: string;
    /** How much of the original light/dark variation to keep (0..1, default 0.65). */
    contrast?: number;
    /**
     * Which texels count as fabric when the build script makes the mask.
     * Values are 0..1; every limit given must pass. `blur` (px) measures
     * regions instead of single texels.
     */
    rule: { maxSaturation?: number; minValue?: number; maxWarmth?: number; blur?: number };
    options: FabricOption[];
  };
}

export const CATALOG = raw as Piece[];
