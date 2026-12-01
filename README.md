# riv-forge

[![open the editor](https://img.shields.io/badge/open-the%20editor-2f6fd6)](https://philippe-alfaiate.github.io/riv-forge/)
[![riv-runtime-kit](https://img.shields.io/github/v/release/philippe-alfaiate/riv-runtime-kit?label=riv-runtime-kit)](https://github.com/philippe-alfaiate/riv-runtime-kit/releases)
[![pages](https://github.com/philippe-alfaiate/riv-forge/actions/workflows/pages.yml/badge.svg)](https://github.com/philippe-alfaiate/riv-forge/actions/workflows/pages.yml)

> **Not affiliated with, endorsed by, or supported by Rive.** This is an independent
> project, free and open source (MIT). "Rive" is a trademark of its owner, used here
> only to say which files the editor makes.

A free browser editor for Rive `.riv` animations: draw shapes, key them on a timeline
with easing curves, add a state machine and an unsigned scripted effect, and export a
`.riv` file.

**Open it: https://philippe-alfaiate.github.io/riv-forge/**. Nothing to install; your
work stays in your browser.

## Why

Making `.riv` files normally requires Rive's editor. riv-forge does it in the browser
with open-source parts: [riv-forge-lib](https://github.com/philippe-alfaiate/riv-forge-lib)
writes the files, and the preview plays them in a real Rive web runtime from
[riv-runtime-kit](https://github.com/philippe-alfaiate/riv-runtime-kit), which also runs
unsigned scripts.

## What you can do

| Area | What |
|---|---|
| Layers | groups (pivots other objects hang from), ellipses, rectangles, lines and polygons, with fill and stroke |
| Canvas | click to select (Alt+click selects the group), drag to move, drag the round handle to rotate, drag a line's square handles to move its points |
| Inspector | position, rotation, scale, opacity, size, points, colors with opacity (background included, transparency shown on a checkerboard); with an animation open, ◆ keys a property at the current frame, and changing a keyed property sets its key |
| Timeline | scrub, play (Space), drag keys to retime, click a key to choose its easing (presets or a cubic-bezier curve with handles) |
| Effects | **Dashes (unsigned script)** on any stroke: dash, gap and offset, all animatable |
| States | a state machine whose states play animations; the Entry transition picks the first |
| Rive preview | the document encoded to `.riv` and played by a real Rive web runtime, on every change |
| Files | Save / Open project JSON, Export `.riv`, **Recover from .riv** (a recovery attempt for a lost project: rebuilds it from a `.riv` riv-forge exported), Undo / Redo, autosave in the browser |

**Example: stick man** loads a walk cycle on a road whose center dashes are drawn by an
unsigned Luau script. The road moves with the planted foot (computed from the leg
rotations), so the foot doesn't slide.

### Unsigned scripts

The dash effect is a Luau script stored unsigned in the `.riv` file. The preview runs it
because it uses a riv-runtime-kit `SIGNATURE=none` runtime. Official Rive runtimes only
run scripts signed by Rive: they play the rest of the file, but draw nothing for a stroke
that uses the effect. That `none` runtime is meant for files you make yourself, which is
exactly what the editor plays.

## Requirements

To use it: a recent browser. To develop: Node 24 and Yarn.

## Quick start

```sh
yarn install
yarn dev            # http://127.0.0.1:5174/ (fetches the runtime on first run)
```

## Using it

```sh
yarn runtime        # re-fetch the latest riv-runtime-kit release into public/runtime/
yarn runtime:npm    # or use the official @rive-app/canvas instead (scripts won't run)
yarn check          # svelte-check
yarn build          # static site in dist/ (relative paths: works from any URL)
```

The header shows which runtime the preview loaded (version and source).

### Publishing

The `pages` workflow builds the site with the latest riv-runtime-kit release and
publishes it on GitHub Pages: on every push to `main`, daily (to pick up new runtime
releases), and on demand.

## Tested

The production build is checked under a sub-path (as GitHub Pages serves it): the stick
man loads, the preview plays its state machine with the riv-runtime-kit runtime, and the
road dashes move. `yarn check` type-checks the app. The `.riv` output itself is tested in
riv-forge-lib, in both the official and the `none` runtime.

## Roadmap

### Done

| Editor feature | Library item |
|---|---|
| <ul><li>[x] Layers: groups, ellipses, rectangles, lines, polygons</li></ul> | Shapes |
| <ul><li>[x] Canvas: select, move, rotate, edit line points</li></ul> | Shapes |
| <ul><li>[x] Fill and stroke with opacity, background opacity</li></ul> | Paint, Artboards |
| <ul><li>[x] Inspector with auto-key</li></ul> | Animation |
| <ul><li>[x] Timeline: scrub, play, retime keys, easing curve editor</li></ul> | Animation |
| <ul><li>[x] States panel: animation states, transitions</li></ul> | State machines |
| <ul><li>[x] Dash effect on strokes (unsigned script), keyable</li></ul> | Scripted effects |
| <ul><li>[x] Save / Open project JSON, Export `.riv`</li></ul> | Project documents |
| <ul><li>[x] Recover from `.riv`</li></ul> | Recovery |
| <ul><li>[x] Live preview in the latest riv-runtime-kit runtime</li></ul> | Tests |

### Needs riv-forge-lib first

Each item follows the
[riv-forge-lib roadmap](https://github.com/philippe-alfaiate/riv-forge-lib#roadmap):
the library learns to write the feature, then the editor gets a way to make it.

| Editor feature | Library item |
|---|---|
| <ul><li>[ ] Pen tool and curve handles</li></ul> | Curved paths |
| <ul><li>[ ] State machine inputs and conditions, driven from the preview</li></ul> | State machine inputs and conditions |
| <ul><li>[ ] Gradient editor</li></ul> | Gradients |
| <ul><li>[ ] Import SVG as layers</li></ul> | SVG import |
| <ul><li>[ ] Image layers</li></ul> | Images |
| <ul><li>[ ] Bones: create, bind and animate a skeleton</li></ul> | Bones and skinning |
| <ul><li>[ ] Clipping, masks, blend modes, feather</li></ul> | Clipping, masks, blend modes, feather |
| <ul><li>[ ] Trim path and native dashes on strokes</li></ul> | Native trim path and dashes |
| <ul><li>[ ] Listeners: test pointer interactions in the preview</li></ul> | Listeners and events |
| <ul><li>[ ] Text layers</li></ul> | Text |
| <ul><li>[ ] Constraints (IK for limbs)</li></ul> | Constraints |
| <ul><li>[ ] Several artboards, nested artboards</li></ul> | Nested and multiple artboards |

### Editor only

- [x] Undo / redo, autosave in the browser
- [x] Stick man example (walk generated from the planted foot)
- [x] Published on GitHub Pages, rebuilt daily with the latest runtime
- [ ] Duplicate, copy and paste, multi-select
- [ ] Canvas zoom and pan
- [ ] Onion skin on the timeline
- [ ] Official-runtime preview side by side (shows what plays without unsigned scripts)

## Legal

- **No affiliation.** Not affiliated with, endorsed by, or supported by Rive.
- **License.** MIT (see `LICENSE`). The preview downloads a build of Rive's MIT-licensed
  web runtime from riv-runtime-kit's releases; it is not stored in this repository.
- **Trademark.** "Rive" is a trademark of its owner.
- This is not legal advice.

## Files

| Path | What |
|---|---|
| `src/App.svelte`, `src/components/` | the editor UI |
| `src/store.svelte.ts` | document state, auto-key, undo/redo, autosave |
| `src/examples/stickman.json` | the built-in example |
| `scripts/fetch-runtime.mjs` | puts a Rive web runtime in `public/runtime/` |
| `.github/workflows/pages.yml` | build and publish to GitHub Pages |
