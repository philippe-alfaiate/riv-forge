<script lang="ts">
  import SceneNode from "./SceneNode.svelte";
  import { ed } from "../store.svelte.ts";
  import { alpha, hex, svgPoint, worldMatrix } from "../util.ts";
  import type { DocObject } from "riv-forge-lib";

  const PAD = 60;
  let svg: SVGSVGElement;
  let ab = $derived(ed.doc.artboard);
  let roots = $derived(ed.doc.objects.filter((o) => o.parent === null));
  let sel = $derived(ed.selectedObj);
  let world = $derived(sel ? worldMatrix(ed.doc, sel.id, ed.pose) : null);
  let wm = $derived(world ? `matrix(${world.a} ${world.b} ${world.c} ${world.d} ${world.e} ${world.f})` : "");
  let worldAngle = $derived(world ? Math.atan2(world.b, world.a) : 0);
  let handle = $derived(world ? { x: world.e + Math.sin(worldAngle) * 48, y: world.f - Math.cos(worldAngle) * 48 } : null);
  let pointHandles = $derived(sel?.kind === "polyline" && world ? (sel.points ?? []).map(([x, y]) => new DOMPoint(x, y).matrixTransform(world)) : []);

  type Drag =
    | { kind: "move"; o: DocObject; inv: DOMMatrix; start: DOMPoint; x0: number; y0: number }
    | { kind: "rotate"; o: DocObject; cx: number; cy: number; a0: number; r0: number }
    | { kind: "point"; o: DocObject; i: number; inv: DOMMatrix };
  let drag: Drag | null = null;

  function startMove(e: PointerEvent, o: DocObject) {
    e.stopPropagation();
    let target = o;
    if (e.altKey && o.parent) target = ed.obj(o.parent) ?? o;
    ed.selected = target.id;
    const parentWorld = worldMatrix(ed.doc, target.parent, ed.pose);
    drag = { kind: "move", o: target, inv: parentWorld.inverse(), start: svgPoint(svg, e), x0: ed.value(target, "x"), y0: ed.value(target, "y") };
    ed.beginDrag();
    svg.setPointerCapture(e.pointerId);
  }

  function startRotate(e: PointerEvent) {
    if (!sel || !world) return;
    e.stopPropagation();
    const p = svgPoint(svg, e);
    drag = { kind: "rotate", o: sel, cx: world.e, cy: world.f, a0: Math.atan2(p.y - world.f, p.x - world.e), r0: ed.value(sel, "rotation") };
    ed.beginDrag();
    svg.setPointerCapture(e.pointerId);
  }

  function startPoint(e: PointerEvent, i: number) {
    if (!sel || !world) return;
    e.stopPropagation();
    drag = { kind: "point", o: sel, i, inv: world.inverse() };
    ed.beginDrag();
    svg.setPointerCapture(e.pointerId);
  }

  function onmove(e: PointerEvent) {
    if (!drag) return;
    const p = svgPoint(svg, e);
    if (drag.kind === "move") {
      const a = drag.start.matrixTransform(drag.inv);
      const b = p.matrixTransform(drag.inv);
      const snap = e.shiftKey ? 10 : 1;
      const r = (v: number) => Math.round(v / snap) * snap;
      ed.setValue(drag.o, "x", r(drag.x0 + b.x - a.x), true);
      ed.setValue(drag.o, "y", r(drag.y0 + b.y - a.y), true);
    } else if (drag.kind === "rotate") {
      const a = Math.atan2(p.y - drag.cy, p.x - drag.cx);
      let deg = drag.r0 + ((a - drag.a0) * 180) / Math.PI;
      deg = e.shiftKey ? Math.round(deg / 15) * 15 : Math.round(deg * 10) / 10;
      ed.setValue(drag.o, "rotation", deg, true);
    } else {
      const l = p.matrixTransform(drag.inv);
      const live = ed.obj(drag.o.id);
      if (live?.points) live.points[drag.i] = [Math.round(l.x), Math.round(l.y)];
    }
  }

  function onup() {
    if (drag) ed.dragged();
    drag = null;
  }
</script>

<div class="wrap">
  <svg
    bind:this={svg}
    viewBox="{-PAD} {-PAD} {ab.width + PAD * 2} {ab.height + PAD * 2}"
    onpointermove={onmove}
    onpointerup={onup}
    onpointerdown={() => (ed.selected = null)}
    role="application"
    aria-label="Canvas"
  >
    <defs>
      <pattern id="checker" width="16" height="16" patternUnits="userSpaceOnUse">
        <rect width="16" height="16" fill="#f4f4f4" />
        <rect width="8" height="8" fill="#d6d6d6" />
        <rect x="8" y="8" width="8" height="8" fill="#d6d6d6" />
      </pattern>
    </defs>
    <!-- Checkerboard under the background shows transparency. -->
    <rect class="board" width={ab.width} height={ab.height} fill="url(#checker)" />
    {#if ab.background !== null}
      <rect width={ab.width} height={ab.height} fill={hex(ab.background)} fill-opacity={alpha(ab.background)} />
    {/if}
    <svg x="0" y="0" width={ab.width} height={ab.height} overflow="hidden">
      {#each roots as o (o.id)}
        <SceneNode {o} onpick={startMove} />
      {/each}
    </svg>

    {#if sel && world}
      <g class="overlay">
        {#if sel.kind === "ellipse"}
          <ellipse transform={wm} rx={ed.value(sel, "width") / 2} ry={ed.value(sel, "height") / 2} />
        {:else if sel.kind === "rect"}
          <rect transform={wm} x={-ed.value(sel, "width") / 2} y={-ed.value(sel, "height") / 2} width={ed.value(sel, "width")} height={ed.value(sel, "height")} />
        {:else if sel.kind === "polyline"}
          <polyline transform={wm} points={(sel.points ?? []).map((p) => p.join(",")).join(" ")} />
        {/if}
        <line x1={world.e} y1={world.f} x2={handle!.x} y2={handle!.y} />
        <circle role="button" tabindex="-1" aria-label="Move" class="pivot" cx={world.e} cy={world.f} r="5" onpointerdown={(e) => startMove(e, sel!)} />
        <circle role="button" tabindex="-1" aria-label="Rotate" class="rot" cx={handle!.x} cy={handle!.y} r="7" onpointerdown={startRotate}>
          <title>Drag to rotate (Shift: 15° steps)</title>
        </circle>
        {#each pointHandles as p, i (i)}
          <rect role="button" tabindex="-1" aria-label="Point" class="pt" x={p.x - 5} y={p.y - 5} width="10" height="10" onpointerdown={(e) => startPoint(e, i)}>
            <title>Point {i + 1}</title>
          </rect>
        {/each}
      </g>
    {/if}
  </svg>
  <p class="hint">Click a shape to select it, Alt+click to select its group. Drag to move (Shift snaps), drag the round handle to rotate.</p>
</div>

<style>
  .wrap {
    display: grid;
    grid-template-rows: 1fr auto;
    min-height: 0;
    height: 100%;
  }
  svg {
    width: 100%;
    height: 100%;
    min-height: 0;
    touch-action: none;
  }
  .board {
    filter: drop-shadow(0 1px 3px rgb(0 0 0 / 0.25));
  }
  .overlay ellipse,
  .overlay rect:not(.pt),
  .overlay polyline {
    fill: none;
    stroke: var(--sel);
    stroke-width: 1.5;
    stroke-dasharray: 4 3;
    vector-effect: non-scaling-stroke;
    pointer-events: none;
  }
  .overlay line {
    stroke: var(--sel);
    stroke-width: 1.5;
    pointer-events: none;
  }
  .pivot {
    fill: #fff;
    stroke: var(--sel);
    stroke-width: 2;
    cursor: move;
  }
  .rot {
    fill: var(--sel);
    cursor: grab;
  }
  .pt {
    fill: #fff;
    stroke: var(--sel);
    stroke-width: 2;
    cursor: crosshair;
  }
  .hint {
    margin: 0;
    padding: 4px 8px;
    font-size: 11px;
    color: var(--muted);
  }
</style>
