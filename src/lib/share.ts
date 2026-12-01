import type { Plan } from "../data/types";
import { normalise } from "./store";

/*
 * The whole plan travels inside the URL fragment (#p=…), gzip + base64url.
 * Fragments are never sent to the server nor included in Referer, so the
 * deployment never sees the data; the link is a self-contained snapshot.
 */

const PARAM = "p";
const GZIP = "z";
const RAW = "r";
const VERSION = 1;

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

export async function encodeShareLink(plan: Plan): Promise<string> {
  const json = JSON.stringify({ v: VERSION, plan });
  let param = RAW + toBase64Url(new TextEncoder().encode(json));
  if (typeof CompressionStream !== "undefined") {
    const body = new Response(json).body;
    if (body) {
      const stream = body.pipeThrough(new CompressionStream("gzip"));
      const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
      param = GZIP + toBase64Url(compressed);
    }
  }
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
    let json: string;
    if (kind === GZIP) {
      if (typeof DecompressionStream === "undefined") return null;
      const body = new Response(bytes).body;
      if (!body) return null;
      const stream = body.pipeThrough(new DecompressionStream("gzip"));
      json = await new Response(stream).text();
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
