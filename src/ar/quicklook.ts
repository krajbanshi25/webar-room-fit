import type { Object3D } from "three";

// iPhone and iPad: Safari has no WebXR, but it opens USDZ files in AR Quick
// Look, Apple's own viewer, which handles floor detection, scale and lighting
// natively. The USDZ is generated from the loaded model in the browser, so the
// chosen fabric comes along without pre-exporting every combination.

export function quickLookSupported(): boolean {
  return document.createElement("a").relList.supports("ar");
}

let lastUrl = "";

export async function openQuickLook(object: Object3D, fileName: string): Promise<void> {
  // Loaded on demand: only iPhones need it.
  const { USDZExporter } = await import("three/examples/jsm/exporters/USDZExporter.js");
  const data = await new USDZExporter().parseAsync(object, {
    quickLookCompatible: true,
    ar: { anchoring: { type: "plane" }, planeAnchoring: { alignment: "horizontal" } },
  });
  URL.revokeObjectURL(lastUrl);
  lastUrl = URL.createObjectURL(new Blob([data], { type: "model/vnd.usdz+zip" }));

  // Quick Look only takes over when the link has rel="ar" and an <img> child.
  const a = document.createElement("a");
  a.rel = "ar";
  a.download = `${fileName}.usdz`;
  a.href = `${lastUrl}#allowsContentScaling=0`;
  a.append(document.createElement("img"));
  a.click();
}
