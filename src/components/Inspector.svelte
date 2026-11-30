<script lang="ts">
  import NumField from "./NumField.svelte";
  import { ed } from "../store.svelte.ts";
  import { hex, argb } from "../util.ts";
  import { isDashProp, type Cap, type Join } from "riv-forge-lib";

  let o = $derived(ed.selectedObj);
  let groups = $derived(o ? ed.doc.objects.filter((g) => g.kind === "group" && !ed.descendants(o!.id).has(g.id)) : []);
</script>

<section class="panel">
  <header><h2>Inspector</h2></header>
  {#if !o}
    <div class="grid">
      <p class="muted small">Artboard</p>
      <label class="row"><span>Name</span><input value={ed.doc.artboard.name} onchange={(e) => ed.commit((d) => (d.artboard.name = e.currentTarget.value))} /></label>
      <label class="row"><span>Width</span><input type="number" value={ed.doc.artboard.width} onchange={(e) => ed.commit((d) => (d.artboard.width = +e.currentTarget.value || 1))} /></label>
      <label class="row"><span>Height</span><input type="number" value={ed.doc.artboard.height} onchange={(e) => ed.commit((d) => (d.artboard.height = +e.currentTarget.value || 1))} /></label>
      <label class="row">
        <span>Background</span>
        <input type="color" value={hex(ed.doc.artboard.background ?? 0xffffffff)} onchange={(e) => ed.commit((d) => (d.artboard.background = argb(e.currentTarget.value)))} />
      </label>
      <p class="muted small">Select an object to edit it.</p>
    </div>
  {:else}
    <div class="grid">
      <label class="row"><span>Name</span><input value={o.name} onchange={(e) => ed.edit(o!.id, (x) => (x.name = e.currentTarget.value || x.id))} /></label>
      <label class="row">
        <span>Parent</span>
        <select value={o.parent ?? ""} onchange={(e) => ed.reparent(o!.id, e.currentTarget.value || null)}>
          <option value="">(artboard)</option>
          {#each groups as g (g.id)}<option value={g.id}>{g.name}</option>{/each}
        </select>
      </label>

      <h3>Transform {#if ed.anim}<span class="muted small">◆ = key at frame {ed.intFrame}</span>{/if}</h3>
      <NumField {o} prop="x" label="X" />
      <NumField {o} prop="y" label="Y" />
      <NumField {o} prop="rotation" label="Rotation °" />
      <NumField {o} prop="scaleX" label="Scale X" step={0.05} />
      <NumField {o} prop="scaleY" label="Scale Y" step={0.05} />
      <NumField {o} prop="opacity" label="Opacity" step={0.05} />

      {#if o.kind === "ellipse" || o.kind === "rect"}
        <h3>Size</h3>
        <NumField {o} prop="width" label="Width" />
        <NumField {o} prop="height" label="Height" />
        {#if o.kind === "rect"}
          <label class="row"><span>Radius</span><input type="number" value={o.radius ?? 0} onchange={(e) => ed.edit(o!.id, (x) => (x.radius = +e.currentTarget.value || 0))} /></label>
        {/if}
      {/if}

      {#if o.kind === "polyline"}
        <h3>Points <span class="muted small">(in the object's space)</span></h3>
        {#each o.points ?? [] as p, i (i)}
          <div class="pt">
            <span class="muted">{i + 1}</span>
            <input type="number" value={p[0]} onchange={(e) => ed.edit(o!.id, (x) => (x.points![i][0] = +e.currentTarget.value || 0))} />
            <input type="number" value={p[1]} onchange={(e) => ed.edit(o!.id, (x) => (x.points![i][1] = +e.currentTarget.value || 0))} />
            <button title="Remove point" disabled={(o.points?.length ?? 0) <= 2} onclick={() => ed.edit(o!.id, (x) => x.points!.splice(i, 1))}>−</button>
          </div>
        {/each}
        <div class="inline">
          <button
            onclick={() =>
              ed.edit(o!.id, (x) => {
                const pts = x.points!;
                const [lx, ly] = pts[pts.length - 1];
                pts.push([lx + 20, ly]);
              })}>+ Point</button
          >
          <label class="check"><input type="checkbox" checked={!!o.closed} onchange={(e) => ed.edit(o!.id, (x) => (x.closed = e.currentTarget.checked))} /> Closed</label>
        </div>
      {/if}

      {#if o.kind !== "group"}
        <h3>Fill</h3>
        <div class="inline">
          <label class="check"><input type="checkbox" checked={!!o.fill} onchange={(e) => ed.edit(o!.id, (x) => (x.fill = e.currentTarget.checked ? { color: 0xff6b8fb8 } : null))} /> On</label>
          {#if o.fill}
            <input type="color" value={hex(o.fill.color)} onchange={(e) => ed.edit(o!.id, (x) => (x.fill = { color: argb(e.currentTarget.value) }))} />
          {/if}
        </div>

        <h3>Stroke</h3>
        <div class="inline">
          <label class="check">
            <input
              type="checkbox"
              checked={!!o.stroke}
              onchange={(e) => ed.edit(o!.id, (x) => (x.stroke = e.currentTarget.checked ? { color: 0xff2b2b2b, thickness: 6, cap: "round", join: "round" } : null))}
            /> On</label
          >
          {#if o.stroke}
            <input type="color" value={hex(o.stroke.color)} onchange={(e) => ed.edit(o!.id, (x) => (x.stroke!.color = argb(e.currentTarget.value)))} />
          {/if}
        </div>
        {#if o.stroke}
          <label class="row"><span>Thickness</span><input type="number" step="0.5" value={o.stroke.thickness} onchange={(e) => ed.edit(o!.id, (x) => (x.stroke!.thickness = +e.currentTarget.value || 0))} /></label>
          <label class="row">
            <span>Cap</span>
            <select value={o.stroke.cap} onchange={(e) => ed.edit(o!.id, (x) => (x.stroke!.cap = e.currentTarget.value as Cap))}>
              <option>butt</option><option>round</option><option>square</option>
            </select>
          </label>
          <label class="row">
            <span>Effect</span>
            <select
              value={o.stroke.effect?.kind ?? ""}
              onchange={(e) => {
                const want = e.currentTarget.value;
                ed.commit((d) => {
                  const x = d.objects.find((y) => y.id === o!.id);
                  if (!x?.stroke) return;
                  if (want === "dash") {
                    x.stroke.effect = { kind: "dash", dashLength: 20, gapLength: 20, offset: 0 };
                  } else {
                    delete x.stroke.effect;
                    // Its keys have nothing to animate any more.
                    for (const a of d.animations) a.tracks = a.tracks.filter((t) => t.object !== x.id || !isDashProp(t.prop));
                  }
                });
              }}
            >
              <option value="">none</option>
              <option value="dash">Dashes (unsigned script)</option>
            </select>
          </label>
          {#if o.stroke.effect}
            <NumField {o} prop="dashLength" label="Dash" />
            <NumField {o} prop="dashGap" label="Gap" />
            <NumField {o} prop="dashOffset" label="Offset" />
            <p class="muted small">
              A Luau script cuts the stroke into dashes; animate Offset to make them travel. It is unsigned: it runs in the
              preview's riv-runtime-kit runtime, and official Rive runtimes draw nothing for this stroke.
            </p>
          {/if}
          <label class="row">
            <span>Join</span>
            <select value={o.stroke.join} onchange={(e) => ed.edit(o!.id, (x) => (x.stroke!.join = e.currentTarget.value as Join))}>
              <option>miter</option><option>round</option><option>bevel</option>
            </select>
          </label>
        {/if}
      {/if}
    </div>
  {/if}
</section>

<style>
  .grid {
    display: grid;
    gap: 6px;
  }
  h3 {
    margin: 8px 0 0;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--muted);
  }
  .row {
    display: grid;
    grid-template-columns: 70px 1fr;
    align-items: center;
    gap: 6px;
  }
  .row input,
  .row select {
    min-width: 0;
  }
  .pt {
    display: grid;
    grid-template-columns: 16px 1fr 1fr 28px;
    gap: 4px;
    align-items: center;
  }
  .pt input {
    min-width: 0;
  }
  .inline {
    display: flex;
    gap: 10px;
    align-items: center;
  }
  .check {
    display: flex;
    gap: 4px;
    align-items: center;
  }
</style>
