// Face photos: Supabase Storage in live mode, a folder under .data in the demo.
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { LIVE } from "./mode.ts";

/** What the door accepts (README: JPEG under 200 KB). The browser shrinks the photo before sending it. */
export const MAX_FACE_BYTES = 200 * 1024;

export function isJpeg(b: Uint8Array): boolean {
  return b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
}

const demoDir = (): string => path.resolve(process.cwd(), ".data/faces");

export async function saveFace(facePath: string, jpeg: Uint8Array): Promise<void> {
  if (LIVE) return (await import("./service.ts")).putFace(facePath, jpeg);
  const file = path.join(demoDir(), facePath);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, jpeg);
}

export async function loadFace(facePath: string): Promise<Uint8Array | null> {
  if (LIVE) return (await import("./service.ts")).getFace(facePath);
  const file = path.join(demoDir(), facePath);
  return existsSync(file) ? new Uint8Array(readFileSync(file)) : null;
}

/** Removes a replaced photo, so the private bucket never keeps old face photos. */
export async function removeFace(facePath: string): Promise<void> {
  if (LIVE) return (await import("./service.ts")).deleteFace(facePath);
  rmSync(path.join(demoDir(), facePath), { force: true });
}
