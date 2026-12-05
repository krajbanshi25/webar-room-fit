import { describe, expect, it } from "vitest";
import { dimensionLabel, hexToRgb, maskedMeanLuminance, recolor } from "../src/lib/recolor";

const px = (...v: number[]) => new Uint8ClampedArray(v);

describe("recolor", () => {
  it("leaves unmasked texels alone", () => {
    const src = px(10, 20, 30, 255);
    const out = new Uint8ClampedArray(4);
    recolor(src, new Uint8Array([0]), [255, 0, 0], 100, out);
    expect([...out]).toEqual([10, 20, 30, 255]);
  });

  it("turns an average-brightness fabric texel into the tint", () => {
    const src = px(100, 100, 100, 255);
    const out = new Uint8ClampedArray(4);
    recolor(src, new Uint8Array([255]), [200, 100, 50], 100, out);
    expect([...out]).toEqual([200, 100, 50, 255]);
  });

  it("keeps darker texels darker than lighter ones", () => {
    const src = px(50, 50, 50, 255, 150, 150, 150, 255);
    const out = new Uint8ClampedArray(8);
    recolor(src, new Uint8Array([255, 255]), [120, 160, 120], 100, out);
    expect(out[1]!).toBeLessThan(out[5]!);
  });

  it("blends at partial mask values", () => {
    const src = px(0, 0, 0, 255);
    const out = new Uint8ClampedArray(4);
    recolor(src, new Uint8Array([128]), [200, 200, 200], 100, out);
    expect(out[0]).toBeGreaterThan(0);
    expect(out[0]).toBeLessThan(200 * 0.35 + 1);
  });

  it("gives a flat tint at zero contrast", () => {
    const src = px(30, 30, 30, 255, 170, 170, 170, 255);
    const out = new Uint8ClampedArray(8);
    recolor(src, new Uint8Array([255, 255]), [90, 60, 40], 100, out, 0);
    expect([...out.slice(0, 3)]).toEqual([90, 60, 40]);
    expect([...out.slice(4, 7)]).toEqual([90, 60, 40]);
  });
});

describe("helpers", () => {
  it("averages only masked texels", () => {
    const src = px(200, 200, 200, 255, 0, 0, 0, 255);
    expect(maskedMeanLuminance(src, new Uint8Array([255, 0]))).toBeCloseTo(200);
  });
  it("parses hex", () => expect(hexToRgb("#8a9a7b")).toEqual([138, 154, 123]));
  it("labels dimensions in centimetres", () => expect(dimensionLabel(1.807, 0.8175, 0.709)).toBe("181 × 82 × 71 cm"));
});
