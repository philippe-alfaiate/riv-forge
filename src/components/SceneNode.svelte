<script lang="ts">
  import SceneNode from "./SceneNode.svelte";
  import { ed } from "../store.svelte.ts";
  import { hex, alpha } from "../util.ts";
  import type { DocObject } from "riv-forge-lib";

  let { o, onpick }: { o: DocObject; onpick: (e: PointerEvent, o: DocObject) => void } = $props();

  const v = (p: Parameters<typeof ed.value>[1]) => ed.value(o, p);
  let transform = $derived(`translate(${v("x")} ${v("y")}) rotate(${v("rotation")}) scale(${v("scaleX")} ${v("scaleY")})`);
  let kids = $derived(ed.doc.objects.filter((c) => c.parent === o.id));
  let paint = $derived({
    fill: o.fill ? hex(o.fill.color) : "none",
    "fill-opacity": o.fill ? alpha(o.fill.color) : 1,
    stroke: o.stroke ? hex(o.stroke.color) : "none",
    "stroke-opacity": o.stroke ? alpha(o.stroke.color) : 1,
    "stroke-width": o.stroke?.thickness ?? 0,
    "stroke-linecap": o.stroke?.cap ?? "butt",
    "stroke-linejoin": o.stroke?.join ?? "miter",
    // Scripted dashes, mimicked with SVG dashes (the Rive preview runs the real script).
    "stroke-dasharray": o.stroke?.effect ? `${Math.max(v("dashLength"), 0)} ${Math.max(v("dashGap"), 0)}` : undefined,
    "stroke-dashoffset": o.stroke?.effect ? v("dashOffset") : undefined,
  });
  let pts = $derived((o.points ?? []).map((p) => p.join(",")).join(" "));
</script>

<g {transform} opacity={v("opacity")}>
  {#if o.kind === "ellipse"}
    <ellipse rx={v("width") / 2} ry={v("height") / 2} {...paint} onpointerdown={(e) => onpick(e, o)} />
  {:else if o.kind === "rect"}
    <rect x={-v("width") / 2} y={-v("height") / 2} width={v("width")} height={v("height")} rx={o.radius ?? 0} {...paint} onpointerdown={(e) => onpick(e, o)} />
  {:else if o.kind === "polyline"}
    {#if o.closed}
      <polygon points={pts} {...paint} onpointerdown={(e) => onpick(e, o)} />
    {:else}
      <polyline points={pts} {...paint} onpointerdown={(e) => onpick(e, o)} />
    {/if}
  {/if}
  {#each kids as c (c.id)}
    <SceneNode o={c} {onpick} />
  {/each}
</g>
