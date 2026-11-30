<script lang="ts">
  import { ed } from "../store.svelte.ts";
  import type { DocObject, ObjKind } from "riv-forge-lib";

  const icons: Record<ObjKind, string> = { group: "▸", ellipse: "○", rect: "□", polyline: "╱" };

  /** Rows: depth-first, front-most first (reverse of draw order). */
  let rows = $derived.by(() => {
    const out: { o: DocObject; depth: number }[] = [];
    const walk = (parent: string | null, depth: number) => {
      const kids = ed.doc.objects.filter((o) => o.parent === parent);
      for (let i = kids.length - 1; i >= 0; i--) {
        out.push({ o: kids[i], depth });
        if (kids[i].kind === "group") walk(kids[i].id, depth + 1);
      }
    };
    walk(null, 0);
    return out;
  });

  let animated = $derived(new Set(ed.anim?.tracks.map((t) => t.object) ?? []));
</script>

<section class="panel">
  <header>
    <h2>Layers</h2>
    <span class="muted">top = front</span>
  </header>
  <div class="add">
    <button onclick={() => ed.addObject("group")} title="Add a group (a pivot other objects hang from)">+ Group</button>
    <button onclick={() => ed.addObject("ellipse")}>+ Ellipse</button>
    <button onclick={() => ed.addObject("rect")}>+ Rect</button>
    <button onclick={() => ed.addObject("polyline")}>+ Line</button>
  </div>
  <p class="muted small">New objects go inside the selected group.</p>
  <ul>
    {#each rows as { o, depth } (o.id)}
      <li>
        <button class="row" class:sel={ed.selected === o.id} style="padding-left: {8 + depth * 14}px" onclick={() => (ed.selected = o.id)}>
          <span class="icon">{icons[o.kind]}</span>
          <span class="name">{o.name}</span>
          {#if animated.has(o.id)}<span class="dot" title="Animated in this animation">◆</span>{/if}
        </button>
      </li>
    {:else}
      <li class="muted empty">No objects yet. Add one above.</li>
    {/each}
  </ul>
  {#if ed.selectedObj}
    {@const o = ed.selectedObj}
    <div class="actions">
      <button onclick={() => ed.restack(o.id, 1)} title="Bring forward">▲</button>
      <button onclick={() => ed.restack(o.id, -1)} title="Send backward">▼</button>
      {#if o.parent}<button onclick={() => (ed.selected = o.parent)} title="Select parent group">Parent</button>{/if}
      <button class="danger" onclick={() => ed.deleteObject(o.id)}>Delete</button>
    </div>
  {/if}
</section>

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    overflow: auto;
    flex: 1;
  }
  .row {
    display: flex;
    gap: 6px;
    align-items: center;
    width: 100%;
    border: 0;
    border-radius: 4px;
    background: none;
    text-align: left;
    padding: 3px 8px;
    font: inherit;
    color: inherit;
  }
  .row:hover {
    background: var(--hover);
  }
  .row.sel {
    background: var(--sel-bg);
  }
  .icon {
    width: 14px;
    color: var(--muted);
  }
  .name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dot {
    color: var(--key);
    font-size: 10px;
  }
  .add,
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .empty {
    padding: 8px;
  }
</style>
