import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { extractChatFiles } from "./zip-lazy";

const blob = (u: Uint8Array) => ({
  size: u.byteLength,
  slice: (a: number, b: number) => ({ arrayBuffer: async () => u.slice(a, b).buffer as ArrayBuffer }),
});

describe("extractChatFiles", () => {
  it("pulls only chat files, skips media + __MACOSX", async () => {
    const chat = "1/2/24, 10:00 - Ana: hi\n".repeat(500);
    const z = zipSync({
      "WhatsApp Chat.txt": strToU8(chat),
      "IMG-001.jpg": new Uint8Array(200_000).fill(7),
      "__MACOSX/._x.txt": strToU8("junk"),
      "stored.json": [strToU8('{"a":1}'), { level: 0 }],
    });
    const out = await extractChatFiles(blob(z), 1e9);
    expect(out.map((f) => f.name).sort()).toEqual(["WhatsApp Chat.txt", "stored.json"]);
    expect(new TextDecoder().decode(out.find((f) => f.name.endsWith(".txt"))!.bytes)).toBe(chat);
  });
  it("enforces text cap", async () => {
    const z = zipSync({ "a.txt": strToU8("x".repeat(5000)) });
    await expect(extractChatFiles(blob(z), 100)).rejects.toMatchObject({ code: "TOO_BIG" });
  });
  it("errors on zip with no chat", async () => {
    const z = zipSync({ "a.jpg": new Uint8Array(10) });
    await expect(extractChatFiles(blob(z), 1e9)).rejects.toMatchObject({ code: "EMPTY_ZIP" });
  });
});
