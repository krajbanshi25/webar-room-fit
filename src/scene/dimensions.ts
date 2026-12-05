import { BufferGeometry, Group, LineBasicMaterial, LineSegments, Vector3 } from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";

// Width, depth and height drawn as architect-style lines a little way off the
// piece, with tick marks at the ends and the value in centimetres.

const material = new LineBasicMaterial({ color: 0x2a2724, transparent: true, opacity: 0.75, depthTest: false });

function label(text: string): CSS2DObject {
  const el = document.createElement("span");
  el.className = "dim-label";
  el.textContent = text;
  return new CSS2DObject(el);
}

export class Dimensions {
  readonly group = new Group();

  constructor() {
    this.group.renderOrder = 10;
  }

  set(size: Vector3) {
    this.clear();
    const { x: w, y: h, z: d } = size;
    const gap = 0.08, tick = 0.035;
    const pts: Vector3[] = [];
    const line = (a: Vector3, b: Vector3, tickDir: Vector3) => {
      pts.push(a, b);
      for (const p of [a, b]) pts.push(p.clone().addScaledVector(tickDir, -tick), p.clone().addScaledVector(tickDir, tick));
    };
    const front = d / 2 + gap, right = w / 2 + gap, left = -right;
    // Width along the front edge, depth along the right side, height up the
    // front-left corner, which stays clear of the piece from the default view.
    const wA = new Vector3(-w / 2, 0.002, front), wB = new Vector3(w / 2, 0.002, front);
    const dA = new Vector3(right, 0.002, d / 2), dB = new Vector3(right, 0.002, -d / 2);
    const hA = new Vector3(left, 0, front), hB = new Vector3(left, h, front);
    line(wA, wB, new Vector3(0, 0, 1));
    line(dA, dB, new Vector3(1, 0, 0));
    line(hA, hB, new Vector3(-1, 0, 0));
    const geo = new BufferGeometry().setFromPoints(pts);
    const segs = new LineSegments(geo, material);
    segs.renderOrder = 10;
    this.group.add(segs);

    const cm = (m: number) => `${Math.round(m * 100)} cm`;
    const lw = label(cm(w)); lw.position.set(0, 0.002, front + 0.06);
    const ld = label(cm(d)); ld.position.set(right + 0.07, 0.002, 0);
    const lh = label(cm(h)); lh.position.set(left - 0.08, h / 2, front);
    this.group.add(lw, ld, lh);
  }

  clear() {
    for (const c of [...this.group.children]) {
      this.group.remove(c);
      if (c instanceof LineSegments) c.geometry.dispose();
      if (c instanceof CSS2DObject) c.element.remove();
    }
  }
}
