/**
 * Read only the chat files out of a (possibly multi-GB) zip without loading
 * it into memory: parse the central directory from the end of the File, then
 * slice + inflate just the .txt/.json/.csv entries. Media is never read.
 * Supports ZIP64 (WhatsApp "with media" exports over 4 GB).
 */
import { inflateSync } from "fflate";
import { ParseError } from "./common";

export interface Blobish {
  size: number;
  slice(start: number, end: number): { arrayBuffer(): Promise<ArrayBuffer> };
}

const WANT = /\.(txt|json|csv)$/i;

async function read(f: Blobish, start: number, end: number) {
  return new DataView(await f.slice(start, end).arrayBuffer());
}

export async function extractChatFiles(f: Blobish, maxBytes: number): Promise<Array<{ name: string; bytes: Uint8Array }>> {
  // End-of-central-directory: within the last 64 KB + 22 bytes
  const tailLen = Math.min(f.size, 65_557);
  const tail = await read(f, f.size - tailLen, f.size);
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new ParseError("That zip looks damaged (no directory found).", "BAD_ZIP");
  let count = tail.getUint16(eocd + 10, true);
  let cdSize = tail.getUint32(eocd + 12, true);
  let cdOff = tail.getUint32(eocd + 16, true);
  // ZIP64
  const locAt = eocd - 20;
  if (locAt >= 0 && tail.getUint32(locAt, true) === 0x07064b50) {
    const z64Off = Number(tail.getBigUint64(locAt + 8, true));
    const z = await read(f, z64Off, z64Off + 56);
    if (z.getUint32(0, true) === 0x06064b50) {
      count = Number(z.getBigUint64(32, true));
      cdSize = Number(z.getBigUint64(40, true));
      cdOff = Number(z.getBigUint64(48, true));
    }
  }
  const cd = await read(f, cdOff, cdOff + cdSize);
  const dec = new TextDecoder();
  const out: Array<{ name: string; bytes: Uint8Array }> = [];
  let total = 0;
  for (let p = 0, n = 0; n < count && p + 46 <= cd.byteLength; n++) {
    if (cd.getUint32(p, true) !== 0x02014b50) break;
    const method = cd.getUint16(p + 10, true);
    let csize = cd.getUint32(p + 20, true);
    let usize = cd.getUint32(p + 24, true);
    const nameLen = cd.getUint16(p + 28, true);
    const extraLen = cd.getUint16(p + 30, true);
    const commentLen = cd.getUint16(p + 32, true);
    let local = cd.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen));
    // ZIP64 extra field (0x0001) carries the real sizes/offset when they're 0xFFFFFFFF
    let e = p + 46 + nameLen;
    const eEnd = e + extraLen;
    while (e + 4 <= eEnd) {
      const id = cd.getUint16(e, true);
      const len = cd.getUint16(e + 2, true);
      if (id === 1) {
        let q = e + 4;
        if (usize === 0xffffffff) { usize = Number(cd.getBigUint64(q, true)); q += 8; }
        if (csize === 0xffffffff) { csize = Number(cd.getBigUint64(q, true)); q += 8; }
        if (local === 0xffffffff) local = Number(cd.getBigUint64(q, true));
      }
      e += 4 + len;
    }
    p = eEnd + commentLen;
    if (!WANT.test(name) || name.startsWith("__MACOSX") || name.endsWith("/")) continue;
    total += usize;
    if (total > maxBytes) throw new ParseError("The chat text is over 500 MB. Export a shorter range (or as a .zip) and try again.", "TOO_BIG");
    const lh = await read(f, local, local + 30);
    if (lh.getUint32(0, true) !== 0x04034b50) continue;
    const dataStart = local + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
    const raw = new Uint8Array(await f.slice(dataStart, dataStart + csize).arrayBuffer());
    let bytes: Uint8Array;
    if (method === 0) bytes = raw;
    else if (method === 8) bytes = inflateSync(raw, { out: new Uint8Array(usize) });
    else throw new ParseError(`Unsupported zip compression (${method}). Re-export the chat and try again.`, "BAD_ZIP");
    out.push({ name, bytes });
  }
  if (!out.length) throw new ParseError("That zip has no .txt, .json or .csv chat file inside.", "EMPTY_ZIP");
  return out;
}
