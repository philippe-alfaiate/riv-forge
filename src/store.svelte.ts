import {
  objectProps,
  checkDoc,
  docToRiv,
  emptyDoc,
  findAnimation,
  poseAt,
  valueOf,
  type DocProp,
  type Doc,
  type DocAnimation,
  type DocEase,
  type DocObject,
  type DocTrack,
  type ObjKind,
} from "riv-forge-lib";

const STORAGE_KEY = "riv-forge.doc";

export interface KeySel {
  object: string;
  prop: DocProp;
  frame: number;
}

function uid(doc: Doc, base: string): string {
  const taken = new Set<string>([
    ...doc.objects.map((o) => o.id),
    ...doc.animations.map((a) => a.id),
    ...doc.machines.flatMap((m) => [m.id, ...m.layers.flatMap((l) => l.states.map((s) => s.id))]),
  ]);
  for (let i = 1; ; i++) {
    const id = `${base}-${i}`;
    if (!taken.has(id)) return id;
  }
}

class Editor {
  doc = $state<Doc>(emptyDoc());
  selected = $state<string | null>(null);
  animId = $state<string | null>(null);
  frame = $state(0);
  playing = $state(false);
  selKey = $state<KeySel | null>(null);
  /** Bumped on every committed change, for consumers that rebuild (Rive preview). */
  revision = $state(0);

  private past: string[] = [];
  private future: string[] = [];

  anim = $derived<DocAnimation | undefined>(findAnimation(this.doc, this.animId));
  pose = $derived(poseAt(this.anim, this.frame));
  problems = $derived(checkDoc(this.doc));
  selectedObj = $derived<DocObject | undefined>(this.doc.objects.find((o) => o.id === this.selected));

  constructor() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) this.load(JSON.parse(saved), false);
    } catch {
      /* no saved document */
    }
  }

  // ---- history -------------------------------------------------------------

  /** Apply a change as one undoable step. */
  commit(fn: (doc: Doc) => void): void {
    this.past.push(JSON.stringify($state.snapshot(this.doc)));
    if (this.past.length > 200) this.past.shift();
    this.future = [];
    fn(this.doc);
    this.changed();
  }

  /** For continuous edits (drags): snapshot once at the start, then mutate freely. */
  beginDrag(): void {
    this.past.push(JSON.stringify($state.snapshot(this.doc)));
    this.future = [];
  }
  dragged(): void {
    this.changed();
  }

  undo(): void {
    const prev = this.past.pop();
    if (!prev) return;
    this.future.push(JSON.stringify($state.snapshot(this.doc)));
    this.doc = JSON.parse(prev);
    this.fixSelection();
    this.changed();
  }

  redo(): void {
    const next = this.future.pop();
    if (!next) return;
    this.past.push(JSON.stringify($state.snapshot(this.doc)));
    this.doc = JSON.parse(next);
    this.fixSelection();
    this.changed();
  }

  get canUndo() {
    return this.past.length > 0;
  }

  private changed(): void {
    this.revision++;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify($state.snapshot(this.doc)));
    } catch {
      /* storage full or blocked */
    }
  }

  private fixSelection(): void {
    if (this.selected && !this.doc.objects.some((o) => o.id === this.selected)) this.selected = null;
    if (this.animId && !this.doc.animations.some((a) => a.id === this.animId)) this.animId = this.doc.animations[0]?.id ?? null;
    this.selKey = null;
  }

  load(doc: Doc, undoable = true): void {
    if (undoable) this.past.push(JSON.stringify($state.snapshot(this.doc)));
    this.doc = doc;
    this.selected = null;
    this.selKey = null;
    this.frame = 0;
    this.playing = false;
    this.animId = doc.animations[0]?.id ?? null;
    this.changed();
  }

  newDoc(): void {
    this.load(emptyDoc());
  }

  exportRiv(): Uint8Array {
    return docToRiv($state.snapshot(this.doc) as Doc).encode();
  }

  // ---- objects -------------------------------------------------------------

  obj(id: string): DocObject | undefined {
    return this.doc.objects.find((o) => o.id === id);
  }

  /** Where a new object goes: inside the selected group, or next to the selected shape. */
  private insertParent(): string | null {
    const s = this.selectedObj;
    if (!s) return null;
    return s.kind === "group" ? s.id : s.parent;
  }

  addObject(kind: ObjKind): void {
    const parent = this.insertParent();
    const center = parent === null;
    const cx = center ? this.doc.artboard.width / 2 : 0;
    const cy = center ? this.doc.artboard.height / 2 : 0;
    const stroke = { color: 0xff2b2b2b, thickness: 6, cap: "round" as const, join: "round" as const };
    this.commit((doc) => {
      const id = uid(doc, kind);
      const o: DocObject = {
        id,
        parent,
        kind,
        name: id,
        x: cx,
        y: cy,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        fill: null,
        stroke: null,
      };
      if (kind === "ellipse" || kind === "rect") {
        o.width = 60;
        o.height = 60;
        o.fill = { color: 0xff6b8fb8 };
      }
      if (kind === "rect") o.radius = 0;
      if (kind === "polyline") {
        o.points = [
          [0, 0],
          [0, 50],
        ];
        o.closed = false;
        o.stroke = stroke;
      }
      doc.objects.push(o);
      this.selected = id;
    });
  }

  descendants(id: string): Set<string> {
    const out = new Set<string>([id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const o of this.doc.objects) {
        if (o.parent && out.has(o.parent) && !out.has(o.id)) {
          out.add(o.id);
          grew = true;
        }
      }
    }
    return out;
  }

  deleteObject(id: string): void {
    const gone = this.descendants(id);
    this.commit((doc) => {
      doc.objects = doc.objects.filter((o) => !gone.has(o.id));
      for (const a of doc.animations) a.tracks = a.tracks.filter((t) => !gone.has(t.object));
      if (this.selected && gone.has(this.selected)) this.selected = null;
      this.selKey = null;
    });
  }

  /** Move an object one step in draw order among its siblings (+1 = toward the front). */
  restack(id: string, dir: 1 | -1): void {
    const o = this.obj(id);
    if (!o) return;
    const sibs = this.doc.objects.filter((x) => x.parent === o.parent);
    const i = sibs.indexOf(o);
    const other = sibs[i + dir];
    if (!other) return;
    this.commit((doc) => {
      const a = doc.objects.findIndex((x) => x.id === id);
      const b = doc.objects.findIndex((x) => x.id === other.id);
      [doc.objects[a], doc.objects[b]] = [doc.objects[b], doc.objects[a]];
    });
  }

  reparent(id: string, parent: string | null): void {
    if (parent !== null && this.descendants(id).has(parent)) return;
    this.commit((doc) => {
      const i = doc.objects.findIndex((x) => x.id === id);
      const [o] = doc.objects.splice(i, 1);
      o.parent = parent;
      doc.objects.push(o); // front-most among new siblings
    });
  }

  /** Edit a non-animatable field. */
  edit(id: string, fn: (o: DocObject) => void): void {
    this.commit((doc) => {
      const o = doc.objects.find((x) => x.id === id);
      if (o) fn(o);
    });
  }

  // ---- animation values ----------------------------------------------------

  track(objectId: string, prop: DocProp, anim = this.anim): DocTrack | undefined {
    return anim?.tracks.find((t) => t.object === objectId && t.prop === prop);
  }

  /** The value shown for a property at the current frame. */
  value(o: DocObject, prop: DocProp): number {
    return valueOf(o, prop, this.pose);
  }

  get intFrame(): number {
    return Math.round(this.frame);
  }

  /**
   * Set a property. If the current animation keys it, this sets (or adds) the
   * key at the current frame; otherwise it changes the object's base value.
   */
  setValue(o: DocObject, prop: DocProp, value: number, live = false): void {
    const apply = (doc: Doc) => {
      const obj = doc.objects.find((x) => x.id === o.id)!;
      const anim = findAnimation(doc, this.animId);
      const t = anim?.tracks.find((x) => x.object === o.id && x.prop === prop);
      if (t) this.putKey(t, this.intFrame, value);
      else setBase(obj, prop, value);
    };
    if (live) {
      apply(this.doc);
    } else {
      this.commit(apply);
    }
  }

  private putKey(t: DocTrack, frame: number, value: number): void {
    const k = t.keys.find((x) => x.frame === frame);
    if (k) {
      k.value = value;
      return;
    }
    const before = [...t.keys].reverse().find((x) => x.frame < frame);
    t.keys.push({ frame, value, ease: before ? structuredClone($state.snapshot(before.ease)) as DocEase : "linear" });
    t.keys.sort((a, b) => a.frame - b.frame);
  }

  /** Toggle a key for a property at the current frame (creating the track if needed). */
  toggleKey(o: DocObject, prop: DocProp): void {
    if (!this.anim) return;
    const value = this.value(o, prop);
    const frame = this.intFrame;
    this.commit((doc) => {
      const anim = findAnimation(doc, this.animId)!;
      let t = anim.tracks.find((x) => x.object === o.id && x.prop === prop);
      if (!t) {
        t = { object: o.id, prop, keys: [] };
        anim.tracks.push(t);
      }
      const k = t.keys.findIndex((x) => x.frame === frame);
      if (k >= 0) {
        t.keys.splice(k, 1);
        if (!t.keys.length) anim.tracks = anim.tracks.filter((x) => x !== t);
        this.selKey = null;
      } else {
        this.putKey(t, frame, value);
        this.selKey = { object: o.id, prop, frame };
      }
    });
  }

  hasKeyHere(o: DocObject, prop: DocProp): boolean {
    return !!this.track(o.id, prop)?.keys.some((k) => k.frame === this.intFrame);
  }

  selectedKey() {
    const s = this.selKey;
    if (!s) return undefined;
    const t = this.track(s.object, s.prop);
    const i = t?.keys.findIndex((k) => k.frame === s.frame) ?? -1;
    return t && i >= 0 ? { track: t, key: t.keys[i], next: t.keys[i + 1] } : undefined;
  }

  setKeyEase(ease: DocEase, live = false): void {
    const s = this.selKey;
    if (!s) return;
    const apply = (doc: Doc) => {
      const t = findAnimation(doc, this.animId)?.tracks.find((x) => x.object === s.object && x.prop === s.prop);
      const k = t?.keys.find((x) => x.frame === s.frame);
      if (k) k.ease = ease;
    };
    if (live) apply(this.doc);
    else this.commit(apply);
  }

  deleteSelectedKey(): void {
    const s = this.selKey;
    if (!s) return;
    this.commit((doc) => {
      const anim = findAnimation(doc, this.animId);
      const t = anim?.tracks.find((x) => x.object === s.object && x.prop === s.prop);
      if (!anim || !t) return;
      t.keys = t.keys.filter((k) => k.frame !== s.frame);
      if (!t.keys.length) anim.tracks = anim.tracks.filter((x) => x !== t);
      this.selKey = null;
    });
  }

  /** Move a key to another frame (during a drag: live). Returns false if taken. */
  moveKey(sel: KeySel, frame: number): boolean {
    const t = this.track(sel.object, sel.prop);
    const anim = this.anim;
    if (!t || !anim) return false;
    frame = Math.max(0, Math.min(anim.duration, Math.round(frame)));
    if (frame === sel.frame) return true;
    if (t.keys.some((k) => k.frame === frame)) return false;
    const k = t.keys.find((x) => x.frame === sel.frame);
    if (!k) return false;
    k.frame = frame;
    t.keys.sort((a, b) => a.frame - b.frame);
    this.selKey = { ...sel, frame };
    return true;
  }

  // ---- animations ----------------------------------------------------------

  addAnimation(): void {
    this.commit((doc) => {
      const id = uid(doc, "anim");
      doc.animations.push({ id, name: id, fps: 60, duration: 60, loop: "loop", tracks: [] });
      this.animId = id;
      this.frame = 0;
      this.selKey = null;
    });
  }

  deleteAnimation(id: string): void {
    this.commit((doc) => {
      doc.animations = doc.animations.filter((a) => a.id !== id);
      for (const m of doc.machines)
        for (const l of m.layers) {
          const gone = new Set(l.states.filter((s) => s.animation === id).map((s) => s.id));
          l.states = l.states.filter((s) => !gone.has(s.id));
          l.transitions = l.transitions.filter((t) => !gone.has(t.from) && !gone.has(t.to));
        }
      this.animId = doc.animations[0]?.id ?? null;
      this.selKey = null;
    });
  }

  editAnimation(fn: (a: DocAnimation) => void): void {
    this.commit((doc) => {
      const a = findAnimation(doc, this.animId);
      if (a) fn(a);
    });
  }

  newId(base: string): string {
    return uid(this.doc, base);
  }

  props(o: DocObject): DocProp[] {
    return objectProps(o);
  }
}

function setBase(o: DocObject, prop: DocProp, v: number): void {
  switch (prop) {
    case "x":
    case "y":
    case "rotation":
    case "scaleX":
    case "scaleY":
    case "opacity":
      o[prop] = v;
      break;
    case "width":
      o.width = v;
      break;
    case "height":
      o.height = v;
      break;
    case "thickness":
      if (o.stroke) o.stroke.thickness = v;
      break;
    case "dashLength":
      if (o.stroke?.effect) o.stroke.effect.dashLength = v;
      break;
    case "dashGap":
      if (o.stroke?.effect) o.stroke.effect.gapLength = v;
      break;
    case "dashOffset":
      if (o.stroke?.effect) o.stroke.effect.offset = v;
      break;
  }
}

export const ed = new Editor();
