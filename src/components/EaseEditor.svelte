<script lang="ts">
  import { ed } from "../store.svelte.ts";
  import { round2 } from "../util.ts";
  import type { DocEase } from "riv-forge-lib";

  let { ease }: { ease: DocEase } = $props();

  const presets: [string, DocEase][] = [
    ["Linear", "linear"],
    ["Hold", "hold"],
    ["Ease", [0.25, 0.1, 0.25, 1]],
    ["Ease in", [0.42, 0, 1, 1]],
    ["Ease out", [0, 0, 0.58, 1]],
    ["Ease in-out", [0.42, 0, 0.58, 1]],
    ["Back out", [0.34, 1.56, 0.64, 1]],
  ];

  const S = 110; // curve box size
  const M = 22; // margin above/below for overshoot
  const toX = (x: number) => x * S;
  const toY = (y: number) => M + (1 - y) * S;
  const fromPt = (px: number, py: number): [number, number] => [Math.min(1, Math.max(0, px / S)), (S + M - py) / S];

  let cubic = $derived<[number, number, number, number] | null>(Array.isArray(ease) ? ease : null);
  let presetName = $derived(presets.find(([, p]) => JSON.stringify(p) === JSON.stringify(ease))?.[0] ?? "Custom");

  let svg = $state<SVGSVGElement>();
  let dragging: 1 | 2 | null = null;

  function pointer(e: PointerEvent): [number, number] {
    const r = svg!.getBoundingClientRect();
    const sx = (S) / r.width;
    const sy = (S + 2 * M) / r.height;
    return fromPt((e.clientX - r.left) * sx, (e.clientY - r.top) * sy);
  }

  function down(e: PointerEvent, which: 1 | 2) {
    dragging = which;
    ed.beginDrag();
    svg!.setPointerCapture(e.pointerId);
    e.stopPropagation();
  }
  function move(e: PointerEvent) {
    if (!dragging || !cubic) return;
    const [x, y] = pointer(e).map(round2);
    const c: [number, number, number, number] = [...cubic];
    if (dragging === 1) [c[0], c[1]] = [x, y];
    else [c[2], c[3]] = [x, y];
    ed.setKeyEase(c, true);
  }
  function up() {
    if (dragging) ed.dragged();
    dragging = null;
  }
</script>

<div class="ease">
  <label>
    <span>Easing</span>
    <select
      value={presetName}
      onchange={(e) => {
        const p = presets.find(([n]) => n === e.currentTarget.value);
        if (p) ed.setKeyEase(structuredClone(p[1]));
      }}
    >
      {#each presets as [n] (n)}<option>{n}</option>{/each}
      {#if presetName === "Custom"}<option>Custom</option>{/if}
    </select>
  </label>
  {#if cubic}
    <svg bind:this={svg} viewBox="0 0 {S} {S + 2 * M}" onpointermove={move} onpointerup={up} role="application" aria-label="Easing curve">
      <rect x="0" y={M} width={S} height={S} class="box" />
      <line x1={toX(0)} y1={toY(0)} x2={toX(cubic[0])} y2={toY(cubic[1])} class="arm" />
      <line x1={toX(1)} y1={toY(1)} x2={toX(cubic[2])} y2={toY(cubic[3])} class="arm" />
      <path d="M {toX(0)} {toY(0)} C {toX(cubic[0])} {toY(cubic[1])} {toX(cubic[2])} {toY(cubic[3])} {toX(1)} {toY(1)}" class="curve" />
      <circle cx={toX(cubic[0])} cy={toY(cubic[1])} r="6" class="h" role="button" tabindex="-1" aria-label="First handle" onpointerdown={(e) => down(e, 1)} />
      <circle cx={toX(cubic[2])} cy={toY(cubic[3])} r="6" class="h" role="button" tabindex="-1" aria-label="Second handle" onpointerdown={(e) => down(e, 2)} />
    </svg>
    <code>cubic-bezier({cubic.join(", ")})</code>
  {:else}
    <p class="muted small">{ease === "hold" ? "Jumps to the next key's value." : "Constant speed to the next key."} Pick a curve preset to get handles.</p>
  {/if}
</div>

<style>
  .ease {
    display: grid;
    gap: 4px;
    width: 200px;
  }
  label {
    display: grid;
    gap: 2px;
  }
  svg {
    width: 118px;
    touch-action: none;
    overflow: visible;
  }
  .box {
    fill: var(--panel-2);
    stroke: var(--line);
  }
  .arm {
    stroke: var(--muted);
    stroke-width: 1;
  }
  .curve {
    fill: none;
    stroke: var(--key);
    stroke-width: 2.5;
  }
  .h {
    fill: #fff;
    stroke: var(--key);
    stroke-width: 2;
    cursor: grab;
  }
  code {
    font-size: 11px;
  }
</style>
