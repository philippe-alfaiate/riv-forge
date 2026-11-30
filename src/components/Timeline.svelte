<script lang="ts">
  import EaseEditor from "./EaseEditor.svelte";
  import { ed, type KeySel } from "../store.svelte.ts";
  import { round2 } from "../util.ts";
  import type { DocAnimation } from "riv-forge-lib";

  let anim = $derived(ed.anim);
  let rows = $derived(
    anim
      ? [...anim.tracks]
          .map((t) => ({ t, o: ed.obj(t.object) }))
          .sort((a, b) => ed.doc.objects.indexOf(a.o!) - ed.doc.objects.indexOf(b.o!) || a.t.prop.localeCompare(b.t.prop))
      : [],
  );
  let sk = $derived(ed.selectedKey());
  let ticks = $derived(anim ? Array.from({ length: Math.floor(anim.duration / 5) + 1 }, (_, i) => i * 5) : []);

  // ---- playback ------------------------------------------------------------
  $effect(() => {
    if (!ed.playing || !anim) return;
    const a = anim;
    let last = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      const f = ed.frame + ((now - last) / 1000) * a.fps;
      last = now;
      if (f >= a.duration) {
        if (a.loop === "oneShot") {
          ed.frame = a.duration;
          ed.playing = false;
          return;
        }
        ed.frame = f % a.duration;
      } else ed.frame = f;
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  });

  function togglePlay() {
    if (!anim) return;
    if (!ed.playing && ed.frame >= anim.duration) ed.frame = 0;
    ed.playing = !ed.playing;
  }

  // ---- scrub and key drags -------------------------------------------------
  let lane = $state<HTMLElement>();
  function frameAt(e: PointerEvent): number {
    const r = lane!.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    return Math.round(p * (anim?.duration ?? 0));
  }

  let scrubbing = false;
  let keyDrag: KeySel | null = null;

  function scrubStart(e: PointerEvent) {
    ed.playing = false;
    scrubbing = true;
    ed.frame = frameAt(e);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function keyStart(e: PointerEvent, sel: KeySel) {
    e.stopPropagation();
    ed.playing = false;
    ed.selKey = sel;
    ed.selected = sel.object;
    ed.frame = sel.frame;
    keyDrag = { ...sel };
    ed.beginDrag();
    lane!.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (scrubbing) ed.frame = frameAt(e);
    else if (keyDrag) {
      const f = frameAt(e);
      if (ed.moveKey(keyDrag, f)) {
        keyDrag = { ...keyDrag, frame: f };
        ed.frame = f;
      }
    }
  }
  function up() {
    if (keyDrag) ed.dragged();
    scrubbing = false;
    keyDrag = null;
  }

  const pct = (f: number, a: DocAnimation) => `${(f / a.duration) * 100}%`;
</script>

<section class="timeline">
  <div class="bar">
    <select value={ed.animId ?? ""} onchange={(e) => ((ed.animId = e.currentTarget.value || null), (ed.frame = 0), (ed.selKey = null))}>
      {#if !ed.doc.animations.length}<option value="">No animation</option>{/if}
      {#each ed.doc.animations as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
    </select>
    <button onclick={() => ed.addAnimation()}>+ Animation</button>
    {#if anim}
      <button class="play" onclick={togglePlay} title="Play / pause (Space)">{ed.playing ? "❚❚" : "▶"}</button>
      <span class="frame">frame <b>{ed.intFrame}</b> / {anim.duration} · {round2(ed.frame / anim.fps)} s</span>
      <label>Name <input class="w8" value={anim.name} onchange={(e) => ed.editAnimation((a) => (a.name = e.currentTarget.value || a.id))} /></label>
      <label>Frames <input class="w4" type="number" min="1" value={anim.duration} onchange={(e) => ed.editAnimation((a) => (a.duration = Math.max(1, Math.round(+e.currentTarget.value || 1))))} /></label>
      <label>FPS <input class="w4" type="number" min="1" value={anim.fps} onchange={(e) => ed.editAnimation((a) => (a.fps = Math.max(1, Math.round(+e.currentTarget.value || 60))))} /></label>
      <select value={anim.loop} onchange={(e) => ed.editAnimation((a) => (a.loop = e.currentTarget.value as DocAnimation["loop"]))}>
        <option value="loop">Loop</option>
        <option value="pingPong">Ping-pong</option>
        <option value="oneShot">One shot</option>
      </select>
      <button class="danger" onclick={() => ed.deleteAnimation(anim!.id)}>Delete</button>
    {/if}
  </div>

  {#if anim}
    <div class="body">
      <div class="grid" onpointermove={move} onpointerup={up} role="presentation">
        <div class="label head">Track</div>
        <div class="lane ruler" bind:this={lane} onpointerdown={scrubStart} role="slider" aria-label="Current frame" aria-valuenow={ed.intFrame} tabindex="0">
          {#each ticks as t (t)}
            <span class="tick" style="left: {pct(t, anim)}">{t % 10 === 0 ? t : ""}</span>
          {/each}
          <span class="head-line" style="left: {pct(ed.frame, anim)}"></span>
        </div>
        {#each rows as { t, o } (t.object + t.prop)}
          <button class="label" class:sel={ed.selected === t.object} onclick={() => (ed.selected = t.object)}>
            {o?.name ?? t.object} <span class="muted">· {t.prop}</span>
          </button>
          <div class="lane" onpointerdown={scrubStart} role="presentation">
            <span class="head-line" style="left: {pct(ed.frame, anim)}"></span>
            {#each t.keys as k (k.frame)}
              <button
                class="key"
                class:sel={ed.selKey?.object === t.object && ed.selKey?.prop === t.prop && ed.selKey?.frame === k.frame}
                class:curve={Array.isArray(k.ease)}
                class:hold={k.ease === "hold"}
                style="left: {pct(k.frame, anim)}"
                title="frame {k.frame}: {round2(k.value)}"
                onpointerdown={(e) => keyStart(e, { object: t.object, prop: t.prop, frame: k.frame })}
              ></button>
            {/each}
          </div>
        {:else}
          <div class="label muted">—</div>
          <div class="lane empty muted">Select an object and click ◆ next to a property in the Inspector to key it at the current frame.</div>
        {/each}
      </div>

      <aside class="keypanel">
        {#if sk}
          <h3>Key</h3>
          <p class="small">{ed.obj(sk.track.object)?.name} · {sk.track.prop}<br />frame {sk.key.frame}, value {round2(sk.key.value)}</p>
          {#if sk.next}
            <EaseEditor ease={sk.key.ease} />
            <p class="muted small">Curve from this key to frame {sk.next.frame}.</p>
          {:else}
            <p class="muted small">Last key: easing applies only between keys.</p>
          {/if}
          <button class="danger" onclick={() => ed.deleteSelectedKey()}>Delete key</button>
        {:else}
          <p class="muted small">Click a key ◆ to edit its easing. Drag keys to retime them.</p>
        {/if}
      </aside>
    </div>
  {:else}
    <p class="muted small pad">No animation yet. Click "+ Animation" to start one.</p>
  {/if}
</section>

<style>
  .timeline {
    display: grid;
    grid-template-rows: auto 1fr;
    min-height: 0;
    border-top: 1px solid var(--line);
    background: var(--panel);
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    padding: 6px 8px;
    border-bottom: 1px solid var(--line);
  }
  .bar label {
    display: flex;
    gap: 4px;
    align-items: center;
  }
  .w4 {
    width: 4.5em;
  }
  .w8 {
    width: 8em;
  }
  .play {
    width: 34px;
  }
  .frame {
    font-variant-numeric: tabular-nums;
    min-width: 13em;
  }
  .body {
    display: grid;
    grid-template-columns: 1fr 230px;
    min-height: 0;
  }
  .grid {
    display: grid;
    grid-template-columns: 190px 1fr;
    grid-auto-rows: 24px;
    overflow: auto;
    padding: 0 14px 8px 0;
    align-content: start;
  }
  .label {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0 8px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
  }
  .label.sel {
    background: var(--sel-bg);
  }
  .lane {
    position: relative;
    border-bottom: 1px solid var(--line);
    cursor: ew-resize;
  }
  .lane.empty {
    cursor: default;
    display: flex;
    align-items: center;
    font-size: 12px;
    padding-left: 8px;
  }
  .ruler {
    border-bottom: 1px solid var(--muted);
  }
  .tick {
    position: absolute;
    bottom: 0;
    height: 6px;
    border-left: 1px solid var(--muted);
    font-size: 10px;
    padding-left: 2px;
    line-height: 0;
    color: var(--muted);
  }
  .tick:nth-child(2n + 1) {
    height: 10px;
  }
  .head-line {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 0;
    border-left: 2px solid var(--sel);
    pointer-events: none;
  }
  .key {
    position: absolute;
    top: 50%;
    width: 11px;
    height: 11px;
    padding: 0;
    border: 1.5px solid var(--key);
    background: var(--panel);
    transform: translate(-50%, -50%) rotate(45deg);
    cursor: grab;
  }
  .key.curve {
    background: var(--key-soft);
  }
  .key.hold {
    border-radius: 0;
    background: var(--muted);
  }
  .key.sel {
    background: var(--key);
    outline: 2px solid var(--sel);
  }
  .keypanel {
    border-left: 1px solid var(--line);
    padding: 6px 10px;
    overflow: auto;
  }
  h3 {
    margin: 0 0 4px;
    font-size: 12px;
    text-transform: uppercase;
    color: var(--muted);
  }
  .pad {
    padding: 8px;
  }
</style>
