<script lang="ts">
  import { ed } from "../store.svelte.ts";

  // The runtime is loaded by index.html from ./runtime/ (see scripts/fetch-runtime.mjs).
  const runtime = typeof rive === "undefined" ? null : rive;
  runtime?.RuntimeLoader.setWasmUrl(new URL("./runtime/rive.wasm", document.baseURI).href);

  let canvas: HTMLCanvasElement;
  let status = $state("");
  let error = $state(runtime ? "" : "No runtime in ./runtime/: run `yarn runtime`.");
  let bytes = $state(0);
  let instance: InstanceType<typeof rive.Rive> | null = null;

  // Rebuild the .riv shortly after each committed change.
  $effect(() => {
    ed.revision;
    const doc = $state.snapshot(ed.doc);
    const t = setTimeout(() => build(doc.machines[0]?.name, doc.animations[0]?.name), 250);
    return () => clearTimeout(t);
  });

  function build(machine?: string, animation?: string) {
    if (!runtime) return;
    if (ed.problems.length) {
      error = ed.problems[0];
      return;
    }
    let data: Uint8Array;
    try {
      data = ed.exportRiv();
    } catch (e) {
      error = String(e);
      return;
    }
    error = "";
    bytes = data.length;
    instance?.cleanup();
    instance = new runtime.Rive({
      buffer: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer,
      canvas,
      autoplay: true,
      ...(machine ? { stateMachine: machine } : animation ? { animations: animation } : {}),
      onLoad: () => {
        instance?.resizeDrawingSurfaceToCanvas();
        status = machine ? `state machine "${machine}"` : animation ? `animation "${animation}"` : "static";
      },
      onLoadError: (e) => (error = "The runtime could not load the file: " + String((e as { data?: unknown })?.data ?? e)),
    });
  }

  $effect(() => () => instance?.cleanup());
</script>

<section class="panel">
  <header>
    <h2>Rive preview</h2>
    <span class="muted small">real runtime</span>
  </header>
  <canvas bind:this={canvas} width="400" height="400"></canvas>
  {#if error}
    <p class="err small">{error}</p>
  {:else}
    <p class="muted small">Playing {status} · {bytes} bytes</p>
  {/if}
</section>

<style>
  canvas {
    width: 100%;
    aspect-ratio: 1;
    /* checkerboard shows transparent parts of the artboard */
    background: repeating-conic-gradient(#d6d6d6 0 25%, #f4f4f4 0 50%) 0 0 / 16px 16px;
    border-radius: 6px;
  }
  .err {
    color: var(--danger);
  }
</style>
