<script lang="ts">
  import Layers from "./components/Layers.svelte";
  import Canvas from "./components/Canvas.svelte";
  import Inspector from "./components/Inspector.svelte";
  import Timeline from "./components/Timeline.svelte";
  import Machines from "./components/Machines.svelte";
  import RivePreview from "./components/RivePreview.svelte";
  import { ed } from "./store.svelte.ts";
  import { download } from "./util.ts";
  import { checkDoc, recoverDoc, UnsupportedRiv, type Doc } from "riv-forge-lib";
  import stickman from "./examples/stickman.json";

  let fileInput: HTMLInputElement;
  let rivInput: HTMLInputElement;
  let message = $state("");

  // Which runtime ./runtime/ holds (written by scripts/fetch-runtime.mjs).
  type RuntimeSource = { source: string; release?: string; url?: string; version: string; signature: string };
  let runtimeInfo = $state<RuntimeSource | null>(null);
  fetch("./runtime/source.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => (runtimeInfo = j))
    .catch(() => {});

  function say(m: string) {
    message = m;
    setTimeout(() => message === m && (message = ""), 4000);
  }

  const baseName = () => ed.doc.artboard.name.replace(/[^\w.-]+/g, "_") || "artboard";

  function saveJson() {
    download(`${baseName()}.rivforge.json`, JSON.stringify($state.snapshot(ed.doc), null, 1), "application/json");
    say("Saved project JSON");
  }

  function exportRiv() {
    try {
      const bytes = ed.exportRiv();
      download(`${baseName()}.riv`, bytes as Uint8Array<ArrayBuffer>, "application/octet-stream");
      say(`Exported ${baseName()}.riv (${bytes.length} bytes)`);
    } catch (e) {
      say(String(e));
    }
  }

  async function open(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const doc = JSON.parse(await f.text()) as Doc;
      const errs = checkDoc(doc);
      if (!doc.objects || !doc.artboard) throw new Error("not a riv-forge project");
      ed.load(doc);
      say(errs.length ? `Opened with ${errs.length} problem(s)` : `Opened ${f.name}`);
    } catch (err) {
      say(`Could not open ${f.name}: ${err}`);
    }
    fileInput.value = "";
  }

  /** Rebuild a project from a .riv file exported by riv-forge (best effort). */
  async function recover(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const { doc, notes } = recoverDoc(new Uint8Array(await f.arrayBuffer()));
      ed.load(doc);
      say(notes.length ? `Recovered ${f.name}, with ${notes.length} note(s): ${notes[0]}` : `Recovered the project from ${f.name}`);
    } catch (err) {
      say(
        err instanceof UnsupportedRiv
          ? `Can't recover ${f.name}: ${err.message}. Only .riv files exported by riv-forge can be recovered.`
          : `Can't recover ${f.name}: ${err}`,
      );
    }
    rivInput.value = "";
  }

  function onkey(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    if (t.matches("input, select, textarea")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) ed.redo();
      else ed.undo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
      e.preventDefault();
      ed.redo();
    } else if (e.key === " ") {
      e.preventDefault();
      if (ed.anim) ed.playing = !ed.playing;
    } else if (e.key === "Delete" || e.key === "Backspace") {
      if (ed.selKey) ed.deleteSelectedKey();
      else if (ed.selected) ed.deleteObject(ed.selected);
    } else if (e.key === "ArrowRight" && ed.anim) {
      ed.frame = Math.min(ed.anim.duration, ed.intFrame + 1);
    } else if (e.key === "ArrowLeft" && ed.anim) {
      ed.frame = Math.max(0, ed.intFrame - 1);
    }
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="app">
  <header class="top">
    <strong class="logo">riv-forge</strong>
    <a class="about small" href="https://github.com/philippe-alfaiate/riv-forge" target="_blank" rel="noopener"
      title="Free, open-source (MIT). Independent project, not affiliated with or endorsed by Rive.">MIT · not affiliated with Rive</a>
    <button onclick={() => ed.newDoc()}>New</button>
    <button onclick={() => fileInput.click()}>Open…</button>
    <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={open} />
    <button onclick={saveJson}>Save JSON</button>
    <button
      onclick={() => rivInput.click()}
      title="Recovery attempt: rebuild a project from a .riv file exported by riv-forge. Use it when the project JSON is lost."
      >Recover from .riv…</button
    >
    <input bind:this={rivInput} type="file" accept=".riv" hidden onchange={recover} />
    <button class="primary" onclick={exportRiv} disabled={ed.problems.length > 0}>Export .riv</button>
    <span class="sep"></span>
    <button onclick={() => ed.undo()} title="Undo (Ctrl+Z)">Undo</button>
    <button onclick={() => ed.redo()} title="Redo (Ctrl+Shift+Z)">Redo</button>
    <span class="sep"></span>
    <button onclick={() => (ed.load(structuredClone(stickman) as Doc), say("Loaded the stick man example"))}>Example: stick man</button>
    <span class="grow"></span>
    {#if ed.problems.length}
      <span class="err small" title={ed.problems.join("\n")}>⚠ {ed.problems.length} problem(s): {ed.problems[0]}</span>
    {:else if message}
      <span class="small">{message}</span>
    {:else}
      <span class="muted small">Autosaved in this browser</span>
    {/if}
    {#if runtimeInfo}
      <a class="runtime small" href={runtimeInfo.url ?? "https://www.npmjs.com/package/@rive-app/canvas"} target="_blank" rel="noopener"
        title="Runtime used by the preview">
        runtime {runtimeInfo.version.replace("@rive-app/canvas@", "")} · {runtimeInfo.source === "riv-runtime-kit" ? `riv-runtime-kit, ${runtimeInfo.signature}` : "official"}
      </a>
    {/if}
  </header>

  <aside class="left"><Layers /></aside>
  <main class="center"><Canvas /></main>
  <aside class="right">
    <Inspector />
    <Machines />
    <RivePreview />
  </aside>
  <footer class="bottom"><Timeline /></footer>
</div>

<style>
  .app {
    height: 100vh;
    display: grid;
    grid-template-columns: 250px 1fr 300px;
    grid-template-rows: auto 1fr 290px;
    grid-template-areas:
      "top top top"
      "left center right"
      "bottom bottom right";
  }
  .top {
    grid-area: top;
    display: flex;
    gap: 6px;
    align-items: center;
    padding: 6px 10px;
    border-bottom: 1px solid var(--line);
    background: var(--panel);
    min-width: 0;
  }
  .about {
    color: var(--muted);
    text-decoration: none;
    margin-right: 6px;
  }
  .about:hover {
    text-decoration: underline;
  }
  .runtime {
    color: var(--muted);
    text-decoration: none;
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 1px 8px;
    white-space: nowrap;
  }
  .runtime:hover {
    color: var(--text);
  }
  .logo {
    margin-right: 8px;
    letter-spacing: 0.02em;
  }
  .sep {
    width: 1px;
    height: 20px;
    background: var(--line);
    margin: 0 4px;
  }
  .grow {
    flex: 1;
  }
  .top .err,
  .top .small {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    max-width: 40vw;
  }
  .left {
    grid-area: left;
    display: flex;
    min-height: 0;
    border-right: 1px solid var(--line);
    background: var(--panel);
  }
  .center {
    grid-area: center;
    min-height: 0;
    min-width: 0;
    background: var(--bg);
  }
  .right {
    grid-area: right;
    overflow-y: auto;
    overflow-x: hidden;
    border-left: 1px solid var(--line);
    background: var(--panel);
    display: flex;
    flex-direction: column;
  }
  /* Panels keep their full height; the column scrolls instead of squeezing them. */
  .right > :global(*) {
    flex-shrink: 0;
  }
  .bottom {
    grid-area: bottom;
    min-height: 0;
    display: grid;
  }
</style>
