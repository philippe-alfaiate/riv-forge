<script lang="ts">
  import { hex, alpha } from "../util.ts";

  /** A color with opacity: value is 0xAARRGGBB. */
  let { value, onchange, label }: { value: number; onchange: (v: number) => void; label?: string } = $props();

  let percent = $derived(Math.round(alpha(value) * 100));

  function compose(rgbHex: string, pct: number): number {
    const a = Math.round((Math.min(100, Math.max(0, pct)) / 100) * 255);
    return ((a << 24) | parseInt(rgbHex.slice(1), 16)) >>> 0;
  }
</script>

<span class="color" title={label}>
  <span class="swatch">
    <span class="fill" style="background: {hex(value)}; opacity: {alpha(value)}"></span>
    <input type="color" aria-label={label ? `${label} color` : "Color"} value={hex(value)} onchange={(e) => onchange(compose(e.currentTarget.value, percent))} />
  </span>
  <input
    class="alpha"
    type="range"
    min="0"
    max="100"
    step="1"
    aria-label={label ? `${label} opacity` : "Opacity"}
    value={percent}
    onchange={(e) => onchange(compose(hex(value), +e.currentTarget.value))}
  />
  <span class="pct">{percent}%</span>
</span>

<style>
  .color {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  .swatch {
    position: relative;
    width: 34px;
    height: 22px;
    border: 1px solid var(--line);
    border-radius: 4px;
    overflow: hidden;
    flex: none;
    /* checkerboard shows through transparent colors */
    background: repeating-conic-gradient(#c8c8c8 0 25%, #f4f4f4 0 50%) 0 0 / 10px 10px;
  }
  .fill {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .swatch input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
    border: 0;
    padding: 0;
  }
  .alpha {
    width: 80px;
    min-width: 0;
  }
  .pct {
    width: 3.2em;
    font-variant-numeric: tabular-nums;
    color: var(--muted);
    font-size: 11.5px;
  }
</style>
