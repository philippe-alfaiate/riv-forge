import type { Doc, DocObject, Pose } from "riv-forge-lib";
import { valueOf } from "riv-forge-lib";

/** 0xAARRGGBB -> "#rrggbb" */
export function hex(c: number): string {
  return "#" + (c & 0xffffff).toString(16).padStart(6, "0");
}
/** "#rrggbb" -> 0xFFRRGGBB */
export function argb(h: string): number {
  return (0xff000000 | parseInt(h.slice(1), 16)) >>> 0;
}
export function alpha(c: number): number {
  return ((c >>> 24) & 0xff) / 255;
}

/** Local transform of an object at the current pose. */
export function localMatrix(o: DocObject, pose: Pose): DOMMatrix {
  return new DOMMatrix()
    .translate(valueOf(o, "x", pose), valueOf(o, "y", pose))
    .rotate(valueOf(o, "rotation", pose))
    .scale(valueOf(o, "scaleX", pose), valueOf(o, "scaleY", pose));
}

/** Artboard-space transform of an object (parents applied). */
export function worldMatrix(doc: Doc, id: string | null, pose: Pose): DOMMatrix {
  let m = new DOMMatrix();
  const chain: DocObject[] = [];
  let cur = id ? doc.objects.find((o) => o.id === id) : undefined;
  while (cur) {
    chain.unshift(cur);
    cur = cur.parent ? doc.objects.find((o) => o.id === cur!.parent) : undefined;
  }
  for (const o of chain) m = m.multiply(localMatrix(o, pose));
  return m;
}

/** Pointer position in an SVG element's user space. */
export function svgPoint(svg: SVGSVGElement, e: PointerEvent): DOMPoint {
  const ctm = svg.getScreenCTM();
  if (!ctm) return new DOMPoint(0, 0);
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
}

export const round2 = (v: number) => Math.round(v * 100) / 100;

export function download(name: string, data: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
