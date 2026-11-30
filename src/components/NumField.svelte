<script lang="ts">
  import { ed } from "../store.svelte.ts";
  import { round2 } from "../util.ts";
  import type { DocProp, DocObject } from "riv-forge-lib";

  let { o, prop, label, step = 1 }: { o: DocObject; prop: DocProp; label: string; step?: number } = $props();

  let value = $derived(round2(ed.value(o, prop)));
  let keyed = $derived(!!ed.track(o.id, prop));
  let here = $derived(ed.hasKeyHere(o, prop));
</script>

<label class="num">
  <span>{label}</span>
  <input
    type="number"
    {step}
    {value}
    class:keyed
    onchange={(e) => {
      const v = parseFloat(e.currentTarget.value);
      if (Number.isFinite(v)) ed.setValue(o, prop, v);
    }}
  />
  {#if ed.anim}
    <button
      class="key"
      class:keyed
      class:here
      title={here ? "Remove the key at this frame" : keyed ? "Add a key at this frame" : "Animate this property: add a key at this frame"}
      onclick={() => ed.toggleKey(o, prop)}>◆</button
    >
  {/if}
</label>

<style>
  .num {
    display: grid;
    grid-template-columns: 70px 1fr 22px;
    align-items: center;
    gap: 6px;
  }
  input {
    min-width: 0;
  }
  input.keyed {
    background: var(--keyed-bg);
  }
  .key {
    border: 0;
    background: none;
    padding: 0;
    color: var(--muted);
    opacity: 0.45;
    font-size: 13px;
  }
  .key.keyed {
    opacity: 1;
    color: var(--muted);
  }
  .key.here {
    color: var(--key);
  }
</style>
