<script lang="ts">
  import { ed } from "../store.svelte.ts";
  import type { DocLayer } from "riv-forge-lib";

  let machine = $derived(ed.doc.machines[0]);
  let layer = $derived(machine?.layers[0]);
  const animName = (id: string) => ed.doc.animations.find((a) => a.id === id)?.name ?? "?";
  const stateName = (l: DocLayer, id: string) => (id === "entry" ? "Entry" : id === "any" ? "Any state" : animName(l.states.find((s) => s.id === id)?.animation ?? ""));

  function addMachine() {
    ed.commit((d) => {
      const taken = new Set([...d.animations.map((a) => a.name), ...d.machines.map((m) => m.name)]);
      let name = "State Machine";
      for (let i = 1; taken.has(name); i++) name = `State Machine ${i}`;
      d.machines.push({ id: ed.newId("machine"), name, layers: [{ name: "Layer 1", states: [], transitions: [] }] });
    });
  }

  function editLayer(fn: (l: DocLayer) => void) {
    ed.commit((d) => {
      const l = d.machines[0]?.layers[0];
      if (l) fn(l);
    });
  }

  function addState(animation: string) {
    const id = ed.newId("state");
    editLayer((l) => {
      l.states.push({ id, animation });
      if (!l.transitions.some((t) => t.from === "entry")) l.transitions.push({ from: "entry", to: id, duration: 0 });
    });
  }
</script>

<section class="panel">
  <header><h2>States</h2></header>
  {#if !machine}
    <p class="muted small">A state machine decides which animation plays. The game drives it at runtime.</p>
    <button onclick={addMachine}>+ State machine</button>
  {:else}
    <label class="row">
      <span>Name</span>
      <input value={machine.name} onchange={(e) => ed.commit((d) => (d.machines[0].name = e.currentTarget.value || "State Machine"))} />
    </label>
    {#if layer}
      <h3>States</h3>
      <ul>
        {#each layer.states as s (s.id)}
          <li>
            <span>▶ {animName(s.animation)}</span>
            <button
              class="x"
              title="Remove state"
              onclick={() =>
                editLayer((l) => {
                  l.states = l.states.filter((x) => x.id !== s.id);
                  l.transitions = l.transitions.filter((t) => t.from !== s.id && t.to !== s.id);
                })}>×</button
            >
          </li>
        {:else}
          <li class="muted small">No states yet.</li>
        {/each}
      </ul>
      {#if ed.doc.animations.length}
        <select
          value=""
          onchange={(e) => {
            if (e.currentTarget.value) addState(e.currentTarget.value);
            e.currentTarget.value = "";
          }}
        >
          <option value="">+ State playing…</option>
          {#each ed.doc.animations as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
        </select>
      {:else}
        <p class="muted small">Create an animation first.</p>
      {/if}

      <h3>Transitions</h3>
      <ul>
        {#each layer.transitions as t, i (i)}
          <li class="tr">
            <select value={t.from} onchange={(e) => editLayer((l) => (l.transitions[i].from = e.currentTarget.value))}>
              <option value="entry">Entry</option>
              <option value="any">Any state</option>
              {#each layer.states as s (s.id)}<option value={s.id}>{animName(s.animation)}</option>{/each}
            </select>
            →
            <select value={t.to} onchange={(e) => editLayer((l) => (l.transitions[i].to = e.currentTarget.value))}>
              {#each layer.states as s (s.id)}<option value={s.id}>{animName(s.animation)}</option>{/each}
            </select>
            <input
              type="number"
              min="0"
              title="Blend duration (ms)"
              value={t.duration}
              onchange={(e) => editLayer((l) => (l.transitions[i].duration = Math.max(0, Math.round(+e.currentTarget.value || 0))))}
            />
            <button class="x" title="Remove transition" onclick={() => editLayer((l) => l.transitions.splice(i, 1))}>×</button>
          </li>
        {:else}
          <li class="muted small">No transitions. Entry needs one to start.</li>
        {/each}
      </ul>
      {#if layer.states.length}
        <button onclick={() => editLayer((l) => l.transitions.push({ from: "any", to: l.states[0].id, duration: 0 }))}>+ Transition</button>
      {/if}
      <p class="muted small">Starts at: {stateName(layer, layer.transitions.find((t) => t.from === "entry")?.to ?? "") || "nothing"}</p>
    {/if}
    <button class="danger" onclick={() => ed.commit((d) => d.machines.splice(0, 1))}>Delete state machine</button>
  {/if}
</section>

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 3px;
  }
  li {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  li > span {
    flex: 1;
  }
  .tr select {
    min-width: 0;
    flex: 1;
  }
  .tr input {
    width: 4em;
  }
  .x {
    border: 0;
    background: none;
    color: var(--muted);
  }
  h3 {
    margin: 6px 0 0;
    font-size: 12px;
    text-transform: uppercase;
    color: var(--muted);
  }
  .row {
    display: grid;
    grid-template-columns: 50px 1fr;
    gap: 6px;
    align-items: center;
  }
</style>
