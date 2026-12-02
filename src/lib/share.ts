import type { Phase, Plan, Status, Task, Text } from "../data/types";
import { defaultPlan } from "../data/defaultPlan";
import { normalise } from "./store";

/*
 * The plan travels inside the URL fragment (#p=…), so the deployment never
 * sees the data. Several shapes are used:
 *
 *  - z / r  the whole plan (gzip / plain), base64url. Links made by older
 *           builds still decode with this.
 *  - d / e  a JSON delta against the plan built into this build.
 *  - b / c  a compact binary delta (plain / gzip), base64url. This is the
 *           normal shape now; `encodeShareLink` keeps whichever candidate is
 *           shortest, so unfamiliar plans fall back to the full snapshot.
 *
 * The delta applies to the plan bundled in the build that opens the link, so
 * unchanged content comes from that plan; changed fields travel in the link.
 */

const PARAM = "p";
const GZIP = "z";
const RAW = "r";
const DELTA_GZIP = "d";
const DELTA_RAW = "e";
const BINARY_RAW = "b";
const BINARY_GZIP = "c";
const VERSION = 1;

const TASK_KEYS = [
  "phaseId",
  "title",
  "description",
  "owner",
  "warning",
  "durationDays",
  "dependsOn",
  "status",
  "info",
  "infoDone",
  "links",
] as const;

type TaskPatch = Record<string, unknown>;

interface PlanDelta {
  v: number;
  d: string;
  ph?: Phase[];
  a?: Task[];
  x?: string[];
  c?: Record<string, TaskPatch>;
  o?: string[];
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const pad = base64.length % 4 === 0 ? "" : "=".repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** JSON with sorted keys, so equal values compare equal whatever their order. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const entries = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stable(record[key])}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function diffTask(base: Task, task: Task): TaskPatch | null {
  const patch: TaskPatch = {};
  const keys = new Set([...Object.keys(base), ...Object.keys(task)]);
  keys.delete("id");
  for (const key of keys) {
    const before = (base as unknown as Record<string, unknown>)[key];
    const after = (task as unknown as Record<string, unknown>)[key];
    if (stable(before) === stable(after)) continue;
    patch[key] = after === undefined ? null : after;
  }
  return Object.keys(patch).length > 0 ? patch : null;
}

function buildDelta(plan: Plan, base: Plan): PlanDelta {
  const delta: PlanDelta = { v: VERSION, d: plan.startDate };
  if (stable(plan.phases) !== stable(base.phases)) delta.ph = plan.phases;

  const baseById = new Map(base.tasks.map((task) => [task.id, task]));
  const currentIds = new Set(plan.tasks.map((task) => task.id));
  const added: Task[] = [];
  const changed: Record<string, TaskPatch> = {};

  for (const task of plan.tasks) {
    const original = baseById.get(task.id);
    if (!original) {
      added.push(task);
      continue;
    }
    const patch = diffTask(original, task);
    if (patch) changed[task.id] = patch;
  }

  const removed = base.tasks.filter((task) => !currentIds.has(task.id)).map((task) => task.id);
  if (added.length > 0) delta.a = added;
  if (removed.length > 0) delta.x = removed;
  if (Object.keys(changed).length > 0) delta.c = changed;

  const expectedOrder = [
    ...base.tasks.filter((task) => currentIds.has(task.id)).map((task) => task.id),
    ...added.map((task) => task.id),
  ];
  const actualOrder = plan.tasks.map((task) => task.id);
  if (stable(expectedOrder) !== stable(actualOrder)) delta.o = actualOrder;

  return delta;
}

function patchTask(original: Task, patch: TaskPatch | undefined): Task {
  if (!patch) return original;
  const next: Record<string, unknown> = { ...original };
  for (const key of TASK_KEYS) {
    if (!(key in patch)) continue;
    const value = patch[key];
    if (value === null) delete next[key];
    else next[key] = value;
  }
  return next as unknown as Task;
}

function applyDelta(delta: PlanDelta, base: Plan): Plan | null {
  const phases = Array.isArray(delta.ph) ? delta.ph : base.phases;
  const removed = new Set(Array.isArray(delta.x) ? delta.x : []);
  const added = new Map(
    (Array.isArray(delta.a) ? delta.a : []).map((task) => [task.id, task] as const),
  );
  const baseById = new Map(base.tasks.map((task) => [task.id, task] as const));

  const resolve = (id: string): Task | null => {
    const extra = added.get(id);
    if (extra) return extra;
    const original = baseById.get(id);
    if (!original || removed.has(id)) return null;
    return patchTask(original, delta.c?.[id]);
  };

  let tasks: Task[];
  if (Array.isArray(delta.o)) {
    tasks = delta.o.map(resolve).filter((task): task is Task => task !== null);
  } else {
    tasks = base.tasks
      .filter((task) => !removed.has(task.id))
      .map((task) => patchTask(task, delta.c?.[task.id]));
    for (const [id, task] of added) {
      if (!tasks.some((item) => item.id === id)) tasks.push(task);
    }
  }

  return normalise({ startDate: delta.d ?? base.startDate, phases, tasks });
}

/* --------------------------------------------------------------------------
 * Compact binary delta
 *
 * The binary shape carries the same delta as JSON, but packs it: task changes
 * by index, status as a byte, text by changed language only, and the start
 * date as days since 2020. Every encoder is paired with a decoder and the
 * result is verified before it is offered as a share link; if anything does
 * not round-trip, `encodeShareLink` keeps the JSON delta instead.
 * ------------------------------------------------------------------------ */

const BINARY_VERSION = 1;

const FLAG_PHASES = 1;
const FLAG_ADDED = 2;
const FLAG_REMOVED = 4;
const FLAG_ORDER = 8;

const FIELD = {
  status: 1,
  infoDone: 2,
  title: 4,
  description: 8,
  durationDays: 16,
  dependsOn: 32,
  phaseId: 64,
  owner: 128,
  warning: 256,
  info: 512,
  links: 1024,
} as const;

const STATUS_TO_BYTE: Record<Status, number> = { pending: 0, done: 1, skipped: 2 };
const BYTE_TO_STATUS: Status[] = ["pending", "done", "skipped"];

class BinaryError extends Error {}

class Writer {
  private data: number[] = [];

  byte(value: number): void {
    if (!Number.isInteger(value) || value < 0 || value > 0xff) throw new BinaryError("byte");
    this.data.push(value);
  }

  varint(value: number): void {
    if (!Number.isInteger(value) || value < 0 || value > 0x7fffffff) {
      throw new BinaryError("varint");
    }
    let rest = value;
    while (rest >= 0x80) {
      this.data.push((rest & 0x7f) | 0x80);
      rest = Math.floor(rest / 0x80);
    }
    this.data.push(rest);
  }

  string(value: string): void {
    if (typeof value !== "string") throw new BinaryError("string");
    const bytes = new TextEncoder().encode(value);
    this.varint(bytes.length);
    for (const byte of bytes) this.data.push(byte);
  }

  finish(): Uint8Array<ArrayBuffer> {
    return Uint8Array.from(this.data);
  }
}

class Reader {
  private data: Uint8Array<ArrayBuffer>;
  private offset = 0;

  constructor(data: Uint8Array<ArrayBuffer>) {
    this.data = data;
  }

  byte(): number {
    if (this.offset >= this.data.length) throw new BinaryError("eof");
    const value = this.data[this.offset];
    this.offset += 1;
    return value;
  }

  varint(): number {
    let value = 0;
    let shift = 0;
    for (;;) {
      const byte = this.byte();
      value += (byte & 0x7f) * 2 ** shift;
      if ((byte & 0x80) === 0) return value;
      shift += 7;
      if (shift > 28) throw new BinaryError("varint");
    }
  }

  string(): string {
    const length = this.varint();
    if (length > this.data.length - this.offset) throw new BinaryError("string");
    const bytes = this.data.subarray(this.offset, this.offset + length);
    this.offset += length;
    return new TextDecoder().decode(bytes);
  }

  end(): void {
    if (this.offset !== this.data.length) throw new BinaryError("trailing");
  }
}

const EPOCH = Date.UTC(2020, 0, 1);

function encodeDay(iso: string): number | null {
  const time = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(time)) return null;
  const days = (time - EPOCH) / 86400000;
  if (!Number.isInteger(days) || days < 0 || days > 0xffff) return null;
  return days;
}

function decodeDay(days: number): string {
  return new Date(EPOCH + days * 86400000).toISOString().slice(0, 10);
}

function writeTextValue(w: Writer, base: Text | undefined, value: unknown): void {
  if (value === undefined || value === null) {
    w.byte(0);
    return;
  }
  if (typeof value !== "object" || Array.isArray(value)) throw new BinaryError("text");
  const next = value as Record<string, unknown>;
  const before = (base ?? {}) as Record<string, unknown>;
  const entries: Array<{ key: string; op: number; value: string }> = [];

  for (const key of Object.keys(next)) {
    const text = next[key];
    if (typeof text !== "string") throw new BinaryError("text value");
    if (before[key] !== text) entries.push({ key, op: 1, value: text });
  }
  for (const key of Object.keys(before)) {
    if (!(key in next)) entries.push({ key, op: 0, value: "" });
  }

  w.byte(1);
  w.varint(entries.length);
  for (const entry of entries) {
    w.string(entry.key);
    w.byte(entry.op);
    if (entry.op === 1) w.string(entry.value);
  }
}

function readTextValue(r: Reader, base: Text | undefined): Text | null {
  const present = r.byte();
  if (present === 0) return null;
  if (present !== 1) throw new BinaryError("text flag");
  const count = r.varint();
  const next: Record<string, string> = { ...((base ?? {}) as Record<string, string>) };
  for (let i = 0; i < count; i += 1) {
    const key = r.string();
    const op = r.byte();
    if (op === 0) delete next[key];
    else if (op === 1) next[key] = r.string();
    else throw new BinaryError("text op");
  }
  return next as Text;
}

function writeStrings(w: Writer, values: unknown): void {
  if (!Array.isArray(values)) throw new BinaryError("strings");
  w.varint(values.length);
  for (const value of values) {
    if (typeof value !== "string") throw new BinaryError("string item");
    w.string(value);
  }
}

function readStrings(r: Reader): string[] {
  const count = r.varint();
  const values: string[] = [];
  for (let i = 0; i < count; i += 1) values.push(r.string());
  return values;
}

function writeTexts(w: Writer, values: unknown): void {
  if (values === undefined || values === null) {
    w.byte(0);
    return;
  }
  if (!Array.isArray(values)) throw new BinaryError("texts");
  w.byte(1);
  w.varint(values.length);
  for (const value of values) writeTextValue(w, undefined, value);
}

function readTexts(r: Reader): Text[] | null {
  const present = r.byte();
  if (present === 0) return null;
  if (present !== 1) throw new BinaryError("texts flag");
  const count = r.varint();
  const values: Text[] = [];
  for (let i = 0; i < count; i += 1) {
    const text = readTextValue(r, undefined);
    if (!text) throw new BinaryError("text item");
    values.push(text);
  }
  return values;
}

function writeBits(w: Writer, values: unknown): void {
  if (values === undefined || values === null) {
    w.byte(0);
    return;
  }
  if (!Array.isArray(values)) throw new BinaryError("bits");
  w.byte(1);
  w.varint(values.length);
  for (let i = 0; i < values.length; i += 8) {
    let byte = 0;
    for (let bit = 0; bit < 8 && i + bit < values.length; bit += 1) {
      if (values[i + bit]) byte |= 1 << bit;
    }
    w.byte(byte);
  }
}

function readBits(r: Reader): boolean[] | null {
  const present = r.byte();
  if (present === 0) return null;
  if (present !== 1) throw new BinaryError("bits flag");
  const count = r.varint();
  const values: boolean[] = [];
  for (let i = 0; i < count; i += 8) {
    const byte = r.byte();
    for (let bit = 0; bit < 8 && i + bit < count; bit += 1) {
      values.push((byte & (1 << bit)) !== 0);
    }
  }
  return values;
}

function writeLinks(w: Writer, values: unknown): void {
  if (values === undefined || values === null) {
    w.byte(0);
    return;
  }
  if (!Array.isArray(values)) throw new BinaryError("links");
  w.byte(1);
  w.varint(values.length);
  for (const value of values) {
    if (!value || typeof value !== "object") throw new BinaryError("link");
    const link = value as { label?: unknown; url?: unknown };
    if (typeof link.label !== "string" || typeof link.url !== "string") {
      throw new BinaryError("link value");
    }
    w.string(link.label);
    w.string(link.url);
  }
}

function readLinks(r: Reader): NonNullable<Task["links"]> | null {
  const present = r.byte();
  if (present === 0) return null;
  if (present !== 1) throw new BinaryError("links flag");
  const count = r.varint();
  const values: NonNullable<Task["links"]> = [];
  for (let i = 0; i < count; i += 1) values.push({ label: r.string(), url: r.string() });
  return values;
}

function phaseRef(value: unknown, phaseIndex: Map<string, number>): number {
  if (typeof value !== "string") throw new BinaryError("phase");
  const index = phaseIndex.get(value);
  if (index === undefined) throw new BinaryError("phase ref");
  return index;
}

function requireNumber(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new BinaryError("number");
  }
  return value;
}

function requireStatus(value: unknown): number {
  if (typeof value !== "string" || !Object.hasOwn(STATUS_TO_BYTE, value)) {
    throw new BinaryError("status");
  }
  return STATUS_TO_BYTE[value as Status];
}

function writePatch(
  w: Writer,
  baseTask: Task,
  patch: TaskPatch,
  phaseIndex: Map<string, number>,
): void {
  let mask = 0;
  for (const key of Object.keys(patch)) {
    const bit = FIELD[key as keyof typeof FIELD];
    if (!bit) throw new BinaryError("field");
    mask |= bit;
  }

  w.varint(mask);
  if (mask & FIELD.phaseId) w.varint(phaseRef(patch.phaseId, phaseIndex));
  if (mask & FIELD.title) writeTextValue(w, baseTask.title, patch.title);
  if (mask & FIELD.description) writeTextValue(w, baseTask.description, patch.description);
  if (mask & FIELD.owner) writeTextValue(w, baseTask.owner, patch.owner);
  if (mask & FIELD.warning) writeTextValue(w, baseTask.warning, patch.warning);
  if (mask & FIELD.durationDays) w.varint(requireNumber(patch.durationDays));
  if (mask & FIELD.dependsOn) writeStrings(w, patch.dependsOn);
  if (mask & FIELD.status) w.byte(requireStatus(patch.status));
  if (mask & FIELD.info) writeTexts(w, patch.info);
  if (mask & FIELD.infoDone) writeBits(w, patch.infoDone);
  if (mask & FIELD.links) writeLinks(w, patch.links);
}

function readPatch(r: Reader, baseTask: Task, phaseAt: (index: number) => string): TaskPatch {
  const mask = r.varint();
  const patch: TaskPatch = {};

  if (mask & FIELD.phaseId) patch.phaseId = phaseAt(r.varint());
  if (mask & FIELD.title) patch.title = readTextValue(r, baseTask.title);
  if (mask & FIELD.description) patch.description = readTextValue(r, baseTask.description);
  if (mask & FIELD.owner) patch.owner = readTextValue(r, baseTask.owner);
  if (mask & FIELD.warning) patch.warning = readTextValue(r, baseTask.warning);
  if (mask & FIELD.durationDays) patch.durationDays = r.varint();
  if (mask & FIELD.dependsOn) patch.dependsOn = readStrings(r);
  if (mask & FIELD.status) {
    const byte = r.byte();
    const status = BYTE_TO_STATUS[byte];
    if (!status) throw new BinaryError("status");
    patch.status = status;
  }
  if (mask & FIELD.info) patch.info = readTexts(r);
  if (mask & FIELD.infoDone) patch.infoDone = readBits(r);
  if (mask & FIELD.links) patch.links = readLinks(r);
  return patch;
}

function writeAddedTask(w: Writer, task: Task, phaseIndex: Map<string, number>): void {
  w.string(task.id);
  w.varint(phaseRef(task.phaseId, phaseIndex));
  writeTextValue(w, undefined, task.title);
  w.varint(requireNumber(task.durationDays));
  writeStrings(w, task.dependsOn);
  w.byte(requireStatus(task.status));
  writeTextValue(w, undefined, task.description);
  writeTextValue(w, undefined, task.owner);
  writeTextValue(w, undefined, task.warning);
  writeTexts(w, task.info);
  writeBits(w, task.infoDone);
  writeLinks(w, task.links);
}

function readAddedTask(r: Reader, phaseAt: (index: number) => string): Task {
  const id = r.string();
  const phaseId = phaseAt(r.varint());
  const title = readTextValue(r, undefined);
  if (!title) throw new BinaryError("title");
  const durationDays = r.varint();
  const dependsOn = readStrings(r);
  const status = BYTE_TO_STATUS[r.byte()];
  if (!status) throw new BinaryError("status");

  const task: Task = { id, phaseId, title, durationDays, dependsOn, status };
  const description = readTextValue(r, undefined);
  if (description) task.description = description;
  const owner = readTextValue(r, undefined);
  if (owner) task.owner = owner;
  const warning = readTextValue(r, undefined);
  if (warning) task.warning = warning;
  const info = readTexts(r);
  if (info) task.info = info;
  const infoDone = readBits(r);
  if (infoDone) task.infoDone = infoDone;
  const links = readLinks(r);
  if (links) task.links = links;
  return task;
}

function buildBinary(plan: Plan, base: Plan): Uint8Array<ArrayBuffer> | null {
  try {
    const day = encodeDay(plan.startDate);
    if (day === null) return null;

    const delta = buildDelta(plan, base);
    const phases = delta.ph ?? base.phases;
    const phaseIndex = new Map(phases.map((phase, index) => [phase.id, index] as const));
    const baseIndex = new Map(base.tasks.map((task, index) => [task.id, index] as const));
    const added = delta.a ?? [];
    const removed = delta.x ?? [];
    const changed = Object.entries(delta.c ?? {});

    let flags = 0;
    if (delta.ph) flags |= FLAG_PHASES;
    if (added.length > 0) flags |= FLAG_ADDED;
    if (removed.length > 0) flags |= FLAG_REMOVED;
    if (delta.o) flags |= FLAG_ORDER;

    const w = new Writer();
    w.byte(BINARY_VERSION | (flags << 4));
    w.byte(day & 0xff);
    w.byte((day >> 8) & 0xff);

    if (delta.ph) {
      w.varint(phases.length);
      for (const phase of phases) {
        w.string(phase.id);
        writeTextValue(w, undefined, phase.title);
      }
    }

    if (added.length > 0) {
      w.varint(added.length);
      for (const task of added) writeAddedTask(w, task, phaseIndex);
    }

    if (removed.length > 0) {
      w.varint(removed.length);
      for (const id of removed) {
        const index = baseIndex.get(id);
        if (index === undefined) throw new BinaryError("removed");
        w.varint(index);
      }
    }

    w.varint(changed.length);
    for (const [id, patch] of changed) {
      const index = baseIndex.get(id);
      if (index === undefined) throw new BinaryError("changed");
      w.varint(index);
      writePatch(w, base.tasks[index], patch, phaseIndex);
    }

    if (delta.o) {
      w.varint(delta.o.length);
      const addedRef = new Map(
        added.map((task, index) => [task.id, base.tasks.length + index] as const),
      );
      for (const id of delta.o) {
        const index = baseIndex.get(id);
        const ref = index ?? addedRef.get(id);
        if (ref === undefined) throw new BinaryError("order");
        w.varint(ref);
      }
    }

    return w.finish();
  } catch {
    return null;
  }
}

function readBinary(data: Uint8Array<ArrayBuffer>, base: Plan): PlanDelta | null {
  try {
    const r = new Reader(data);
    const header = r.byte();
    if ((header & 0x0f) !== BINARY_VERSION) return null;
    const flags = header >> 4;
    const day = r.byte() | (r.byte() << 8);

    const delta: PlanDelta = { v: VERSION, d: decodeDay(day) };
    let phases = base.phases;

    if (flags & FLAG_PHASES) {
      const count = r.varint();
      const list: Phase[] = [];
      for (let i = 0; i < count; i += 1) {
        const id = r.string();
        const title = readTextValue(r, undefined);
        if (!title) throw new BinaryError("phase title");
        list.push({ id, title });
      }
      phases = list;
      delta.ph = list;
    }

    const phaseAt = (index: number): string => {
      if (index >= phases.length) throw new BinaryError("phase");
      return phases[index].id;
    };

    const added: Task[] = [];
    if (flags & FLAG_ADDED) {
      const count = r.varint();
      for (let i = 0; i < count; i += 1) added.push(readAddedTask(r, phaseAt));
      delta.a = added;
    }

    if (flags & FLAG_REMOVED) {
      const count = r.varint();
      const ids: string[] = [];
      for (let i = 0; i < count; i += 1) {
        const index = r.varint();
        if (index >= base.tasks.length) throw new BinaryError("removed");
        ids.push(base.tasks[index].id);
      }
      delta.x = ids;
    }

    const changedCount = r.varint();
    const changed: Record<string, TaskPatch> = {};
    for (let i = 0; i < changedCount; i += 1) {
      const index = r.varint();
      if (index >= base.tasks.length) throw new BinaryError("changed");
      const baseTask = base.tasks[index];
      changed[baseTask.id] = readPatch(r, baseTask, phaseAt);
    }
    if (changedCount > 0) delta.c = changed;

    if (flags & FLAG_ORDER) {
      const count = r.varint();
      const order: string[] = [];
      for (let i = 0; i < count; i += 1) {
        const ref = r.varint();
        if (ref < base.tasks.length) {
          order.push(base.tasks[ref].id);
        } else {
          const extra = added[ref - base.tasks.length];
          if (!extra) throw new BinaryError("order");
          order.push(extra.id);
        }
      }
      delta.o = order;
    }

    r.end();
    return delta;
  } catch {
    return null;
  }
}

async function compressGzip(
  input: string | Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer> | null> {
  if (typeof CompressionStream === "undefined") return null;
  const body = new Response(input).body;
  if (!body) return null;
  const stream = body.pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function decompressGzip(
  input: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer> | null> {
  if (typeof DecompressionStream === "undefined") return null;
  const body = new Response(input).body;
  if (!body) return null;
  const stream = body.pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodeShareLink(plan: Plan): Promise<string> {
  const fullJson = JSON.stringify({ v: VERSION, plan });
  const deltaJson = JSON.stringify(buildDelta(plan, defaultPlan));
  const [fullGzip, deltaGzip] = await Promise.all([
    compressGzip(fullJson),
    compressGzip(deltaJson),
  ]);

  const candidates: string[] = [
    fullGzip ? GZIP + toBase64Url(fullGzip) : RAW + toBase64Url(new TextEncoder().encode(fullJson)),
    deltaGzip
      ? DELTA_GZIP + toBase64Url(deltaGzip)
      : DELTA_RAW + toBase64Url(new TextEncoder().encode(deltaJson)),
  ];

  const binary = buildBinary(plan, defaultPlan);
  if (binary) {
    const delta = readBinary(binary, defaultPlan);
    const rebuilt = delta ? applyDelta(delta, defaultPlan) : null;
    const verified = rebuilt !== null && stable(rebuilt) === stable(plan);
    if (verified) {
      candidates.push(BINARY_RAW + toBase64Url(binary));
      const compressed = await compressGzip(binary);
      if (compressed) candidates.push(BINARY_GZIP + toBase64Url(compressed));
    }
  }

  const param = candidates.reduce((shortest, candidate) =>
    candidate.length < shortest.length ? candidate : shortest,
  );
  return `${location.origin}${location.pathname}${location.search}#${PARAM}=${param}`;
}

export async function readShareLink(): Promise<Plan | null> {
  const prefix = `#${PARAM}=`;
  if (!location.hash.startsWith(prefix)) return null;
  const param = location.hash.slice(prefix.length);
  if (param.length < 2) return null;

  try {
    const kind = param[0];
    const bytes = fromBase64Url(param.slice(1));

    if (kind === BINARY_RAW || kind === BINARY_GZIP) {
      const data = kind === BINARY_GZIP ? await decompressGzip(bytes) : bytes;
      if (!data) return null;
      const delta = readBinary(data, defaultPlan);
      return delta ? applyDelta(delta, defaultPlan) : null;
    }

    if (kind === DELTA_GZIP || kind === DELTA_RAW) {
      const data = kind === DELTA_GZIP ? await decompressGzip(bytes) : bytes;
      if (!data) return null;
      const delta = JSON.parse(new TextDecoder().decode(data)) as Partial<PlanDelta>;
      if (!delta || delta.v !== VERSION || typeof delta.d !== "string") return null;
      return applyDelta(delta as PlanDelta, defaultPlan);
    }

    let json: string;
    if (kind === GZIP) {
      const data = await decompressGzip(bytes);
      if (!data) return null;
      json = new TextDecoder().decode(data);
    } else if (kind === RAW) {
      json = new TextDecoder().decode(bytes);
    } else {
      return null;
    }

    const parsed = JSON.parse(json) as { v?: number; plan?: unknown };
    return normalise(parsed?.plan ?? parsed);
  } catch {
    return null;
  }
}

export function hasShareHash(): boolean {
  return location.hash.startsWith(`#${PARAM}=`);
}

export function clearShareLink(): void {
  history.replaceState(null, "", `${location.pathname}${location.search}`);
}
